import { FakeProvider, GenerationValidationError, LlmRequestError } from '@mockforge/llm';
import type { LlmProvider } from '@mockforge/llm';
import type { DescribeMockInput, GeneratedMock } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { GenerationService } from './generation.service';
import type { GenerationLogger } from './generation.service';

const input: DescribeMockInput = { protocol: 'rest', description: 'a list of orders' };

interface LogLine {
  level: 'info' | 'warn' | 'error';
  details: Record<string, unknown>;
  message: string;
}

/** Captures every log line so tests can assert on the retry diagnostics. */
function capturingLogger(): { logger: GenerationLogger; lines: LogLine[] } {
  const lines: LogLine[] = [];
  const record = (level: LogLine['level']) => (details: Record<string, unknown>, message: string) =>
    lines.push({ level, details, message });
  return {
    lines,
    logger: { info: record('info'), warn: record('warn'), error: record('error') },
  };
}

/** Skips real backoff waits and records the delays that were requested. */
function instantSleep(delays: number[]) {
  return (ms: number): Promise<void> => {
    delays.push(ms);
    return Promise.resolve();
  };
}

/** Fails `failures` times with the given error, then delegates to FakeProvider. */
class FlakyProvider implements LlmProvider {
  private readonly inner = new FakeProvider();
  constructor(
    private failures: number,
    private readonly error: Error = new GenerationValidationError('bad output'),
  ) {}

  generateFromDescription(describeInput: DescribeMockInput): Promise<GeneratedMock> {
    if (this.failures > 0) {
      this.failures -= 1;
      return Promise.reject(this.error);
    }
    return this.inner.generateFromDescription(describeInput);
  }

  inferFromExample(): Promise<GeneratedMock> {
    return Promise.reject(new Error('not under test'));
  }

  inferFromSchema(): Promise<GeneratedMock> {
    return Promise.reject(new Error('not under test'));
  }
}

describe('GenerationService', () => {
  it('returns a generated mock from the provider', async () => {
    const service = new GenerationService(new FakeProvider());

    const result = await service.describeMock(input);

    expect(result.config.protocol).toBe('rest');
  });

  it('generates GraphQL mocks with a type name', async () => {
    const service = new GenerationService(new FakeProvider());

    const result = await service.describeMock({ ...input, protocol: 'graphql' });

    expect(result.config.protocol).toBe('graphql');
    if (result.config.protocol === 'graphql') {
      expect(result.config.typeName.length).toBeGreaterThan(0);
    }
  });

  it('generates websocket mocks with a stream config (FR-4.2)', async () => {
    const service = new GenerationService(new FakeProvider());

    const result = await service.describeMock({ ...input, protocol: 'websocket' });

    expect(result.config.protocol).toBe('websocket');
    if (result.config.protocol === 'websocket') {
      expect(result.config.stream.intervalMs).toBeGreaterThan(0);
    }
  });

  it('retries with exponential backoff after failures', async () => {
    const delays: number[] = [];
    const service = new GenerationService(new FlakyProvider(2), instantSleep(delays));

    const result = await service.describeMock(input);

    expect(result.config.protocol).toBe('rest');
    expect(delays).toEqual([500, 1000]);
  });

  it('retries transient request errors (e.g. upstream 503) too', async () => {
    const service = new GenerationService(
      new FlakyProvider(1, new LlmRequestError('status 503')),
      instantSleep([]),
    );

    const result = await service.describeMock(input);

    expect(result.config.protocol).toBe('rest');
  });

  it('gives up after the bounded retries are exhausted', async () => {
    const service = new GenerationService(new FlakyProvider(3), instantSleep([]));

    await expect(service.describeMock(input)).rejects.toBeInstanceOf(GenerationValidationError);
  });

  it('logs each failed attempt and the final give-up with diagnostics', async () => {
    const { logger, lines } = capturingLogger();
    const service = new GenerationService(
      new FlakyProvider(3, new LlmRequestError('rate limited', { status: 429, detail: 'quota' })),
      instantSleep([]),
    );

    await expect(service.describeMock(input, logger)).rejects.toBeInstanceOf(LlmRequestError);

    const warnings = lines.filter((line) => line.level === 'warn');
    expect(warnings).toHaveLength(3);
    expect(warnings[0]?.details).toMatchObject({
      operation: 'describe',
      attempt: 1,
      maxAttempts: 3,
      willRetry: true,
      backoffMs: 500,
      errorKind: 'LlmRequestError',
      status: 429,
      detail: 'quota',
    });
    expect(warnings[2]?.details).toMatchObject({ attempt: 3, willRetry: false });

    const errors = lines.filter((line) => line.level === 'error');
    expect(errors).toHaveLength(1);
    expect(errors[0]?.details).toMatchObject({ operation: 'describe', attempts: 3, status: 429 });
    expect(errors[0]?.details.totalMs).toEqual(expect.any(Number));
  });

  it('logs a success line with timing after a retry recovers', async () => {
    const { logger, lines } = capturingLogger();
    const service = new GenerationService(new FlakyProvider(1), instantSleep([]));

    await service.describeMock(input, logger);

    const success = lines.find((line) => line.message === 'AI generation succeeded');
    expect(success?.level).toBe('info');
    expect(success?.details).toMatchObject({ operation: 'describe', attempt: 2 });
    expect(success?.details.totalMs).toEqual(expect.any(Number));
  });

  it('introspects once then generates a schema-faithful mock (FR-1.8)', async () => {
    const introspectCalls: string[] = [];
    const introspect = (connectionString: string) => {
      introspectCalls.push(connectionString);
      return Promise.resolve({
        tables: [
          {
            name: 'tasks',
            columns: [
              { name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true },
              { name: 'title', dataType: 'varchar', nullable: false, isPrimaryKey: false },
              {
                name: 'status',
                dataType: 'task_status',
                nullable: false,
                isPrimaryKey: false,
                enumValues: ['todo', 'in_progress', 'done'],
              },
            ],
            foreignKeys: [],
          },
        ],
      });
    };
    const service = new GenerationService(new FakeProvider(), instantSleep([]), introspect);

    const result = await service.generateFromDatabase({
      connectionString: 'postgresql://demo:demo@localhost:5433/projectmgmt',
      requirement: 'all tasks',
      protocol: 'rest',
    });

    expect(introspectCalls).toHaveLength(1);
    // FakeProvider maps the introspected table's columns straight to fields.
    expect(result.config.resource).toBe('tasks');
    const status = result.config.fields.find((field) => field.name === 'status');
    expect(status?.type).toBe('enum');
    expect(status?.enumValues).toEqual(['todo', 'in_progress', 'done']);
  });
});
