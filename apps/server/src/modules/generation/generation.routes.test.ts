import { FakeProvider } from '@mockforge/llm';
import { generatedMockSchema } from '@mockforge/shared';
import type { DatabaseSchema } from '@mockforge/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildTestApp } from '../../test/test-app';

import { DatabaseIntrospectionError } from './generation.errors';
import { GenerationService } from './generation.service';

const fakeSchema: DatabaseSchema = {
  tables: [
    {
      name: 'projects',
      columns: [
        { name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true },
        { name: 'name', dataType: 'varchar', nullable: false, isPrimaryKey: false },
        {
          name: 'status',
          dataType: 'project_status',
          nullable: false,
          isPrimaryKey: false,
          enumValues: ['active', 'archived'],
        },
      ],
      foreignKeys: [],
    },
  ],
};

describe('generation routes', () => {
  let app: FastifyInstance;
  let token: string;

  beforeAll(async () => {
    app = await buildTestApp();
    const registered = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'gen@example.com', password: 'password123' },
    });
    token = registered.json<{ token: string }>().token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('generates a schema-valid mock from a description', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/describe',
      headers: { authorization: `Bearer ${token}` },
      payload: { protocol: 'rest', description: 'a paginated list of orders' },
    });

    expect(response.statusCode).toBe(200);
    expect(() => generatedMockSchema.parse(response.json())).not.toThrow();
  });

  it('rejects an unauthenticated request', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/describe',
      payload: { protocol: 'rest', description: 'orders' },
    });

    expect(response.statusCode).toBe(401);
  });

  it('rejects an invalid body with 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/describe',
      headers: { authorization: `Bearer ${token}` },
      payload: { protocol: 'rest' },
    });

    expect(response.statusCode).toBe(400);
  });

  it('generates a schema-valid websocket mock from a description (FR-4.2)', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/describe',
      headers: { authorization: `Bearer ${token}` },
      payload: { protocol: 'websocket', description: 'stock ticks' },
    });

    expect(response.statusCode).toBe(200);
    const generated = generatedMockSchema.parse(response.json());
    expect(generated.config.protocol).toBe('websocket');
  });

  it('infers a schema-valid mock from an example response', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/infer',
      headers: { authorization: `Bearer ${token}` },
      payload: { exampleJson: '{"id": 1, "status": "shipped"}' },
    });

    expect(response.statusCode).toBe(200);
    expect(() => generatedMockSchema.parse(response.json())).not.toThrow();
  });

  it('infers a mock with a conditional rule from a request/response pair (FR-1.7)', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/from-pair',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        method: 'GET',
        path: '/items/42',
        responseStatus: 404,
        responseJson: '{"error": "not found"}',
      },
    });

    expect(response.statusCode).toBe(200);
    const generated = generatedMockSchema.parse(response.json());
    expect(generated.config.protocol).toBe('rest');
    if (generated.config.protocol === 'rest') {
      expect(generated.config.rules).toHaveLength(1);
      expect(generated.config.rules[0]?.response.status).toBe(404);
    }
  });

  it('rejects a pair whose response body is not valid JSON with 400', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/from-pair',
      headers: { authorization: `Bearer ${token}` },
      payload: { method: 'GET', path: '/items', responseJson: 'not json' },
    });

    expect(response.statusCode).toBe(400);
  });

  it('generates a mock from an introspected database schema (FR-1.8)', async () => {
    const dbApp = await buildTestApp({
      generationService: new GenerationService(
        new FakeProvider(),
        () => Promise.resolve(),
        () => Promise.resolve(fakeSchema),
      ),
    });
    const dbToken = (
      await dbApp.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { email: 'db@example.com', password: 'password123' },
      })
    ).json<{ token: string }>().token;

    const response = await dbApp.inject({
      method: 'POST',
      url: '/api/generation/from-database',
      headers: { authorization: `Bearer ${dbToken}` },
      payload: {
        connectionString: 'postgresql://demo:demo@localhost:5433/projectmgmt',
        requirement: 'projects with their status',
        protocol: 'rest',
      },
    });

    expect(response.statusCode).toBe(200);
    const generated = generatedMockSchema.parse(response.json());
    expect(generated.config.resource).toBe('projects');
    const status = generated.config.fields.find((field) => field.name === 'status');
    expect(status?.type).toBe('enum');
    await dbApp.close();
  });

  it('maps an introspection failure to a clean 400 (no credential leak)', async () => {
    const dbApp = await buildTestApp({
      generationService: new GenerationService(
        new FakeProvider(),
        () => Promise.resolve(),
        () => Promise.reject(new DatabaseIntrospectionError('Could not connect to the database')),
      ),
    });
    const dbToken = (
      await dbApp.inject({
        method: 'POST',
        url: '/api/auth/register',
        payload: { email: 'dbfail@example.com', password: 'password123' },
      })
    ).json<{ token: string }>().token;

    const response = await dbApp.inject({
      method: 'POST',
      url: '/api/generation/from-database',
      headers: { authorization: `Bearer ${dbToken}` },
      payload: {
        connectionString: 'postgresql://nope:nope@localhost:9999/missing',
        requirement: 'anything',
        protocol: 'rest',
      },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe('DatabaseIntrospectionFailed');
    await dbApp.close();
  });
});
