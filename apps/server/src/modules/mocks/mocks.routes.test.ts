import type { MockDetail } from '@mockforge/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createPrismaClient } from '../../infra/db';
import { InMemoryMockStateStore } from '../../test/in-memory-mock-state-store';
import { buildTestApp } from '../../test/test-app';
import { TEST_DATABASE_URL } from '../../test/test-database';
import { AuthService } from '../auth/auth.service';
import { Argon2PasswordHasher } from '../auth/password-hasher';
import { PrismaUserRepository } from '../auth/user.repository';

import { PrismaMockRepository } from './mock.repository';
import { MocksService } from './mocks.service';

// Integration: real Fastify app + real Prisma repositories + the migrated test DB.
const prisma = createPrismaClient(TEST_DATABASE_URL);

const validConfig = {
  protocol: 'rest',
  resource: 'orders',
  fields: [
    { name: 'id', type: 'uuid' },
    { name: 'status', type: 'enum', enumValues: ['pending', 'shipped'] },
  ],
  sampleRecords: [{ id: 'abc-1', status: 'pending' }],
  behavior: { latencyMs: 0, errorRate: 0 },
};

describe('mocks routes', () => {
  let app: FastifyInstance;
  let token: string;
  let otherToken: string;

  beforeAll(async () => {
    app = await buildTestApp({
      authService: new AuthService(new PrismaUserRepository(prisma), new Argon2PasswordHasher()),
      mocksService: new MocksService(
        new PrismaMockRepository(prisma),
        new InMemoryMockStateStore(),
      ),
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

  it('creates a mock with an unguessable public id', async () => {
    const response = await createMock();

    expect(response.statusCode).toBe(201);
    const mock = response.json<MockDetail>();
    expect(mock.publicId).toMatch(/^[\w-]{12}$/);
    expect(mock.protocol).toBe('rest');
    expect(mock.config.resource).toBe('orders');
  });

  it('rejects an invalid config with 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/mocks',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Bad', config: { ...validConfig, protocol: 'grpc' } },
    });

    expect(response.statusCode).toBe(400);
  });

  it('lists only the owner’s mocks', async () => {
    await createMock();
    await createMock(otherToken);

    const response = await app.inject({
      method: 'GET',
      url: '/api/mocks',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json<{ mocks: unknown[] }>().mocks).toHaveLength(1);
  });

  it('gets, updates, and deletes an owned mock', async () => {
    const { id } = (await createMock()).json<MockDetail>();
    const headers = { authorization: `Bearer ${token}` };

    const got = await app.inject({ method: 'GET', url: `/api/mocks/${id}`, headers });
    expect(got.statusCode).toBe(200);

    const updated = await app.inject({
      method: 'PUT',
      url: `/api/mocks/${id}`,
      headers,
      payload: { name: 'Renamed', isEnabled: false },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json<MockDetail>().name).toBe('Renamed');
    expect(updated.json<MockDetail>().isEnabled).toBe(false);

    const deleted = await app.inject({ method: 'DELETE', url: `/api/mocks/${id}`, headers });
    expect(deleted.statusCode).toBe(204);

    const gone = await app.inject({ method: 'GET', url: `/api/mocks/${id}`, headers });
    expect(gone.statusCode).toBe(404);
  });

  it('hides other users’ mocks (404, not 403)', async () => {
    const { id } = (await createMock()).json<MockDetail>();

    const response = await app.inject({
      method: 'GET',
      url: `/api/mocks/${id}`,
      headers: { authorization: `Bearer ${otherToken}` },
    });

    expect(response.statusCode).toBe(404);
  });

  it('rejects unauthenticated access', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/mocks' });

    expect(response.statusCode).toBe(401);
  });
});
