import type { Redis } from 'ioredis';

export type MockStateRecord = Record<string, unknown>;

/**
 * Per-mock mutable CRUD state, keyed by publicId (§2: state lives in Redis,
 * not process memory, so the serving layer stays stateless).
 */
export interface MockStateStore {
  exists(publicId: string): Promise<boolean>;
  putMany(publicId: string, records: readonly MockStateRecord[]): Promise<void>;
  list(publicId: string): Promise<MockStateRecord[]>;
  get(publicId: string, id: string): Promise<MockStateRecord | null>;
  put(publicId: string, id: string, record: MockStateRecord): Promise<void>;
  delete(publicId: string, id: string): Promise<boolean>;
  clear(publicId: string): Promise<void>;
}

const KEY_PREFIX = 'mock:state:';

export class RedisMockStateStore implements MockStateStore {
  constructor(private readonly redis: Redis) {}

  private key(publicId: string): string {
    return `${KEY_PREFIX}${publicId}`;
  }

  async exists(publicId: string): Promise<boolean> {
    return (await this.redis.exists(this.key(publicId))) === 1;
  }

  async putMany(publicId: string, records: readonly MockStateRecord[]): Promise<void> {
    if (records.length === 0) {
      return;
    }
    const entries = Object.fromEntries(
      records.map((record) => [String(record.id), JSON.stringify(record)]),
    );
    await this.redis.hset(this.key(publicId), entries);
  }

  async list(publicId: string): Promise<MockStateRecord[]> {
    const values = await this.redis.hvals(this.key(publicId));
    return values.map((value) => JSON.parse(value) as MockStateRecord);
  }

  async get(publicId: string, id: string): Promise<MockStateRecord | null> {
    const value = await this.redis.hget(this.key(publicId), id);
    return value === null ? null : (JSON.parse(value) as MockStateRecord);
  }

  async put(publicId: string, id: string, record: MockStateRecord): Promise<void> {
    await this.redis.hset(this.key(publicId), id, JSON.stringify(record));
  }

  async delete(publicId: string, id: string): Promise<boolean> {
    return (await this.redis.hdel(this.key(publicId), id)) === 1;
  }

  async clear(publicId: string): Promise<void> {
    await this.redis.del(this.key(publicId));
  }
}
