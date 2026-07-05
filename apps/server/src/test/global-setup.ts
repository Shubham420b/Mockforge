import { execFileSync } from 'node:child_process';

import { Client } from 'pg';

import { ADMIN_DATABASE_URL, TEST_DATABASE_NAME, TEST_DATABASE_URL } from './test-database';

/**
 * Vitest global setup: ensures the test database exists and is migrated.
 * Requires the docker-compose Postgres to be running.
 */
export default async function setup(): Promise<void> {
  const admin = new Client({ connectionString: ADMIN_DATABASE_URL });
  try {
    await admin.connect();
  } catch (error) {
    throw new Error('Cannot reach Postgres at localhost:5432 — is docker compose up?', {
      cause: error,
    });
  }
  try {
    const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      TEST_DATABASE_NAME,
    ]);
    if (existing.rowCount === 0) {
      await admin.query(`CREATE DATABASE ${TEST_DATABASE_NAME}`);
    }
  } finally {
    await admin.end();
  }

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'inherit',
  });
}
