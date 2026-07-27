import type { PrismaClient } from '@prisma/client';

export interface FavoriteRepository {
  /** Mock ids the user has favourited, most-recently-favourited first. */
  listMockIds(userId: string): Promise<string[]>;
  /** Idempotent: favouriting an already-favourited mock is a no-op. */
  add(userId: string, mockId: string): Promise<void>;
  /** Idempotent: removing a mock that isn't favourited is a no-op. */
  remove(userId: string, mockId: string): Promise<void>;
}

export class PrismaFavoriteRepository implements FavoriteRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listMockIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { mockId: true },
    });
    return rows.map((row) => row.mockId);
  }

  async add(userId: string, mockId: string): Promise<void> {
    // upsert with an empty update turns the composite-key conflict into a no-op,
    // so a repeated PUT stays idempotent.
    await this.prisma.favorite.upsert({
      where: { userId_mockId: { userId, mockId } },
      create: { userId, mockId },
      update: {},
    });
  }

  async remove(userId: string, mockId: string): Promise<void> {
    await this.prisma.favorite.deleteMany({ where: { userId, mockId } });
  }
}
