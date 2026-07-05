import { generatedMockSchema } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { FakeProvider } from './fake-provider';

describe('FakeProvider', () => {
  const provider = new FakeProvider();

  it('returns a schema-valid mock from a plain-English description', async () => {
    const result = await provider.generateFromDescription({
      protocol: 'rest',
      description: 'a paginated list of e-commerce orders',
    });

    expect(() => generatedMockSchema.parse(result)).not.toThrow();
    expect(result.config.protocol).toBe('rest');
    expect(result.config.sampleRecords.length).toBeGreaterThan(0);
  });

  it('returns a schema-valid mock from an example response', async () => {
    const result = await provider.inferFromExample({
      exampleJson: '{"id": 1, "status": "shipped"}',
    });

    expect(() => generatedMockSchema.parse(result)).not.toThrow();
    expect(result.config.fields.length).toBeGreaterThan(0);
  });
});
