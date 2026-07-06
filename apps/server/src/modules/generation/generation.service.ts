import { GenerationValidationError } from '@mockforge/llm';
import type { LlmProvider } from '@mockforge/llm';
import type {
  DescribeMockInput,
  ExampleResponseInput,
  GeneratedMock,
  RequestResponsePairInput,
} from '@mockforge/shared';

import { UnsupportedProtocolError } from './generation.errors';
import { buildRuleFromPair } from './pair-rule';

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
   * FR-1.7: the LLM infers only the resource schema; the request→response
   * rule itself is built deterministically from the user's exact input, so
   * the pasted pair is always honoured verbatim by the runtime.
   */
  inferFromPair(input: RequestResponsePairInput): Promise<GeneratedMock> {
    return this.withRetry(async () => {
      const generated = await this.provider.inferFromRequestResponse(input);
      const config = generated.config;
      if (config.protocol !== 'rest') {
        // Inside the retried closure: a wrong-protocol response is retried
        // like any other invalid LLM output.
        throw new GenerationValidationError('request/response pairs must produce a REST mock');
      }
      const rule = buildRuleFromPair(input, config.resource);
      return { ...generated, config: { ...config, rules: [...config.rules, rule] } };
    });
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
