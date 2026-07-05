import { mockConfigSchema } from '@mockforge/shared';
import type { MockConfig, MockProtocol } from '@mockforge/shared';
import type { Mock, Prisma, PrismaClient } from '@prisma/client';

export interface MockRecord {
  id: string;
  publicId: string;
  ownerId: string;
  name: string;
  protocol: MockProtocol;
  config: MockConfig;
  isEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateMockData {
  ownerId: string;
  publicId: string;
  name: string;
  protocol: MockProtocol;
  config: MockConfig;
}

export interface UpdateMockData {
  name?: string;
  protocol?: MockProtocol;
  config?: MockConfig;
  isEnabled?: boolean;
}

export interface MockRepository {
  create(data: CreateMockData): Promise<MockRecord>;
  listByOwner(ownerId: string): Promise<MockRecord[]>;
  findByIdForOwner(id: string, ownerId: string): Promise<MockRecord | null>;
  /** Unscoped by owner: this is how the public runtime resolves a mock. */
  findByPublicId(publicId: string): Promise<MockRecord | null>;
  updateForOwner(id: string, ownerId: string, data: UpdateMockData): Promise<MockRecord | null>;
  deleteForOwner(id: string, ownerId: string): Promise<boolean>;
}

// The config column is JSONB; parsing on read keeps the runtime honest even
// if a row was written by an older schema version.
function toRecord(row: Mock): MockRecord {
  return { ...row, config: mockConfigSchema.parse(row.config) };
}

// MockConfig is JSON-serializable by construction; Prisma's JSON input type
// can't see that through `unknown` sample values, hence the single cast.
function toJsonColumn(config: MockConfig): Prisma.InputJsonValue {
  return config as Prisma.InputJsonValue;
}

export class PrismaMockRepository implements MockRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateMockData): Promise<MockRecord> {
    const row = await this.prisma.mock.create({
      data: { ...data, config: toJsonColumn(data.config) },
    });
    return toRecord(row);
  }

  async listByOwner(ownerId: string): Promise<MockRecord[]> {
    const rows = await this.prisma.mock.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toRecord);
  }

  async findByIdForOwner(id: string, ownerId: string): Promise<MockRecord | null> {
    const row = await this.prisma.mock.findFirst({ where: { id, ownerId } });
    return row ? toRecord(row) : null;
  }

  async findByPublicId(publicId: string): Promise<MockRecord | null> {
    const row = await this.prisma.mock.findUnique({ where: { publicId } });
    return row ? toRecord(row) : null;
  }

  async updateForOwner(
    id: string,
    ownerId: string,
    data: UpdateMockData,
  ): Promise<MockRecord | null> {
    const existing = await this.prisma.mock.findFirst({ where: { id, ownerId } });
    if (!existing) {
      return null;
    }
    const row = await this.prisma.mock.update({
      where: { id },
      data: { ...data, config: data.config ? toJsonColumn(data.config) : undefined },
    });
    return toRecord(row);
  }

  async deleteForOwner(id: string, ownerId: string): Promise<boolean> {
    const result = await this.prisma.mock.deleteMany({ where: { id, ownerId } });
    return result.count > 0;
  }
}
