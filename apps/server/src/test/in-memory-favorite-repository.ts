import type { FavoriteRepository } from '../modules/favorites/favorite.repository';

interface FavoriteEntry {
  userId: string;
  mockId: string;
  order: number;
}

export class InMemoryFavoriteRepository implements FavoriteRepository {
  private readonly entries: FavoriteEntry[] = [];
  private nextOrder = 1;

  listMockIds(userId: string): Promise<string[]> {
    const ids = this.entries
      .filter((entry) => entry.userId === userId)
      .sort((a, b) => b.order - a.order)
      .map((entry) => entry.mockId);
    return Promise.resolve(ids);
  }

  add(userId: string, mockId: string): Promise<void> {
    const exists = this.entries.some((entry) => entry.userId === userId && entry.mockId === mockId);
    if (!exists) {
      this.entries.push({ userId, mockId, order: this.nextOrder++ });
    }
    return Promise.resolve();
  }

  remove(userId: string, mockId: string): Promise<void> {
    const index = this.entries.findIndex(
      (entry) => entry.userId === userId && entry.mockId === mockId,
    );
    if (index !== -1) {
      this.entries.splice(index, 1);
    }
    return Promise.resolve();
  }
}
