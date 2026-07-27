import { createLlmProvider } from '@mockforge/llm';

import { buildApp } from './app';
import { loadEnv } from './infra/config/env';
import { createPrismaClient } from './infra/db';
import { buildLoggerOptions } from './infra/logger';
import { createRedisClient } from './infra/redis';
import { AuthService } from './modules/auth/auth.service';
import { Argon2PasswordHasher } from './modules/auth/password-hasher';
import { PrismaUserRepository } from './modules/auth/user.repository';
import { PrismaFavoriteRepository } from './modules/favorites/favorite.repository';
import { FavoritesService } from './modules/favorites/favorites.service';
import { GenerationService } from './modules/generation/generation.service';
import { PrismaMockRepository } from './modules/mocks/mock.repository';
import { MocksService } from './modules/mocks/mocks.service';
import { GraphqlRuntimeEngine } from './runtime/graphql/graphql-runtime';
import { RestRuntimeEngine } from './runtime/rest/rest-runtime';
import { RedisMockStateStore } from './runtime/state/mock-state-store';
import { WebsocketRuntimeEngine } from './runtime/websocket/websocket-runtime';

const env = loadEnv();

const prisma = createPrismaClient(env.DATABASE_URL);
const redis = createRedisClient(env.REDIS_URL);

const mockRepository = new PrismaMockRepository(prisma);
const stateStore = new RedisMockStateStore(redis);

const authService = new AuthService(new PrismaUserRepository(prisma), new Argon2PasswordHasher());
const mocksService = new MocksService(mockRepository, stateStore);
const favoritesService = new FavoritesService(new PrismaFavoriteRepository(prisma), mockRepository);
const generationService = new GenerationService(
  createLlmProvider({ kind: env.LLM_PROVIDER, apiKey: env.LLM_API_KEY, model: env.LLM_MODEL }),
);
const restRuntime = new RestRuntimeEngine(mockRepository, stateStore);
const graphqlRuntime = new GraphqlRuntimeEngine(mockRepository, stateStore);
const websocketRuntime = new WebsocketRuntimeEngine(mockRepository, stateStore);

const app = await buildApp({
  jwtSecret: env.JWT_SECRET,
  deps: {
    authService,
    mocksService,
    favoritesService,
    generationService,
    restRuntime,
    graphqlRuntime,
    websocketRuntime,
  },
  logger: buildLoggerOptions(env.NODE_ENV),
});

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  app.log.info(`${signal} received — shutting down`);
  await app.close();
  await prisma.$disconnect();
  redis.disconnect();
  process.exit(0);
}

process.on('SIGINT', (signal) => void shutdown(signal));
process.on('SIGTERM', (signal) => void shutdown(signal));

try {
  // 0.0.0.0 so cloud platforms (Render, etc.) can route external traffic to the
  // container; localhost-only binding makes the service unreachable there.
  await app.listen({ port: env.PORT, host: env.HOST });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
