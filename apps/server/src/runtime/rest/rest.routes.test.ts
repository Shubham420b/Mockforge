import type { MockDetail, RestMockConfig } from '@mockforge/shared';
import type { FastifyInstance } from 'fastify';
import { Redis } from 'ioredis';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createPrismaClient } from '../../infra/db';
import { AuthService } from '../../modules/auth/auth.service';
import { Argon2PasswordHasher } from '../../modules/auth/password-hasher';
import { PrismaUserRepository } from '../../modules/auth/user.repository';
import { PrismaMockRepository } from '../../modules/mocks/mock.repository';
import { MocksService } from '../../modules/mocks/mocks.service';
import { buildTestApp } from '../../test/test-app';
import { TEST_DATABASE_URL } from '../../test/test-database';
import { RedisMockStateStore } from '../state/mock-state-store';

import { RestRuntimeEngine } from './rest-runtime';

// Full-stack integration: Prisma-backed configs + real Redis state (db 15).
const TEST_REDIS_URL = 'redis://localhost:6379/15';

const prisma = createPrismaClient(TEST_DATABASE_URL);
const redis = new Redis(TEST_REDIS_URL, { maxRetriesPerRequest: 3 });

const baseConfig: RestMockConfig = {
  protocol: 'rest',
  resource: 'orders',
  fields: [
    { name: 'id', type: 'uuid' },
    { name: 'status', type: 'enum', enumValues: ['pending', 'shipped'] },
    { name: 'price', type: 'number', semantic: 'price', min: 10, max: 100 },
  ],
  sampleRecords: [
    { id: 'seed-1', status: 'pending', price: 20 },
    { id: 'seed-2', status: 'shipped', price: 80 },
  ],
  recordCount: 6,
  behavior: { latencyMs: 0, errorRate: 0 },
  rules: [],
};

describe('REST runtime', () => {
  let app: FastifyInstance;
  let token: string;

  beforeAll(async () => {
    const mockRepository = new PrismaMockRepository(prisma);
    const stateStore = new RedisMockStateStore(redis);
    app = await buildTestApp({
      authService: new AuthService(new PrismaUserRepository(prisma), new Argon2PasswordHasher()),
      mocksService: new MocksService(mockRepository, stateStore),
      restRuntime: new RestRuntimeEngine(mockRepository, stateStore),
    });
  });

  beforeEach(async () => {
    await redis.flushdb();
    await prisma.user.deleteMany();
    const registered = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'runtime@example.com', password: 'password123' },
    });
    token = registered.json<{ token: string }>().token;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    redis.disconnect();
  });

  async function createMock(config: RestMockConfig = baseConfig): Promise<MockDetail> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/mocks',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Orders mock', config },
    });
    return response.json<MockDetail>();
  }

  it('seeds lazily and serves the collection with pagination metadata', async () => {
    const mock = await createMock();

    const response = await app.inject({ method: 'GET', url: `/mock/${mock.publicId}/orders` });

    expect(response.statusCode).toBe(200);
    const body = response.json<{ data: unknown[]; total: number; limit: number }>();
    expect(body.total).toBe(6); // 2 samples + 4 generated
    expect(body.data).toHaveLength(6);
    expect(body.limit).toBe(50);
  });

  it('supports filtering, sorting, and paging', async () => {
    const mock = await createMock();

    const filtered = await app.inject({
      method: 'GET',
      url: `/mock/${mock.publicId}/orders?status=pending`,
    });
    const filteredBody = filtered.json<{ data: { status: string }[] }>();
    expect(filteredBody.data.length).toBeGreaterThan(0);
    for (const record of filteredBody.data) {
      expect(record.status).toBe('pending');
    }

    const sorted = await app.inject({
      method: 'GET',
      url: `/mock/${mock.publicId}/orders?sort=-price&limit=2`,
    });
    const sortedBody = sorted.json<{ data: { price: number }[]; total: number }>();
    expect(sortedBody.data).toHaveLength(2);
    expect(sortedBody.total).toBe(6);
    const [first, second] = sortedBody.data;
    expect(first && second && first.price >= second.price).toBe(true);
  });

  it('supports the full stateful CRUD cycle (FR-2.3)', async () => {
    const mock = await createMock();
    const base = `/mock/${mock.publicId}/orders`;

    const created = await app.inject({
      method: 'POST',
      url: base,
      payload: { status: 'pending', price: 55 },
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json<{ id: string }>();

    const fetched = await app.inject({ method: 'GET', url: `${base}/${id}` });
    expect(fetched.statusCode).toBe(200);
    expect(fetched.json<{ price: number }>().price).toBe(55);

    const patched = await app.inject({
      method: 'PATCH',
      url: `${base}/${id}`,
      payload: { status: 'shipped' },
    });
    expect(patched.json<{ status: string; price: number }>()).toMatchObject({
      status: 'shipped',
      price: 55,
    });

    const replaced = await app.inject({
      method: 'PUT',
      url: `${base}/${id}`,
      payload: { status: 'pending', price: 10 },
    });
    expect(replaced.json<{ id: string }>().id).toBe(id);

    const deleted = await app.inject({ method: 'DELETE', url: `${base}/${id}` });
    expect(deleted.statusCode).toBe(204);

    const gone = await app.inject({ method: 'GET', url: `${base}/${id}` });
    expect(gone.statusCode).toBe(404);
  });

  it('returns 409 when creating a record with an existing id', async () => {
    const mock = await createMock();

    const response = await app.inject({
      method: 'POST',
      url: `/mock/${mock.publicId}/orders`,
      payload: { id: 'seed-1', status: 'pending' },
    });

    expect(response.statusCode).toBe(409);
  });

  it('404s for unknown publicId, wrong resource, and disabled mocks', async () => {
    const mock = await createMock();

    expect(
      (await app.inject({ method: 'GET', url: '/mock/does-not-exist/orders' })).statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: 'GET', url: `/mock/${mock.publicId}/customers` })).statusCode,
    ).toBe(404);

    await app.inject({
      method: 'PUT',
      url: `/api/mocks/${mock.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { isEnabled: false },
    });
    expect(
      (await app.inject({ method: 'GET', url: `/mock/${mock.publicId}/orders` })).statusCode,
    ).toBe(404);
  });

  it('serves conditional responses with custom status and headers (FR-2.4, FR-2.5)', async () => {
    const mock = await createMock({
      ...baseConfig,
      rules: [
        {
          match: { method: 'GET', path: '/orders', query: { status: 'failed' } },
          response: {
            status: 503,
            headers: { 'x-mock-rule': 'outage' },
            body: { error: 'upstream unavailable' },
          },
        },
        {
          match: { method: 'POST', path: '/orders', bodyContains: { amount: -1 } },
          response: { status: 422, body: { error: 'amount must be positive' } },
        },
      ],
    });
    const base = `/mock/${mock.publicId}/orders`;

    const ruled = await app.inject({ method: 'GET', url: `${base}?status=failed` });
    expect(ruled.statusCode).toBe(503);
    expect(ruled.headers['x-mock-rule']).toBe('outage');
    expect(ruled.json<{ error: string }>().error).toBe('upstream unavailable');

    const bodyRuled = await app.inject({ method: 'POST', url: base, payload: { amount: -1 } });
    expect(bodyRuled.statusCode).toBe(422);

    // Non-matching requests fall through to normal stateful CRUD (here: unfiltered list).
    const fallthrough = await app.inject({ method: 'GET', url: base });
    expect(fallthrough.statusCode).toBe(200);
    expect(fallthrough.json<{ total: number }>().total).toBe(6);
    const created = await app.inject({ method: 'POST', url: base, payload: { amount: 10 } });
    expect(created.statusCode).toBe(201);
  });

  it('serves rules on paths outside the resource routes via the catch-all', async () => {
    const mock = await createMock({
      ...baseConfig,
      rules: [
        {
          match: { method: 'POST', path: '/orders/42/refund' },
          response: { status: 202, body: { refundId: 'r-1' } },
        },
      ],
    });

    const ruled = await app.inject({
      method: 'POST',
      url: `/mock/${mock.publicId}/orders/42/refund`,
    });
    expect(ruled.statusCode).toBe(202);
    expect(ruled.json<{ refundId: string }>().refundId).toBe('r-1');

    const unmatched = await app.inject({
      method: 'GET',
      url: `/mock/${mock.publicId}/orders/42/items`,
    });
    expect(unmatched.statusCode).toBe(404);
  });

  it('matches rules on headers (FR-2.4)', async () => {
    const mock = await createMock({
      ...baseConfig,
      rules: [
        {
          match: { headers: { 'x-api-version': 'v1' } },
          response: { status: 410, body: { error: 'v1 is retired' } },
        },
      ],
    });

    const ruled = await app.inject({
      method: 'GET',
      url: `/mock/${mock.publicId}/orders`,
      headers: { 'X-Api-Version': 'v1' },
    });
    expect(ruled.statusCode).toBe(410);

    const fallthrough = await app.inject({ method: 'GET', url: `/mock/${mock.publicId}/orders` });
    expect(fallthrough.statusCode).toBe(200);
  });

  it('injects errors at the configured rate (FR-5.2)', async () => {
    const mock = await createMock({
      ...baseConfig,
      behavior: { latencyMs: 0, errorRate: 1 },
    });

    const response = await app.inject({ method: 'GET', url: `/mock/${mock.publicId}/orders` });

    expect(response.statusCode).toBe(500);
    expect(response.json<{ error: string }>().error).toBe('InjectedError');
  });

  it('returns 429 with Retry-After once the rate limit is exhausted (FR-5.4)', async () => {
    const mock = await createMock({
      ...baseConfig,
      behavior: { latencyMs: 0, errorRate: 0, rateLimit: { maxRequests: 3, windowSeconds: 60 } },
    });
    const url = `/mock/${mock.publicId}/orders`;

    for (let i = 0; i < 3; i++) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(200);
    }

    const limited = await app.inject({ method: 'GET', url });
    expect(limited.statusCode).toBe(429);
    expect(limited.json<{ error: string }>().error).toBe('RateLimitExceeded');
    const retryAfter = Number(limited.headers['retry-after']);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
  });

  it('applies configured latency (FR-5.1)', async () => {
    const mock = await createMock({
      ...baseConfig,
      behavior: { latencyMs: 120, errorRate: 0 },
    });

    const started = Date.now();
    const response = await app.inject({ method: 'GET', url: `/mock/${mock.publicId}/orders` });
    const elapsed = Date.now() - started;

    expect(response.statusCode).toBe(200);
    expect(elapsed).toBeGreaterThanOrEqual(110);
  });

  it('resets state when the config changes and via the explicit endpoint', async () => {
    const mock = await createMock();
    const base = `/mock/${mock.publicId}/orders`;
    const headers = { authorization: `Bearer ${token}` };

    await app.inject({ method: 'POST', url: base, payload: { status: 'pending' } });
    expect((await app.inject({ method: 'GET', url: base })).json<{ total: number }>().total).toBe(
      7,
    );

    await app.inject({ method: 'POST', url: `/api/mocks/${mock.id}/reset-state`, headers });
    expect((await app.inject({ method: 'GET', url: base })).json<{ total: number }>().total).toBe(
      6,
    );

    await app.inject({ method: 'POST', url: base, payload: { status: 'pending' } });
    await app.inject({
      method: 'PUT',
      url: `/api/mocks/${mock.id}`,
      headers,
      payload: { config: { ...baseConfig, recordCount: 3 } },
    });
    expect((await app.inject({ method: 'GET', url: base })).json<{ total: number }>().total).toBe(
      3,
    );
  });
});
