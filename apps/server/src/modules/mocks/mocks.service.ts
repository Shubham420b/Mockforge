import type { CreateMockInput, UpdateMockInput } from '@mockforge/shared';
import { nanoid } from 'nanoid';

import type { MockRecord, MockRepository } from './mock.repository';
import { MockNotFoundError } from './mocks.errors';

/** Length of the unguessable id used in live mock URLs (§10). */
const PUBLIC_ID_LENGTH = 12;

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
    const updated = await this.mocks.updateForOwner(id, ownerId, {
      name: input.name,
      config: input.config,
      protocol: input.config?.protocol,
      isEnabled: input.isEnabled,
    });
    if (!updated) {
      throw new MockNotFoundError();
    }
    // A changed config makes existing runtime state stale (shape mismatch).
    if (input.config) {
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
