import { FakeProvider } from '@mockforge/llm';

import { buildApp } from '../app';
import type { AppDependencies } from '../app';
import { AuthService } from '../modules/auth/auth.service';
import { Argon2PasswordHasher } from '../modules/auth/password-hasher';
import { GenerationService } from '../modules/generation/generation.service';
import { MocksService } from '../modules/mocks/mocks.service';

import { InMemoryMockRepository } from './in-memory-mock-repository';
import { InMemoryUserRepository } from './in-memory-user-repository';

export const TEST_JWT_SECRET = 'test-only-secret-that-is-at-least-32-chars';

/** App wired with in-memory fakes; pass deps to test against real implementations. */
export function buildTestApp(deps?: Partial<AppDependencies>) {
  const authService =
    deps?.authService ?? new AuthService(new InMemoryUserRepository(), new Argon2PasswordHasher());
  const mocksService = deps?.mocksService ?? new MocksService(new InMemoryMockRepository());
  const generationService = deps?.generationService ?? new GenerationService(new FakeProvider());

  return buildApp({
    jwtSecret: TEST_JWT_SECRET,
    deps: { authService, mocksService, generationService },
  });
}
