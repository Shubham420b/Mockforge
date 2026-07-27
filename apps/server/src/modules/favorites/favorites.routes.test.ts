import type { FavoritesResponse, MockDetail } from '@mockforge/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createPrismaClient } from '../../infra/db';
import { InMemoryMockStateStore } from '../../test/in-memory-mock-state-store';
import { buildTestApp } from '../../test/test-app';
import { TEST_DATABASE_URL } from '../../test/test-database';
import { AuthService } from '../auth/auth.service';
import { Argon2PasswordHasher } from '../auth/password-hasher';
import { PrismaUserRepository } from '../auth/user.repository';
import { PrismaMockRepository } from '../mocks/mock.repository';
import { MocksService } from '../mocks/mocks.service';

import { PrismaFavoriteRepository } from './favorite.repository';
import { FavoritesService } from './favorites.service';

// Integration: real Fastify app + real Prisma repositories + the migrated test DB.
const prisma = createPrismaClient(TEST_DATABASE_URL);

const validConfig = {
  protocol: 'rest',
  resource: 'orders',
  fields: [{ name: 'id', type: 'uuid' }],
  sampleRecords: [{ id: 'abc-1' }],
  behavior: { latencyMs: 0, errorRate: 0 },
};

describe('favorites routes', () => {
  let app: FastifyInstance;
  let token: string;
  let otherToken: string;

  beforeAll(async () => {
    const mockRepository = new PrismaMockRepository(prisma);
    app = await buildTestApp({
      authService: new AuthService(new PrismaUserRepository(prisma), new Argon2PasswordHasher()),
      mocksService: new MocksService(mockRepository, new InMemoryMockStateStore()),
      favoritesService: new FavoritesService(new PrismaFavoriteRepository(prisma), mockRepository),
    });
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
    const owner = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'owner@example.com', password: 'password123' },
    });
    token = owner.json<{ token: string }>().token;
    const other = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'other@example.com', password: 'password123' },
    });
    otherToken = other.json<{ token: string }>().token;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  const createMock = (authToken = token) =>
    app.inject({
      method: 'POST',
      url: '/api/mocks',
      headers: { authorization: `Bearer ${authToken}` },
      payload: { name: 'Orders mock', config: validConfig },
    });

  const listFavorites = (authToken = token) =>
    app.inject({
      method: 'GET',
      url: '/api/favorites',
      headers: { authorization: `Bearer ${authToken}` },
    });

  it('adds, lists, and removes a favourite (idempotently)', async () => {
    const { id } = (await createMock()).json<MockDetail>();
    const headers = { authorization: `Bearer ${token}` };

    expect((await listFavorites()).json<FavoritesResponse>().favorites).toEqual([]);

    const added = await app.inject({ method: 'PUT', url: `/api/favorites/${id}`, headers });
    expect(added.statusCode).toBe(204);

    // A repeated PUT stays a no-op, not a duplicate.
    await app.inject({ method: 'PUT', url: `/api/favorites/${id}`, headers });
    expect((await listFavorites()).json<FavoritesResponse>().favorites).toEqual([id]);

    const removed = await app.inject({ method: 'DELETE', url: `/api/favorites/${id}`, headers });
    expect(removed.statusCode).toBe(204);
    // Removing again is still a no-op success.
    const removedAgain = await app.inject({
      method: 'DELETE',
      url: `/api/favorites/${id}`,
      headers,
    });
    expect(removedAgain.statusCode).toBe(204);
    expect((await listFavorites()).json<FavoritesResponse>().favorites).toEqual([]);
  });

  it('scopes favourites to the user', async () => {
    const { id } = (await createMock()).json<MockDetail>();
    await app.inject({
      method: 'PUT',
      url: `/api/favorites/${id}`,
      headers: { authorization: `Bearer ${token}` },
    });

    expect((await listFavorites(otherToken)).json<FavoritesResponse>().favorites).toEqual([]);
  });

  it('rejects favouriting a mock the user does not own (404)', async () => {
    const { id } = (await createMock()).json<MockDetail>();

    const response = await app.inject({
      method: 'PUT',
      url: `/api/favorites/${id}`,
      headers: { authorization: `Bearer ${otherToken}` },
    });

    expect(response.statusCode).toBe(404);
  });

  it('drops the favourite when the mock is deleted', async () => {
    const { id } = (await createMock()).json<MockDetail>();
    const headers = { authorization: `Bearer ${token}` };

    await app.inject({ method: 'PUT', url: `/api/favorites/${id}`, headers });
    await app.inject({ method: 'DELETE', url: `/api/mocks/${id}`, headers });

    expect((await listFavorites()).json<FavoritesResponse>().favorites).toEqual([]);
  });

  it('rejects unauthenticated access', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/favorites' });

    expect(response.statusCode).toBe(401);
  });
});
