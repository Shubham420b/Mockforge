import { FakeProvider } from '@mockforge/llm';

import { buildApp } from '../app';
import type { AppDependencies } from '../app';
import { AuthService } from '../modules/auth/auth.service';
import { Argon2PasswordHasher } from '../modules/auth/password-hasher';
import { FavoritesService } from '../modules/favorites/favorites.service';
import { GenerationService } from '../modules/generation/generation.service';
import { MocksService } from '../modules/mocks/mocks.service';
import { GraphqlRuntimeEngine } from '../runtime/graphql/graphql-runtime';
import { RestRuntimeEngine } from '../runtime/rest/rest-runtime';
import { WebsocketRuntimeEngine } from '../runtime/websocket/websocket-runtime';

import { InMemoryFavoriteRepository } from './in-memory-favorite-repository';
import { InMemoryMockRepository } from './in-memory-mock-repository';
import { InMemoryMockStateStore } from './in-memory-mock-state-store';
import { InMemoryUserRepository } from './in-memory-user-repository';

export const TEST_JWT_SECRET = 'test-only-secret-that-is-at-least-32-chars';

/** App wired with in-memory fakes; pass deps to test against real implementations. */
export function buildTestApp(deps?: Partial<AppDependencies>) {
  const mockRepository = new InMemoryMockRepository();
  const stateStore = new InMemoryMockStateStore();

  const authService =
    deps?.authService ?? new AuthService(new InMemoryUserRepository(), new Argon2PasswordHasher());
  const mocksService = deps?.mocksService ?? new MocksService(mockRepository, stateStore);
  const favoritesService =
    deps?.favoritesService ??
    new FavoritesService(new InMemoryFavoriteRepository(), mockRepository);
  const generationService = deps?.generationService ?? new GenerationService(new FakeProvider());
  const restRuntime = deps?.restRuntime ?? new RestRuntimeEngine(mockRepository, stateStore);
  const graphqlRuntime =
    deps?.graphqlRuntime ?? new GraphqlRuntimeEngine(mockRepository, stateStore);
  const websocketRuntime =
    deps?.websocketRuntime ?? new WebsocketRuntimeEngine(mockRepository, stateStore);

  return buildApp({
    jwtSecret: TEST_JWT_SECRET,
    deps: {
      authService,
      mocksService,
      favoritesService,
      generationService,
      restRuntime,
      graphqlRuntime,
      websocketRuntime,
    },
  });
}
