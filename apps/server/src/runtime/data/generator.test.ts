import type { RestMockConfig } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { buildSeedRecords, generateRecords } from './generator';
import { createRng } from './rng';

const config: RestMockConfig = {
  protocol: 'rest',
  resource: 'orders',
  fields: [
    { name: 'id', type: 'uuid' },
    { name: 'customerName', type: 'string', semantic: 'personName' },
    { name: 'email', type: 'email' },
    { name: 'status', type: 'enum', enumValues: ['pending', 'shipped', 'delivered'] },
    { name: 'price', type: 'number', semantic: 'price', min: 10, max: 100 },
    { name: 'quantity', type: 'number', min: 1, max: 5 },
    { name: 'orderedAt', type: 'date' },
    {
      name: 'shippingAddress',
      type: 'object',
      fields: [
        { name: 'city', type: 'string', semantic: 'city' },
        { name: 'country', type: 'string', semantic: 'country' },
      ],
    },
    { name: 'tags', type: 'array', item: { name: 'tag', type: 'string' } },
  ],
  sampleRecords: [],
  behavior: { latencyMs: 0, errorRate: 0 },
  rules: [],
};

describe('generateRecords', () => {
  const records = generateRecords(config, 25, createRng('test-seed'));

  it('produces the requested number of records with every field', () => {
    expect(records).toHaveLength(25);
    for (const record of records) {
      expect(Object.keys(record).sort()).toEqual(config.fields.map((field) => field.name).sort());
    }
  });

  it('respects types and constraints', () => {
    for (const record of records) {
      expect(String(record.id)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab]/);
      expect(String(record.email)).toMatch(/^[a-z.]+@[a-z.]+$/);
      expect(['pending', 'shipped', 'delivered']).toContain(record.status);
      expect(record.price).toBeGreaterThanOrEqual(10);
      expect(record.price).toBeLessThanOrEqual(100);
      expect(Number.isInteger(record.quantity)).toBe(true);
      expect(record.quantity).toBeGreaterThanOrEqual(1);
      expect(record.quantity).toBeLessThanOrEqual(5);
      expect(() => new Date(String(record.orderedAt))).not.toThrow();
    }
  });

  it('recurses into objects and arrays', () => {
    const first = records[0] as { shippingAddress: Record<string, unknown>; tags: unknown[] };
    expect(typeof first.shippingAddress.city).toBe('string');
    expect(typeof first.shippingAddress.country).toBe('string');
    expect(Array.isArray(first.tags)).toBe(true);
    expect(first.tags.length).toBeGreaterThanOrEqual(1);
  });

  it('generates unique ids', () => {
    const ids = new Set(records.map((record) => String(record.id)));
    expect(ids.size).toBe(records.length);
  });

  it('is deterministic for the same seed', () => {
    const again = generateRecords(config, 25, createRng('test-seed'));
    expect(again).toEqual(records);
  });
});

describe('buildSeedRecords', () => {
  it('returns just the samples when no recordCount is set', () => {
    const samples = [
      { id: 's1', status: 'pending' },
      { id: 's2', status: 'shipped' },
    ];
    const seeded = buildSeedRecords({ ...config, sampleRecords: samples });

    expect(seeded).toHaveLength(2);
    expect(seeded[0]).toEqual(samples[0]);
  });

  it('expands to recordCount, samples first', () => {
    const samples = [{ id: 's1', status: 'pending' }];
    const seeded = buildSeedRecords({ ...config, sampleRecords: samples, recordCount: 10 });

    expect(seeded).toHaveLength(10);
    expect(seeded[0]?.id).toBe('s1');
  });

  it('assigns ids to sample records that lack one', () => {
    const seeded = buildSeedRecords({ ...config, sampleRecords: [{ status: 'pending' }] });

    expect(seeded[0]?.id).toBeDefined();
  });

  it('generates a default-sized dataset when there are no samples', () => {
    const seeded = buildSeedRecords(config);

    expect(seeded).toHaveLength(5);
  });
});
