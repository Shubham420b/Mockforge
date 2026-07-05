import type { MockStateRecord, MockStateStore } from '../runtime/state/mock-state-store';

export class InMemoryMockStateStore implements MockStateStore {
  private readonly state = new Map<string, Map<string, MockStateRecord>>();

  exists(publicId: string): Promise<boolean> {
    return Promise.resolve(this.state.has(publicId));
  }

  putMany(publicId: string, records: readonly MockStateRecord[]): Promise<void> {
    const bucket = this.state.get(publicId) ?? new Map<string, MockStateRecord>();
    for (const record of records) {
      bucket.set(String(record.id), record);
    }
    this.state.set(publicId, bucket);
    return Promise.resolve();
  }

  list(publicId: string): Promise<MockStateRecord[]> {
    return Promise.resolve([...(this.state.get(publicId)?.values() ?? [])]);
  }

  get(publicId: string, id: string): Promise<MockStateRecord | null> {
    return Promise.resolve(this.state.get(publicId)?.get(id) ?? null);
  }

  put(publicId: string, id: string, record: MockStateRecord): Promise<void> {
    const bucket = this.state.get(publicId) ?? new Map<string, MockStateRecord>();
    bucket.set(id, record);
    this.state.set(publicId, bucket);
    return Promise.resolve();
  }

  delete(publicId: string, id: string): Promise<boolean> {
    return Promise.resolve(this.state.get(publicId)?.delete(id) ?? false);
  }

  clear(publicId: string): Promise<void> {
    this.state.delete(publicId);
    return Promise.resolve();
  }
}
