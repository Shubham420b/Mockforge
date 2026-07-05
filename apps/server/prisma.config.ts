import { defineConfig } from 'prisma/config';

// Prisma 7 no longer auto-loads .env; Node's built-in loader replaces dotenv.
try {
  process.loadEnvFile('.env');
} catch {
  // No .env (e.g. CI) — rely on the ambient environment.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
