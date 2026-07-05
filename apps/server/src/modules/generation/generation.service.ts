import type { LlmProvider } from '@mockforge/llm';
import type { DescribeMockInput, ExampleResponseInput, GeneratedMock } from '@mockforge/shared';

import { UnsupportedProtocolError } from './generation.errors';

const MAX_ATTEMPTS = 2;

export class GenerationService {
  constructor(private readonly provider: LlmProvider) {}

  describeMock(input: DescribeMockInput): Promise<GeneratedMock> {
    if (input.protocol !== 'rest') {
      throw new UnsupportedProtocolError(input.protocol);
    }
    return this.withRetry(() => this.provider.generateFromDescription(input));
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return this.withRetry(() => this.provider.inferFromExample(input));
  }

  /** LLM output is nondeterministic: one bounded retry on any failure (§9). */
  private async withRetry(generate: () => Promise<GeneratedMock>): Promise<GeneratedMock> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await generate();
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError;
  }
}
