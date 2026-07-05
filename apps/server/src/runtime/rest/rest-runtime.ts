import { randomUUID } from 'node:crypto';

import type { Latency, MockConfig, RestMockConfig } from '@mockforge/shared';

import { buildSeedRecords } from '../data/generator';
import { createRng } from '../data/rng';
import type { MockStateRecord, MockStateStore } from '../state/mock-state-store';

import {
  InjectedFaultError,
  MockEndpointNotFoundError,
  RecordConflictError,
  RecordNotFoundError,
} from './runtime.errors';

/** The narrow read surface the runtime needs (§7 ISP) — not the full repository. */
export interface MockConfigReader {
  findByPublicId(publicId: string): Promise<{ config: MockConfig; isEnabled: boolean } | null>;
}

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

  async list(publicId: string, resource: string, query: ListQuery): Promise<ListResult> {
    await this.prepare(publicId, resource);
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

  async get(publicId: string, resource: string, id: string): Promise<MockStateRecord> {
    await this.prepare(publicId, resource);
    const record = await this.store.get(publicId, id);
    if (!record) {
      throw new RecordNotFoundError(id);
    }
    return record;
  }

  async create(
    publicId: string,
    resource: string,
    body: MockStateRecord,
  ): Promise<MockStateRecord> {
    await this.prepare(publicId, resource);
    const id = clientProvidedId(body.id) ?? randomUUID();
    if (await this.store.get(publicId, id)) {
      throw new RecordConflictError(id);
    }
    const record = { ...body, id };
    await this.store.put(publicId, id, record);
    return record;
  }

  async replace(
    publicId: string,
    resource: string,
    id: string,
    body: MockStateRecord,
  ): Promise<MockStateRecord> {
    await this.prepare(publicId, resource);
    await this.requireRecord(publicId, id);
    const record = { ...body, id };
    await this.store.put(publicId, id, record);
    return record;
  }

  async merge(
    publicId: string,
    resource: string,
    id: string,
    body: MockStateRecord,
  ): Promise<MockStateRecord> {
    await this.prepare(publicId, resource);
    const existing = await this.requireRecord(publicId, id);
    const record = { ...existing, ...body, id };
    await this.store.put(publicId, id, record);
    return record;
  }

  async remove(publicId: string, resource: string, id: string): Promise<void> {
    await this.prepare(publicId, resource);
    const deleted = await this.store.delete(publicId, id);
    if (!deleted) {
      throw new RecordNotFoundError(id);
    }
  }

  /** Resolve + gate the mock, apply behaviour (latency, error injection), lazily seed. */
  private async prepare(publicId: string, resource: string): Promise<RestMockConfig> {
    const mock = await this.reader.findByPublicId(publicId);
    if (!mock || !mock.isEnabled || mock.config.protocol !== 'rest') {
      throw new MockEndpointNotFoundError();
    }
    const config = mock.config;
    if (config.resource !== resource) {
      throw new MockEndpointNotFoundError();
    }

    const latency = this.resolveLatency(config.behavior.latencyMs);
    if (latency > 0) {
      await this.sleep(latency);
    }
    if (config.behavior.errorRate > 0 && this.random() < config.behavior.errorRate) {
      throw new InjectedFaultError();
    }

    if (!(await this.store.exists(publicId))) {
      await this.store.putMany(publicId, buildSeedRecords(config, createRng(publicId)));
    }
    return config;
  }

  private resolveLatency(latency: Latency): number {
    if (typeof latency === 'number') {
      return latency;
    }
    return latency.minMs + Math.floor(this.random() * (latency.maxMs - latency.minMs + 1));
  }

  private async requireRecord(publicId: string, id: string): Promise<MockStateRecord> {
    const record = await this.store.get(publicId, id);
    if (!record) {
      throw new RecordNotFoundError(id);
    }
    return record;
  }
}
