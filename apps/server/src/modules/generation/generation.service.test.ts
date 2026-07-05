import { FakeProvider, GenerationValidationError } from '@mockforge/llm';
import type { LlmProvider } from '@mockforge/llm';
import type { DescribeMockInput, GeneratedMock } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { UnsupportedProtocolError } from './generation.errors';
import { GenerationService } from './generation.service';

const input: DescribeMockInput = { protocol: 'rest', description: 'a list of orders' };

/** Fails `failures` times, then delegates to FakeProvider. */
class FlakyProvider implements LlmProvider {
  private readonly inner = new FakeProvider();
  constructor(private failures: number) {}

  generateFromDescription(describeInput: DescribeMockInput): Promise<GeneratedMock> {
    if (this.failures > 0) {
      this.failures -= 1;
      return Promise.reject(new GenerationValidationError('bad output'));
    }
    return this.inner.generateFromDescription(describeInput);
  }

  inferFromExample(): Promise<GeneratedMock> {
    return Promise.reject(new Error('not under test'));
  }
}

describe('GenerationService', () => {
  it('returns a generated mock from the provider', async () => {
    const service = new GenerationService(new FakeProvider());

    const result = await service.describeMock(input);

    expect(result.config.protocol).toBe('rest');
  });

  it('rejects non-REST protocols before calling the provider', () => {
    const service = new GenerationService(new FakeProvider());

    expect(() => service.describeMock({ ...input, protocol: 'graphql' })).toThrow(
      UnsupportedProtocolError,
    );
  });

  it('retries once after a validation failure', async () => {
    const service = new GenerationService(new FlakyProvider(1));

    const result = await service.describeMock(input);

    expect(result.config.protocol).toBe('rest');
  });

  it('gives up after the bounded retries are exhausted', async () => {
    const service = new GenerationService(new FlakyProvider(2));

    await expect(service.describeMock(input)).rejects.toBeInstanceOf(GenerationValidationError);
  });
});
