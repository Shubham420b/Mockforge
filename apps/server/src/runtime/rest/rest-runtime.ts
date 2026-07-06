import { randomUUID } from 'node:crypto';

import type { RestMockConfig } from '@mockforge/shared';

import { gateMockRequest } from '../mock-gate';
import type { MockConfigReader } from '../mock-gate';
import {
  MockEndpointNotFoundError,
  RecordConflictError,
  RecordNotFoundError,
} from '../runtime.errors';
import type { MockStateRecord, MockStateStore } from '../state/mock-state-store';

export type { MockConfigReader } from '../mock-gate';

export interface ListQuery {
  limit: number;
  offset: number;
  sort?: string;
  filters: Readonly<Record<string, string>>;
}

export interface ListResult {
  data: MockStateRecord[];
  total: number;
  limit: number;
  offset: number;
}

interface EngineOptions {
  /** Injectable for deterministic error-injection and latency tests. */
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Only string/number ids are honoured from client bodies; anything else gets a fresh uuid. */
function clientProvidedId(value: unknown): string | null {
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  if (typeof value === 'number') {
    return String(value);
  }
  return null;
}

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  return String(a).localeCompare(String(b));
}

export class RestRuntimeEngine {
  private readonly random: () => number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(
    private readonly reader: MockConfigReader,
    private readonly store: MockStateStore,
    options: EngineOptions = {},
  ) {
    this.random = options.random ?? Math.random;
    this.sleep = options.sleep ?? defaultSleep;
  }

  /**
   * Gate the request (behaviour + lazy seeding) exactly once per HTTP request.
   * Routes call this first — so conditional rules and CRUD share one latency
   * wait and one error-rate roll — then dispatch to a CRUD method below.
   */
  async open(publicId: string): Promise<RestMockConfig> {
    const { config } = await gateMockRequest(this.reader, this.store, publicId, 'rest', {
      random: this.random,
      sleep: this.sleep,
    });
    if (config.protocol !== 'rest') {
      throw new MockEndpointNotFoundError();
    }
    return config;
  }

  /** The runtime serves exactly the configured resource segment; anything else is a 404. */
  assertResource(config: RestMockConfig, resource: string): void {
    if (config.resource !== resource) {
      throw new MockEndpointNotFoundError();
    }
  }

  async list(publicId: string, query: ListQuery): Promise<ListResult> {
    const records = await this.store.list(publicId);

    const filtered = records.filter((record) =>
      Object.entries(query.filters).every(([field, value]) => String(record[field]) === value),
    );

    const sortField = query.sort?.replace(/^-/, '') ?? 'id';
    const direction = query.sort?.startsWith('-') ? -1 : 1;
    filtered.sort((a, b) => direction * compareValues(a[sortField], b[sortField]));

    return {
      data: filtered.slice(query.offset, query.offset + query.limit),
      total: filtered.length,
      limit: query.limit,
      offset: query.offset,
    };
  }

  async get(publicId: string, id: string): Promise<MockStateRecord> {
    const record = await this.store.get(publicId, id);
    if (!record) {
      throw new RecordNotFoundError(id);
    }
    return record;
  }

  async create(publicId: string, body: MockStateRecord): Promise<MockStateRecord> {
    const id = clientProvidedId(body.id) ?? randomUUID();
    if (await this.store.get(publicId, id)) {
      throw new RecordConflictError(id);
    }
    const record = { ...body, id };
    await this.store.put(publicId, id, record);
    return record;
  }

  async replace(publicId: string, id: string, body: MockStateRecord): Promise<MockStateRecord> {
    await this.requireRecord(publicId, id);
    const record = { ...body, id };
    await this.store.put(publicId, id, record);
    return record;
  }

  async merge(publicId: string, id: string, body: MockStateRecord): Promise<MockStateRecord> {
    const existing = await this.requireRecord(publicId, id);
    const record = { ...existing, ...body, id };
    await this.store.put(publicId, id, record);
    return record;
  }

  async remove(publicId: string, id: string): Promise<void> {
    const deleted = await this.store.delete(publicId, id);
    if (!deleted) {
      throw new RecordNotFoundError(id);
    }
  }

  private async requireRecord(publicId: string, id: string): Promise<MockStateRecord> {
    const record = await this.store.get(publicId, id);
    if (!record) {
      throw new RecordNotFoundError(id);
    }
    return record;
  }
}
