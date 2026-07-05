import type {
  CreateMockData,
  MockRecord,
  MockRepository,
  UpdateMockData,
} from '../modules/mocks/mock.repository';

export class InMemoryMockRepository implements MockRepository {
  private readonly mocks: MockRecord[] = [];
  private nextId = 1;

  create(data: CreateMockData): Promise<MockRecord> {
    const now = new Date();
    const record: MockRecord = {
      id: `mock-${this.nextId++}`,
      isEnabled: true,
      createdAt: now,
      updatedAt: now,
      ...data,
    };
    this.mocks.push(record);
    return Promise.resolve(record);
  }

  listByOwner(ownerId: string): Promise<MockRecord[]> {
    return Promise.resolve(this.mocks.filter((mock) => mock.ownerId === ownerId));
  }

  findByIdForOwner(id: string, ownerId: string): Promise<MockRecord | null> {
    return Promise.resolve(
      this.mocks.find((mock) => mock.id === id && mock.ownerId === ownerId) ?? null,
    );
  }

  findByPublicId(publicId: string): Promise<MockRecord | null> {
    return Promise.resolve(this.mocks.find((mock) => mock.publicId === publicId) ?? null);
  }

  findByIdForOwnerIndex(id: string, ownerId: string): number {
    return this.mocks.findIndex((mock) => mock.id === id && mock.ownerId === ownerId);
  }

  updateForOwner(id: string, ownerId: string, data: UpdateMockData): Promise<MockRecord | null> {
    const index = this.findByIdForOwnerIndex(id, ownerId);
    const existing = this.mocks[index];
    if (!existing) {
      return Promise.resolve(null);
    }
    const updated: MockRecord = {
      ...existing,
      name: data.name ?? existing.name,
      protocol: data.protocol ?? existing.protocol,
      config: data.config ?? existing.config,
      isEnabled: data.isEnabled ?? existing.isEnabled,
      updatedAt: new Date(),
    };
    this.mocks[index] = updated;
    return Promise.resolve(updated);
  }

  deleteForOwner(id: string, ownerId: string): Promise<boolean> {
    const index = this.findByIdForOwnerIndex(id, ownerId);
    if (index === -1) {
      return Promise.resolve(false);
    }
    this.mocks.splice(index, 1);
    return Promise.resolve(true);
  }
}
