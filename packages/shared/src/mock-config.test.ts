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
