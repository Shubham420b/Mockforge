import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createPrismaClient } from '../../infra/db';
import { buildTestApp } from '../../test/test-app';
import { TEST_DATABASE_URL } from '../../test/test-database';

import { AuthService } from './auth.service';
import { Argon2PasswordHasher } from './password-hasher';
import { PrismaUserRepository } from './user.repository';

// Integration: real Fastify app + real Prisma repository + the migrated test DB.
const prisma = createPrismaClient(TEST_DATABASE_URL);

describe('auth routes', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    const authService = new AuthService(
      new PrismaUserRepository(prisma),
      new Argon2PasswordHasher(),
    );
    app = await buildTestApp({ authService });
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  const register = (body: unknown) =>
    app.inject({ method: 'POST', url: '/api/auth/register', payload: body as object });

  it('registers a new user and returns a token', async () => {
    const response = await register({ email: 'new@example.com', password: 'password123' });

    expect(response.statusCode).toBe(201);
    const body = response.json<{ token: string; user: { id: string; email: string } }>();
    expect(body.token.length).toBeGreaterThan(0);
    expect(body.user.email).toBe('new@example.com');
  });

  it('rejects registration with an invalid body', async () => {
    const response = await register({ email: 'not-an-email', password: 'short' });

    expect(response.statusCode).toBe(400);
    expect(response.json<{ error: string }>().error).toBe('ValidationError');
  });

  it('returns 409 for a duplicate email', async () => {
    await register({ email: 'dup@example.com', password: 'password123' });
    const response = await register({ email: 'dup@example.com', password: 'password123' });

    expect(response.statusCode).toBe(409);
  });

  it('logs in with valid credentials and rejects bad ones', async () => {
    await register({ email: 'login@example.com', password: 'password123' });

    const ok = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'login@example.com', password: 'password123' },
    });
    expect(ok.statusCode).toBe(200);

    const bad = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'login@example.com', password: 'wrong-password' },
    });
    expect(bad.statusCode).toBe(401);
  });

  it('serves /api/me for a valid token and rejects a missing one', async () => {
    const registered = await register({ email: 'me@example.com', password: 'password123' });
    const { token } = registered.json<{ token: string }>();

    const me = await app.inject({
      method: 'GET',
      url: '/api/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json<{ user: { email: string } }>().user.email).toBe('me@example.com');

    const anonymous = await app.inject({ method: 'GET', url: '/api/me' });
    expect(anonymous.statusCode).toBe(401);
  });
});
