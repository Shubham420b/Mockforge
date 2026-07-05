import type { LlmProvider } from '@mockforge/llm';
import type { DescribeMockInput, ExampleResponseInput, GeneratedMock } from '@mockforge/shared';

import { UnsupportedProtocolError } from './generation.errors';

const MAX_ATTEMPTS = 3;
const INITIAL_BACKOFF_MS = 500;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GenerationService {
  constructor(
    private readonly provider: LlmProvider,
    /** Injectable so tests don't actually wait out the backoff. */
    private readonly sleep: (ms: number) => Promise<void> = defaultSleep,
  ) {}

  describeMock(input: DescribeMockInput): Promise<GeneratedMock> {
    if (input.protocol === 'websocket') {
      throw new UnsupportedProtocolError(input.protocol);
    }
    return this.withRetry(() => this.provider.generateFromDescription(input));
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return this.withRetry(() => this.provider.inferFromExample(input));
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
