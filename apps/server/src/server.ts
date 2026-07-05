import { buildApp } from './app';
import { loadEnv } from './infra/config/env';
import { buildLoggerOptions } from './infra/logger';

const env = loadEnv();
const app = await buildApp({ logger: buildLoggerOptions(env.NODE_ENV) });

try {
  await app.listen({ port: env.PORT, host: '127.0.0.1' });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
