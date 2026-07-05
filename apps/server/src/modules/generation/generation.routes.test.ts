import { generatedMockSchema } from '@mockforge/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildTestApp } from '../../test/test-app';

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

  it('rejects a non-REST protocol with 400 for now', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/generation/describe',
      headers: { authorization: `Bearer ${token}` },
      payload: { protocol: 'websocket', description: 'stock ticks' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe('UnsupportedProtocol');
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
});
