import { describe, expect, it } from 'vitest';

import { FakeProvider } from './fake-provider';

describe('FakeProvider', () => {
  const provider = new FakeProvider();

  it('returns a schema-valid mock from a plain-English description', async () => {
    const result = await provider.generateFromDescription({
      protocol: 'rest',
      description: 'a paginated list of e-commerce orders',
    });

    expect(result.protocol).toBe('rest');
    expect(result.name.length).toBeGreaterThan(0);
  });

  it('returns a schema-valid mock from an example response', async () => {
    const result = await provider.inferFromExample({
      exampleJson: '{"id": 1, "status": "shipped"}',
    });

    expect(result.protocol).toBe('rest');
    expect(result.name.length).toBeGreaterThan(0);
  });
});
