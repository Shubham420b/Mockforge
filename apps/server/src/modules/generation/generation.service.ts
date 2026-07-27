import { GenerationValidationError, LlmRequestError } from '@mockforge/llm';
import type { LlmProvider } from '@mockforge/llm';
import type {
  DatabaseSchema,
  DescribeMockInput,
  ExampleResponseInput,
  GenerateFromDatabaseInput,
  GeneratedMock,
} from '@mockforge/shared';

import { introspectDatabase } from './schema-introspector';

const MAX_ATTEMPTS = 3;
const INITIAL_BACKOFF_MS = 500;
/** How many introspected table names to log before we stop (keeps logs bounded). */
const MAX_LOGGED_TABLES = 50;

/** Which generation entry point a log line belongs to. */
type GenerationOperation = 'describe' | 'infer' | 'from-database';

/**
 * Minimal structural logger — pino / Fastify's `request.log` satisfy it, so the
 * routes can pass the request-scoped logger (giving every line a reqId) while
 * tests pass a capturing or no-op logger.
 */
export interface GenerationLogger {
  info(details: Record<string, unknown>, message: string): void;
  warn(details: Record<string, unknown>, message: string): void;
  error(details: Record<string, unknown>, message: string): void;
}

const noopLogger: GenerationLogger = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface ZodLikeIssue {
  path?: (string | number)[];
  message?: string;
}

/**
 * Duck-typed rather than `instanceof ZodError`: the cause may originate from a
 * different zod instance (the llm package), so `instanceof` can miss.
 */
function isZodLike(value: unknown): value is { issues: ZodLikeIssue[] } {
  return (
    typeof value === 'object' && value !== null && 'issues' in value && Array.isArray(value.issues)
  );
}

/** Best-effort string form of an unknown value that never yields "[object Object]". */
function stringify(value: unknown): string {
  if (typeof value === 'object' && value !== null) {
    try {
      return JSON.stringify(value) ?? '[unserializable]';
    } catch {
      return '[unserializable]';
    }
  }
  return String(value);
}

/** Extract the useful, safe fields from a cause without dumping a whole object. */
function describeCause(cause: unknown): unknown {
  if (isZodLike(cause)) {
    return cause.issues
      .slice(0, 10)
      .map((issue) => `${(issue.path ?? []).join('.')}: ${issue.message ?? ''}`);
  }
  if (cause instanceof Error) {
    return { name: cause.name, message: cause.message };
  }
  return cause === undefined ? undefined : stringify(cause);
}

/** Turn any thrown value into structured, log-friendly fields. */
function describeError(error: unknown): Record<string, unknown> {
  if (error instanceof LlmRequestError) {
    return {
      errorKind: 'LlmRequestError',
      errorMessage: error.message,
      status: error.status,
      detail: error.detail,
      cause: describeCause(error.cause),
    };
  }
  if (error instanceof GenerationValidationError) {
    return {
      errorKind: 'GenerationValidationError',
      errorMessage: error.message,
      cause: describeCause(error.cause),
    };
  }
  if (error instanceof Error) {
    return {
      errorKind: error.name,
      errorMessage: error.message,
      cause: describeCause(error.cause),
    };
  }
  return { errorKind: 'unknown', errorMessage: stringify(error) };
}

/** Introspection is injected so tests exercise the flow without a real database. */
export type IntrospectFn = (
  connectionString: string,
  options?: { schemaName?: string },
) => Promise<DatabaseSchema>;

export class GenerationService {
  constructor(
    private readonly provider: LlmProvider,
    /** Injectable so tests don't actually wait out the backoff. */
    private readonly sleep: (ms: number) => Promise<void> = defaultSleep,
    private readonly introspect: IntrospectFn = introspectDatabase,
  ) {}

  describeMock(
    input: DescribeMockInput,
    logger: GenerationLogger = noopLogger,
  ): Promise<GeneratedMock> {
    logger.info(
      {
        operation: 'describe',
        protocol: input.protocol,
        descriptionLength: input.description.length,
      },
      'AI generation requested',
    );
    return this.withRetry('describe', logger, () => this.provider.generateFromDescription(input));
  }

  inferFromExample(
    input: ExampleResponseInput,
    logger: GenerationLogger = noopLogger,
  ): Promise<GeneratedMock> {
    logger.info(
      {
        operation: 'infer',
        exampleLength: input.exampleJson.length,
        hasDescription: Boolean(input.description),
      },
      'AI generation requested',
    );
    return this.withRetry('infer', logger, () => this.provider.inferFromExample(input));
  }

  /**
   * FR-1.8: introspect the database once (no retry — a bad connection fails the
   * same way every time), then generate from the real schema with the usual
   * bounded LLM retries. The connection string is never logged or persisted.
   */
  async generateFromDatabase(
    input: GenerateFromDatabaseInput,
    logger: GenerationLogger = noopLogger,
  ): Promise<GeneratedMock> {
    const schemaName = input.schemaName ?? 'public';
    logger.info(
      {
        operation: 'from-database',
        protocol: input.protocol,
        schemaName,
        requirementLength: input.requirement.length,
      },
      'AI generation requested — introspecting database schema',
    );

    const introspectStartedAt = Date.now();
    let schema: DatabaseSchema;
    try {
      schema = await this.introspect(input.connectionString, { schemaName: input.schemaName });
    } catch (error) {
      logger.error(
        {
          operation: 'from-database',
          schemaName,
          elapsedMs: Date.now() - introspectStartedAt,
          ...describeError(error),
        },
        'Database introspection failed',
      );
      throw error;
    }

    logger.info(
      {
        operation: 'from-database',
        schemaName,
        tableCount: schema.tables.length,
        tables: schema.tables.slice(0, MAX_LOGGED_TABLES).map((table) => table.name),
        elapsedMs: Date.now() - introspectStartedAt,
      },
      'Database introspection succeeded',
    );

    return this.withRetry('from-database', logger, () =>
      this.provider.inferFromSchema({
        schema,
        requirement: input.requirement,
        protocol: input.protocol,
      }),
    );
  }

  /**
   * LLM calls fail transiently (overloaded upstream) or nondeterministically
   * (invalid output): bounded retries with exponential backoff (§9) cover
   * both. Every attempt is logged with its timing and, on failure, the error
   * kind, upstream status/detail, and which retry is next.
   */
  private async withRetry(
    operation: GenerationOperation,
    logger: GenerationLogger,
    generate: () => Promise<GeneratedMock>,
  ): Promise<GeneratedMock> {
    const startedAt = Date.now();
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const attemptStartedAt = Date.now();
      try {
        const result = await generate();
        logger.info(
          {
            operation,
            attempt,
            maxAttempts: MAX_ATTEMPTS,
            attemptMs: Date.now() - attemptStartedAt,
            totalMs: Date.now() - startedAt,
          },
          'AI generation succeeded',
        );
        return result;
      } catch (error) {
        lastError = error;
        const willRetry = attempt < MAX_ATTEMPTS;
        const backoffMs = willRetry ? INITIAL_BACKOFF_MS * 2 ** (attempt - 1) : 0;
        logger.warn(
          {
            operation,
            attempt,
            maxAttempts: MAX_ATTEMPTS,
            attemptMs: Date.now() - attemptStartedAt,
            willRetry,
            backoffMs,
            ...describeError(error),
          },
          `AI generation attempt ${attempt} of ${MAX_ATTEMPTS} failed`,
        );
        if (willRetry) {
          await this.sleep(backoffMs);
        }
      }
    }

    logger.error(
      {
        operation,
        attempts: MAX_ATTEMPTS,
        totalMs: Date.now() - startedAt,
        ...describeError(lastError),
      },
      `AI generation failed after ${MAX_ATTEMPTS} attempts`,
    );
    throw lastError;
  }
}
