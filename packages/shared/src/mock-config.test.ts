import { describe, expect, it } from 'vitest';

import { generatedMockSchema, mockConfigSchema } from './mock-config';

const validConfig = {
  protocol: 'rest',
  resource: 'orders',
  fields: [
    { name: 'id', type: 'uuid' },
    { name: 'status', type: 'enum', enumValues: ['pending', 'shipped'] },
    {
      name: 'customer',
      type: 'object',
      fields: [{ name: 'fullName', type: 'string', semantic: 'personName' }],
    },
    { name: 'lineItems', type: 'array', item: { name: 'lineItem', type: 'string' } },
  ],
  sampleRecords: [{ id: 'abc', status: 'pending' }],
};

describe('mockConfigSchema', () => {
  it('parses a valid REST config and applies behaviour defaults', () => {
    const parsed = mockConfigSchema.parse(validConfig);

    expect(parsed.behavior).toEqual({ latencyMs: 0, errorRate: 0 });
    expect(parsed.fields).toHaveLength(4);
  });

  it('supports nested and array fields recursively', () => {
    const parsed = mockConfigSchema.parse(validConfig);

    const customer = parsed.fields.find((field) => field.name === 'customer');
    expect(customer?.fields?.[0]?.semantic).toBe('personName');
  });

  it('rejects an out-of-range error rate', () => {
    expect(() =>
      mockConfigSchema.parse({ ...validConfig, behavior: { errorRate: 1.5 } }),
    ).toThrow();
  });

  it('accepts an optional rate limit and rejects out-of-range values (FR-5.4)', () => {
    const parsed = mockConfigSchema.parse({
      ...validConfig,
      behavior: { rateLimit: { maxRequests: 100, windowSeconds: 60 } },
    });
    expect(parsed.behavior.rateLimit).toEqual({ maxRequests: 100, windowSeconds: 60 });
    expect(mockConfigSchema.parse(validConfig).behavior.rateLimit).toBeUndefined();

    expect(() =>
      mockConfigSchema.parse({
        ...validConfig,
        behavior: { rateLimit: { maxRequests: 0, windowSeconds: 60 } },
      }),
    ).toThrow();
    expect(() =>
      mockConfigSchema.parse({
        ...validConfig,
        behavior: { rateLimit: { maxRequests: 10, windowSeconds: 7200 } },
      }),
    ).toThrow();
  });

  it('rejects a latency range where min exceeds max', () => {
    expect(() =>
      mockConfigSchema.parse({
        ...validConfig,
        behavior: { latencyMs: { minMs: 500, maxMs: 100 } },
      }),
    ).toThrow();
  });

  it('rejects a non-kebab-case resource name', () => {
    expect(() => mockConfigSchema.parse({ ...validConfig, resource: 'My Orders' })).toThrow();
  });

  it('rejects an unknown protocol', () => {
    expect(() => mockConfigSchema.parse({ ...validConfig, protocol: 'grpc' })).toThrow();
  });
});

describe('conditional response rules (FR-2.4, FR-2.5)', () => {
  it('accepts rules and defaults them to an empty array', () => {
    const withoutRules = mockConfigSchema.parse(validConfig);
    expect(withoutRules.protocol === 'rest' && withoutRules.rules).toEqual([]);

    const parsed = mockConfigSchema.parse({
      ...validConfig,
      rules: [
        {
          match: { method: 'POST', path: '/orders', bodyContains: { status: 'invalid' } },
          response: { status: 422, headers: { 'x-reason': 'bad-status' }, body: { error: 'no' } },
        },
      ],
    });
    if (parsed.protocol === 'rest') {
      expect(parsed.rules[0]?.response.status).toBe(422);
    }
  });

  it('defaults a rule response status to 200', () => {
    const parsed = mockConfigSchema.parse({
      ...validConfig,
      rules: [{ match: {}, response: { body: { ok: true } } }],
    });
    if (parsed.protocol === 'rest') {
      expect(parsed.rules[0]?.response.status).toBe(200);
    }
  });

  it('rejects invalid rule methods and statuses', () => {
    expect(() =>
      mockConfigSchema.parse({
        ...validConfig,
        rules: [{ match: { method: 'TRACE' }, response: {} }],
      }),
    ).toThrow();
    expect(() =>
      mockConfigSchema.parse({
        ...validConfig,
        rules: [{ match: {}, response: { status: 999 } }],
      }),
    ).toThrow();
  });

  it('strips rules from graphql configs — they are REST-only', () => {
    const parsed = mockConfigSchema.parse({
      ...validConfig,
      protocol: 'graphql',
      typeName: 'Order',
      rules: [{ match: {}, response: { status: 200 } }],
    });
    expect('rules' in parsed).toBe(false);
  });
});

describe('graphql config variant', () => {
  it('accepts a graphql config with a PascalCase typeName', () => {
    const parsed = mockConfigSchema.parse({
      ...validConfig,
      protocol: 'graphql',
      typeName: 'Order',
    });

    expect(parsed.protocol).toBe('graphql');
  });

  it('rejects a graphql config without a typeName or with a bad one', () => {
    expect(() => mockConfigSchema.parse({ ...validConfig, protocol: 'graphql' })).toThrow();
    expect(() =>
      mockConfigSchema.parse({ ...validConfig, protocol: 'graphql', typeName: 'bad name' }),
    ).toThrow();
  });
});

describe('websocket config variant', () => {
  it('accepts a websocket config and defaults the stream interval', () => {
    const parsed = mockConfigSchema.parse({ ...validConfig, protocol: 'websocket' });

    expect(parsed.protocol).toBe('websocket');
    if (parsed.protocol === 'websocket') {
      expect(parsed.stream.intervalMs).toBe(1000);
    }
  });

  it('rejects out-of-range stream intervals', () => {
    expect(() =>
      mockConfigSchema.parse({
        ...validConfig,
        protocol: 'websocket',
        stream: { intervalMs: 10 },
      }),
    ).toThrow();
    expect(() =>
      mockConfigSchema.parse({
        ...validConfig,
        protocol: 'websocket',
        stream: { intervalMs: 120_000 },
      }),
    ).toThrow();
  });
});

describe('generatedMockSchema', () => {
  it('accepts a full generated mock', () => {
    const parsed = generatedMockSchema.parse({
      name: 'Orders API',
      description: 'Paginated list of orders',
      config: validConfig,
    });

    expect(parsed.config.protocol).toBe('rest');
  });

  it('rejects a generated mock without a config', () => {
    expect(() => generatedMockSchema.parse({ name: 'Orders API' })).toThrow();
  });
});
