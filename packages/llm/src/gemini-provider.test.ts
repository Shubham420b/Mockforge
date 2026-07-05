import { describe, expect, it } from 'vitest';

import { GenerationValidationError, LlmRequestError } from './errors';
import { GeminiProvider } from './gemini-provider';

const validGenerated = {
  name: 'Orders API',
  description: 'orders',
  config: {
    protocol: 'rest',
    resource: 'orders',
    fields: [{ name: 'id', type: 'uuid' }],
    sampleRecords: [{ id: 'a' }],
    behavior: { latencyMs: 0, errorRate: 0 },
  },
};

function geminiEnvelope(text: string) {
  return { candidates: [{ content: { parts: [{ text }] } }] };
}

function providerWithResponse(body: unknown, status = 200) {
  const fetchFn = (() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    )) as typeof fetch;
  return new GeminiProvider({ apiKey: 'test-key', fetchFn });
}

const input = { protocol: 'rest', description: 'a list of orders' } as const;

describe('GeminiProvider', () => {
  it('parses a valid response into a GeneratedMock', async () => {
    const provider = providerWithResponse(geminiEnvelope(JSON.stringify(validGenerated)));

    const result = await provider.generateFromDescription(input);

    expect(result.name).toBe('Orders API');
    expect(result.config.resource).toBe('orders');
  });

  it('throws LlmRequestError on a non-2xx status', async () => {
    const provider = providerWithResponse({ error: 'quota' }, 429);

    await expect(provider.generateFromDescription(input)).rejects.toBeInstanceOf(LlmRequestError);
  });

  it('throws GenerationValidationError when the output is not JSON', async () => {
    const provider = providerWithResponse(geminiEnvelope('not json at all'));

    await expect(provider.generateFromDescription(input)).rejects.toBeInstanceOf(
      GenerationValidationError,
    );
  });

  it('throws GenerationValidationError when the output fails the mock schema', async () => {
    const provider = providerWithResponse(
      geminiEnvelope(JSON.stringify({ name: 'x', config: { protocol: 'rest' } })),
    );

    await expect(provider.generateFromDescription(input)).rejects.toBeInstanceOf(
      GenerationValidationError,
    );
  });

  it('throws GenerationValidationError on an unexpected envelope', async () => {
    const provider = providerWithResponse({ unexpected: true });

    await expect(provider.generateFromDescription(input)).rejects.toBeInstanceOf(
      GenerationValidationError,
    );
  });
});
