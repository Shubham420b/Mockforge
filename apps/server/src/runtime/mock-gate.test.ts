import type { RestMockConfig, WebsocketMockConfig } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { InMemoryMockStateStore } from '../test/in-memory-mock-state-store';

import { gateMockRequest } from './mock-gate';
import type { MockConfigReader } from './mock-gate';

const restConfig: RestMockConfig = {
  protocol: 'rest',
  resource: 'orders',
  fields: [{ name: 'id', type: 'uuid' }],
  sampleRecords: [],
  recordCount: 5,
  behavior: { latencyMs: 0, errorRate: 0 },
  rules: [],
};

const websocketConfig: WebsocketMockConfig = {
  protocol: 'websocket',
  resource: 'ticks',
  fields: [{ name: 'id', type: 'uuid' }],
  sampleRecords: [],
  recordCount: 5,
  behavior: { latencyMs: 0, errorRate: 0 },
  stream: { intervalMs: 1000 },
};

function readerFor(config: RestMockConfig | WebsocketMockConfig): MockConfigReader {
  return {
    findByPublicId: () => Promise.resolve({ config, isEnabled: true, updatedAt: new Date(0) }),
  };
}

const gateOptions = { random: () => 0.5, sleep: () => Promise.resolve() };

describe('gateMockRequest seeding', () => {
  it('seeds a CRUD dataset for a REST mock (unchanged behaviour)', async () => {
    const store = new InMemoryMockStateStore();

    await gateMockRequest(readerFor(restConfig), store, 'pub-1', 'rest', gateOptions);

    expect(await store.exists('pub-1')).toBe(true);
    expect(await store.list('pub-1')).toHaveLength(5);
  });

  it('never seeds a dataset for a WebSocket mock — its engine only generates per tick', async () => {
    const store = new InMemoryMockStateStore();

    await gateMockRequest(readerFor(websocketConfig), store, 'pub-1', 'websocket', gateOptions);

    expect(await store.exists('pub-1')).toBe(false);
  });
});
