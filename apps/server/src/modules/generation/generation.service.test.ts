import { FakeProvider, GenerationValidationError, LlmRequestError } from '@mockforge/llm';
import type { LlmProvider } from '@mockforge/llm';
import type { DescribeMockInput, GeneratedMock } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { GenerationService } from './generation.service';

const input: DescribeMockInput = { protocol: 'rest', description: 'a list of orders' };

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

  inferFromRequestResponse(): Promise<GeneratedMock> {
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

  it('attaches a deterministic rule built from the pasted pair (FR-1.7)', async () => {
    const service = new GenerationService(new FakeProvider());

    // FakeProvider infers resource "items"; the path re-anchors onto it.
    const result = await service.inferFromPair({
      method: 'POST',
      path: '/api/items?dryRun=true',
      requestJson: '{"name": "Widget"}',
      responseStatus: 422,
      responseJson: '{"error": "name already taken"}',
    });

    expect(result.config.protocol).toBe('rest');
    if (result.config.protocol === 'rest') {
      expect(result.config.rules).toEqual([
        {
          match: {
            method: 'POST',
            path: '/items',
            query: { dryRun: 'true' },
            bodyContains: { name: 'Widget' },
          },
          response: { status: 422, body: { error: 'name already taken' } },
        },
      ]);
    }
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
