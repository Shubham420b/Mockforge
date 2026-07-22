import type { CreateMockInput, MockConfig, UpdateMockInput } from '@mockforge/shared';
import { nanoid } from 'nanoid';

import type { MockRecord, MockRepository } from './mock.repository';
import { MockNotFoundError } from './mocks.errors';

/** Length of the unguessable id used in live mock URLs (§10). */
const PUBLIC_ID_LENGTH = 12;

/**
 * Whether a config edit changes the *data shape* (and so invalidates seeded
 * runtime records). Behaviour-only edits — latency, error rate, rate limit —
 * leave the shape untouched and must preserve the mock's CRUD state.
 */
function seedShapeChanged(before: MockConfig, after: MockConfig): boolean {
  const shape = (config: MockConfig): string =>
    JSON.stringify({
      resource: config.resource,
      recordCount: config.recordCount,
      fields: config.fields,
      sampleRecords: config.sampleRecords,
    });
  return shape(before) !== shape(after);
}

/** The one slice of the state store this module needs (§7 ISP). */
export interface MockStateCleaner {
  clear(publicId: string): Promise<void>;
}

export class MocksService {
  constructor(
    private readonly mocks: MockRepository,
    private readonly state: MockStateCleaner,
  ) {}

  create(ownerId: string, input: CreateMockInput): Promise<MockRecord> {
    return this.mocks.create({
      ownerId,
      publicId: nanoid(PUBLIC_ID_LENGTH),
      name: input.name,
      protocol: input.config.protocol,
      config: input.config,
    });
  }

  list(ownerId: string): Promise<MockRecord[]> {
    return this.mocks.listByOwner(ownerId);
  }

  async get(ownerId: string, id: string): Promise<MockRecord> {
    const mock = await this.mocks.findByIdForOwner(id, ownerId);
    if (!mock) {
      throw new MockNotFoundError();
    }
    return mock;
  }

  async update(ownerId: string, id: string, input: UpdateMockInput): Promise<MockRecord> {
    const existing = await this.mocks.findByIdForOwner(id, ownerId);
    if (!existing) {
      throw new MockNotFoundError();
    }
    const updated = await this.mocks.updateForOwner(id, ownerId, {
      name: input.name,
      config: input.config,
      protocol: input.config?.protocol,
      isEnabled: input.isEnabled,
    });
    if (!updated) {
      throw new MockNotFoundError();
    }
    // Re-seed only when the data shape changes; a behaviour-only edit (latency,
    // error rate, rate limit) must not discard the mock's CRUD state.
    if (input.config && seedShapeChanged(existing.config, input.config)) {
      await this.state.clear(updated.publicId);
    }
    return updated;
  }

  async remove(ownerId: string, id: string): Promise<void> {
    const mock = await this.get(ownerId, id);
    await this.mocks.deleteForOwner(id, ownerId);
    await this.state.clear(mock.publicId);
  }

  /** Explicit re-seed: next runtime request rebuilds state from the config. */
  async resetState(ownerId: string, id: string): Promise<void> {
    const mock = await this.get(ownerId, id);
    await this.state.clear(mock.publicId);
  }
}
