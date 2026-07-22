import type { MockConfig } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import type { CreateMockData, MockRecord, MockRepository, UpdateMockData } from './mock.repository';
import { MocksService } from './mocks.service';

function restConfig(options: { latencyMs?: number; extraField?: boolean } = {}): MockConfig {
  const fields = [
    { name: 'id', type: 'uuid' as const },
    { name: 'title', type: 'string' as const },
  ];
  if (options.extraField) {
    fields.push({ name: 'note', type: 'string' as const });
  }
  return {
    protocol: 'rest',
    resource: 'items',
    fields,
    sampleRecords: [],
    recordCount: 5,
    behavior: { latencyMs: options.latencyMs ?? 0, errorRate: 0 },
    rules: [],
  };
}

function makeRecord(): MockRecord {
  return {
    id: 'mock-1',
    publicId: 'pub-1',
    ownerId: 'owner-1',
    name: 'Items',
    protocol: 'rest',
    config: restConfig(),
    isEnabled: true,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

/** In-memory repository; updateForOwner replaces the record (never mutates in place). */
class FakeMockRepository implements MockRepository {
  constructor(private record: MockRecord) {}

  create(data: CreateMockData): Promise<MockRecord> {
    return Promise.resolve({ ...this.record, ...data });
  }
  listByOwner(ownerId: string): Promise<MockRecord[]> {
    return Promise.resolve(this.record.ownerId === ownerId ? [this.record] : []);
  }
  findByIdForOwner(id: string, ownerId: string): Promise<MockRecord | null> {
    const match = id === this.record.id && ownerId === this.record.ownerId;
    return Promise.resolve(match ? this.record : null);
  }
  findByPublicId(publicId: string): Promise<MockRecord | null> {
    return Promise.resolve(publicId === this.record.publicId ? this.record : null);
  }
  updateForOwner(id: string, ownerId: string, data: UpdateMockData): Promise<MockRecord | null> {
    if (id !== this.record.id || ownerId !== this.record.ownerId) {
      return Promise.resolve(null);
    }
    this.record = {
      ...this.record,
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.protocol !== undefined ? { protocol: data.protocol } : {}),
      ...(data.config !== undefined ? { config: data.config } : {}),
      ...(data.isEnabled !== undefined ? { isEnabled: data.isEnabled } : {}),
    };
    return Promise.resolve(this.record);
  }
  deleteForOwner(id: string, ownerId: string): Promise<boolean> {
    return Promise.resolve(id === this.record.id && ownerId === this.record.ownerId);
  }
}

class SpyStateCleaner {
  readonly cleared: string[] = [];
  clear(publicId: string): Promise<void> {
    this.cleared.push(publicId);
    return Promise.resolve();
  }
}

describe('MocksService.update', () => {
  it('preserves runtime state when only behaviour changes', async () => {
    const state = new SpyStateCleaner();
    const service = new MocksService(new FakeMockRepository(makeRecord()), state);

    await service.update('owner-1', 'mock-1', { config: restConfig({ latencyMs: 500 }) });

    expect(state.cleared).toEqual([]);
  });

  it('re-seeds runtime state when the data shape changes', async () => {
    const state = new SpyStateCleaner();
    const service = new MocksService(new FakeMockRepository(makeRecord()), state);

    await service.update('owner-1', 'mock-1', { config: restConfig({ extraField: true }) });

    expect(state.cleared).toEqual(['pub-1']);
  });

  it('does not touch runtime state when only the enabled flag changes', async () => {
    const state = new SpyStateCleaner();
    const service = new MocksService(new FakeMockRepository(makeRecord()), state);

    await service.update('owner-1', 'mock-1', { isEnabled: false });

    expect(state.cleared).toEqual([]);
  });
});
