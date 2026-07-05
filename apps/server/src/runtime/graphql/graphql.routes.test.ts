import type { GraphqlMockConfig, MockDetail } from '@mockforge/shared';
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

import { GraphqlRuntimeEngine } from './graphql-runtime';

// Full-stack integration: Prisma-backed configs + real Redis state (db 15).
const TEST_REDIS_URL = 'redis://localhost:6379/15';

const prisma = createPrismaClient(TEST_DATABASE_URL);
const redis = new Redis(TEST_REDIS_URL, { maxRetriesPerRequest: 3 });

const baseConfig: GraphqlMockConfig = {
  protocol: 'graphql',
  typeName: 'Order',
  resource: 'orders',
  fields: [
    { name: 'id', type: 'uuid' },
    { name: 'status', type: 'enum', enumValues: ['pending', 'shipped'] },
    {
      name: 'customer',
      type: 'object',
      fields: [{ name: 'name', type: 'string', semantic: 'personName' }],
    },
  ],
  sampleRecords: [
    { id: 'seed-1', status: 'pending', customer: { name: 'Alice Smith' } },
    { id: 'seed-2', status: 'shipped', customer: { name: 'Bob Chen' } },
  ],
  recordCount: 5,
  behavior: { latencyMs: 0, errorRate: 0 },
};

describe('GraphQL runtime', () => {
  let app: FastifyInstance;
  let token: string;

  beforeAll(async () => {
    const mockRepository = new PrismaMockRepository(prisma);
    const stateStore = new RedisMockStateStore(redis);
    app = await buildTestApp({
      authService: new AuthService(new PrismaUserRepository(prisma), new Argon2PasswordHasher()),
      mocksService: new MocksService(mockRepository, stateStore),
      graphqlRuntime: new GraphqlRuntimeEngine(mockRepository, stateStore),
    });
  });

  beforeEach(async () => {
    await redis.flushdb();
    await prisma.user.deleteMany();
    const registered = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'gql@example.com', password: 'password123' },
    });
    token = registered.json<{ token: string }>().token;
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    redis.disconnect();
  });

  async function createMock(config: GraphqlMockConfig = baseConfig): Promise<MockDetail> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/mocks',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Orders GraphQL', config },
    });
    return response.json<MockDetail>();
  }

  function gql(publicId: string, query: string, variables?: Record<string, unknown>) {
    return app.inject({
      method: 'POST',
      url: `/mock/${publicId}/graphql`,
      headers: { 'content-type': 'application/json' },
      payload: { query, variables },
    });
  }

  it('serves a seeded, paginated query with nested selections (FR-3.3, FR-3.4)', async () => {
    const mock = await createMock();

    const response = await gql(
      mock.publicId,
      '{ orders(limit: 10) { id status customer { name } } }',
    );

    expect(response.statusCode).toBe(200);
    const body = response.json<{
      data: { orders: { id: string; status: string; customer: { name: string } }[] };
    }>();
    expect(body.data.orders).toHaveLength(5);
    const seeded = body.data.orders.find((order) => order.id === 'seed-1');
    expect(seeded?.customer.name).toBe('Alice Smith');
  });

  it('resolves a single record by id argument', async () => {
    const mock = await createMock();

    const response = await gql(mock.publicId, 'query One($id: ID!) { order(id: $id) { status } }', {
      id: 'seed-2',
    });

    expect(response.json<{ data: { order: { status: string } } }>().data.order.status).toBe(
      'shipped',
    );
  });

  it('supports stateful mutations (FR-3.5)', async () => {
    const mock = await createMock();

    const created = await gql(
      mock.publicId,
      'mutation { createOrder(input: { status: pending, customer: { name: "Cara Novak" } }) { id status } }',
    );
    const createdOrder = created.json<{ data: { createOrder: { id: string } } }>().data.createOrder;
    expect(createdOrder.id).toBeDefined();

    const updated = await gql(
      mock.publicId,
      `mutation { updateOrder(id: "${createdOrder.id}", input: { status: shipped }) { status customer { name } } }`,
    );
    const updatedOrder = updated.json<{
      data: { updateOrder: { status: string; customer: { name: string } } };
    }>().data.updateOrder;
    expect(updatedOrder.status).toBe('shipped');
    expect(updatedOrder.customer.name).toBe('Cara Novak');

    const deleted = await gql(mock.publicId, `mutation { deleteOrder(id: "${createdOrder.id}") }`);
    expect(deleted.json<{ data: { deleteOrder: boolean } }>().data.deleteOrder).toBe(true);

    const list = await gql(mock.publicId, '{ orders { id } }');
    expect(list.json<{ data: { orders: unknown[] } }>().data.orders).toHaveLength(5);
  });

  it('returns null (not an error) for fields a partial record omits', async () => {
    const mock = await createMock();

    // Create with only some fields — mirrors a partial mutation / hand-edited record.
    const created = await gql(
      mock.publicId,
      'mutation { createOrder(input: { status: pending }) { id } }',
    );
    const id = created.json<{ data: { createOrder: { id: string } } }>().data.createOrder.id;

    const fetched = await gql(
      mock.publicId,
      `{ order(id: "${id}") { id status customer { name } } }`,
    );

    expect(fetched.json<{ errors?: unknown[] }>().errors).toBeUndefined();
    const order = fetched.json<{ data: { order: { status: string; customer: unknown } } }>().data
      .order;
    expect(order.status).toBe('pending');
    expect(order.customer).toBeNull();
  });

  it('serves GraphiQL on GET (FR-3.2)', async () => {
    const mock = await createMock();

    const response = await app.inject({
      method: 'GET',
      url: `/mock/${mock.publicId}/graphql`,
      headers: { accept: 'text/html' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.body.toLowerCase()).toContain('graphiql');
  });

  it('404s unknown mocks and injects configured errors', async () => {
    expect((await gql('nope-nope-nope', '{ orders { id } }')).statusCode).toBe(404);

    const failing = await createMock({ ...baseConfig, behavior: { latencyMs: 0, errorRate: 1 } });
    expect((await gql(failing.publicId, '{ orders { id } }')).statusCode).toBe(500);
  });

  it('rebuilds the schema after a config update', async () => {
    const mock = await createMock();
    await gql(mock.publicId, '{ orders { id } }');

    await app.inject({
      method: 'PUT',
      url: `/api/mocks/${mock.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        config: {
          ...baseConfig,
          typeName: 'Purchase',
          resource: 'purchases',
        },
      },
    });

    const oldQuery = await gql(mock.publicId, '{ orders { id } }');
    expect(oldQuery.json<{ errors?: unknown[] }>().errors).toBeDefined();

    const newQuery = await gql(mock.publicId, '{ purchases { id } }');
    expect(
      newQuery.json<{ data: { purchases: unknown[] } }>().data.purchases.length,
    ).toBeGreaterThan(0);
  });
});
