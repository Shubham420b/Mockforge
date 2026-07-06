import { generatedMockSchema } from '@mockforge/shared';
import type {
  DescribeMockInput,
  ExampleResponseInput,
  GeneratedMock,
  RequestResponsePairInput,
} from '@mockforge/shared';

import type { LlmProvider } from './provider';

/**
 * Canned provider for tests and offline development — never touches the
 * network. Parses its own output through the shared schema so it honours
 * the same contract as real providers.
 */
export class FakeProvider implements LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock> {
    return Promise.resolve(this.cannedMock(input.description, input.protocol === 'graphql'));
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return Promise.resolve(this.cannedMock(input.description ?? 'inferred from example', false));
  }

  inferFromRequestResponse(input: RequestResponsePairInput): Promise<GeneratedMock> {
    return Promise.resolve(
      this.cannedMock(input.description ?? `${input.method} ${input.path}`, false),
    );
  }

  private cannedMock(description: string, isGraphql: boolean): GeneratedMock {
    return generatedMockSchema.parse({
      name: description.slice(0, 100),
      description,
      config: {
        ...(isGraphql ? { protocol: 'graphql', typeName: 'Item' } : { protocol: 'rest' }),
        resource: 'items',
        fields: [
          { name: 'id', type: 'uuid' },
          { name: 'name', type: 'string', semantic: 'productName' },
          { name: 'createdAt', type: 'date' },
        ],
        sampleRecords: [
          {
            id: '3f8a2c1e-0000-4000-8000-000000000001',
            name: 'Sample one',
            createdAt: '2026-07-01T10:00:00Z',
          },
          {
            id: '3f8a2c1e-0000-4000-8000-000000000002',
            name: 'Sample two',
            createdAt: '2026-07-02T11:30:00Z',
          },
          {
            id: '3f8a2c1e-0000-4000-8000-000000000003',
            name: 'Sample three',
            createdAt: '2026-07-03T09:15:00Z',
          },
        ],
        behavior: { latencyMs: 0, errorRate: 0 },
      },
    });
  }
}
