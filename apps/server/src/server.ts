import { createLlmProvider } from '@mockforge/llm';

import { buildApp } from './app';
import { loadEnv } from './infra/config/env';
import { createPrismaClient } from './infra/db';
import { buildLoggerOptions } from './infra/logger';
import { AuthService } from './modules/auth/auth.service';
import { Argon2PasswordHasher } from './modules/auth/password-hasher';
import { PrismaUserRepository } from './modules/auth/user.repository';
import { GenerationService } from './modules/generation/generation.service';
import { PrismaMockRepository } from './modules/mocks/mock.repository';
import { MocksService } from './modules/mocks/mocks.service';

const env = loadEnv();

const prisma = createPrismaClient(env.DATABASE_URL);
const authService = new AuthService(new PrismaUserRepository(prisma), new Argon2PasswordHasher());
const mocksService = new MocksService(new PrismaMockRepository(prisma));
const generationService = new GenerationService(
  createLlmProvider({ kind: env.LLM_PROVIDER, apiKey: env.LLM_API_KEY, model: env.LLM_MODEL }),
);

const app = await buildApp({
  jwtSecret: env.JWT_SECRET,
  deps: { authService, mocksService, generationService },
  logger: buildLoggerOptions(env.NODE_ENV),
});

try {
  await app.listen({ port: env.PORT, host: '127.0.0.1' });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
