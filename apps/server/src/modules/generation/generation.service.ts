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

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

  describeMock(input: DescribeMockInput): Promise<GeneratedMock> {
    return this.withRetry(() => this.provider.generateFromDescription(input));
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return this.withRetry(() => this.provider.inferFromExample(input));
  }

  /**
   * FR-1.8: introspect the database once (no retry — a bad connection fails the
   * same way every time), then generate from the real schema with the usual
   * bounded LLM retries. The connection string is never persisted.
   */
  async generateFromDatabase(input: GenerateFromDatabaseInput): Promise<GeneratedMock> {
    const schema = await this.introspect(input.connectionString, {
      schemaName: input.schemaName,
    });
    return this.withRetry(() =>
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
   * both. Worst case adds 0.5s + 1s of waiting on top of the calls.
   */
  private async withRetry(generate: () => Promise<GeneratedMock>): Promise<GeneratedMock> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await generate();
      } catch (error) {
        lastError = error;
        if (attempt < MAX_ATTEMPTS) {
          await this.sleep(INITIAL_BACKOFF_MS * 2 ** (attempt - 1));
        }
      }
    }
    throw lastError;
  }
}
