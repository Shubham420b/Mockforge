import { beforeEach, describe, expect, it } from 'vitest';

import { InMemoryUserRepository } from '../../test/in-memory-user-repository';

import { EmailAlreadyRegisteredError, InvalidCredentialsError } from './auth.errors';
import { AuthService } from './auth.service';
import { Argon2PasswordHasher } from './password-hasher';

describe('AuthService', () => {
  let service: AuthService;

  beforeEach(() => {
    service = new AuthService(new InMemoryUserRepository(), new Argon2PasswordHasher());
  });

  it('registers a user and never stores the plain password', async () => {
    const user = await service.register({ email: 'a@example.com', password: 'password123' });

    expect(user.email).toBe('a@example.com');
    expect(JSON.stringify(user)).not.toContain('password123');
  });

  it('normalises email casing on register and login', async () => {
    await service.register({ email: 'Mixed@Example.COM', password: 'password123' });

    const user = await service.login({ email: 'mixed@example.com', password: 'password123' });
    expect(user.email).toBe('mixed@example.com');
  });

  it('rejects a duplicate email', async () => {
    await service.register({ email: 'a@example.com', password: 'password123' });

    await expect(
      service.register({ email: 'a@example.com', password: 'other-password' }),
    ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
  });

  it('rejects login for an unknown email', async () => {
    await expect(
      service.login({ email: 'nobody@example.com', password: 'whatever1' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('rejects login with a wrong password', async () => {
    await service.register({ email: 'a@example.com', password: 'password123' });

    await expect(
      service.login({ email: 'a@example.com', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });
});
