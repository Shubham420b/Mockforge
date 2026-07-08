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
const PROTOCOL_EXTRAS = {
  rest: { protocol: 'rest' },
  graphql: { protocol: 'graphql', typeName: 'Item' },
  websocket: { protocol: 'websocket', stream: { intervalMs: 250 } },
} as const;

export class FakeProvider implements LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock> {
    return Promise.resolve(this.cannedMock(input.description, input.protocol));
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return Promise.resolve(this.cannedMock(input.description ?? 'inferred from example', 'rest'));
  }

  inferFromRequestResponse(input: RequestResponsePairInput): Promise<GeneratedMock> {
    return Promise.resolve(
      this.cannedMock(input.description ?? `${input.method} ${input.path}`, 'rest'),
    );
  }

  private cannedMock(description: string, protocol: keyof typeof PROTOCOL_EXTRAS): GeneratedMock {
    return generatedMockSchema.parse({
      name: description.slice(0, 100),
      description,
      config: {
        ...PROTOCOL_EXTRAS[protocol],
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
