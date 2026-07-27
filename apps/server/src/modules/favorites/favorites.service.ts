import type { MockRepository } from '../mocks/mock.repository';
import { MockNotFoundError } from '../mocks/mocks.errors';

import type { FavoriteRepository } from './favorite.repository';

export class FavoritesService {
  constructor(
    private readonly favorites: FavoriteRepository,
    private readonly mocks: MockRepository,
  ) {}

  list(userId: string): Promise<string[]> {
    return this.favorites.listMockIds(userId);
  }

  async add(userId: string, mockId: string): Promise<void> {
    // A user may only favourite a mock they own; an unknown or foreign id is a
    // 404, never a dangling favourite row.
    const mock = await this.mocks.findByIdForOwner(mockId, userId);
    if (!mock) {
      throw new MockNotFoundError();
    }
    await this.favorites.add(userId, mockId);
  }

  remove(userId: string, mockId: string): Promise<void> {
    return this.favorites.remove(userId, mockId);
  }
}
