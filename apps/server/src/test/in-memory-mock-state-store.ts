import type {
  MockStateRecord,
  MockStateStore,
  RateWindow,
} from '../runtime/state/mock-state-store';

export class InMemoryMockStateStore implements MockStateStore {
  private readonly state = new Map<string, Map<string, MockStateRecord>>();
  private readonly rateWindows = new Map<string, { count: number; expiresAtMs: number }>();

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

  incrementRateWindow(publicId: string, windowSeconds: number): Promise<RateWindow> {
    const now = Date.now();
    const window = this.rateWindows.get(publicId);
    if (!window || window.expiresAtMs <= now) {
      this.rateWindows.set(publicId, { count: 1, expiresAtMs: now + windowSeconds * 1000 });
      return Promise.resolve({ count: 1, retryAfterSeconds: windowSeconds });
    }
    window.count += 1;
    return Promise.resolve({
      count: window.count,
      retryAfterSeconds: Math.max(1, Math.ceil((window.expiresAtMs - now) / 1000)),
    });
  }
}
