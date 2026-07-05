import { generatedMockSchema } from '@mockforge/shared';
import type { DescribeMockInput, ExampleResponseInput, GeneratedMock } from '@mockforge/shared';

import type { LlmProvider } from './provider';

/**
 * Canned provider for tests and offline development — never touches the
 * network. Parses its own output through the shared schema so it honours
 * the same contract as real providers.
 */
export class FakeProvider implements LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock> {
    return Promise.resolve(
      generatedMockSchema.parse({
        name: input.description.slice(0, 40),
        protocol: input.protocol,
        description: input.description,
      }),
    );
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return Promise.resolve(
      generatedMockSchema.parse({
        name: input.description ?? 'inferred-mock',
        protocol: 'rest',
        description: input.description,
      }),
    );
  }
}
