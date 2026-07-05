import { buildApp } from './app';
import { loadEnv } from './infra/config/env';
import { createPrismaClient } from './infra/db';
import { buildLoggerOptions } from './infra/logger';
import { AuthService } from './modules/auth/auth.service';
import { Argon2PasswordHasher } from './modules/auth/password-hasher';
import { PrismaUserRepository } from './modules/auth/user.repository';

const env = loadEnv();

const prisma = createPrismaClient(env.DATABASE_URL);
const authService = new AuthService(new PrismaUserRepository(prisma), new Argon2PasswordHasher());

const app = await buildApp({
  jwtSecret: env.JWT_SECRET,
  deps: { authService },
  logger: buildLoggerOptions(env.NODE_ENV),
});

try {
  await app.listen({ port: env.PORT, host: '127.0.0.1' });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
