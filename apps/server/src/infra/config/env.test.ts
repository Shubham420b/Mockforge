import { describe, expect, it } from 'vitest';

import { loadEnv } from './env';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'a-test-only-secret-of-at-least-32-chars',
};

describe('loadEnv', () => {
  it('parses a valid environment and applies defaults', () => {
    const env = loadEnv(validEnv);

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3001);
    expect(env.LLM_PROVIDER).toBe('fake');
  });

  it('rejects a missing DATABASE_URL with a clear error', () => {
    expect(() => loadEnv({ REDIS_URL: validEnv.REDIS_URL })).toThrow(/DATABASE_URL/);
  });

  it('rejects an invalid PORT', () => {
    expect(() => loadEnv({ ...validEnv, PORT: 'not-a-number' })).toThrow(/PORT/);
  });

  it('rejects a too-short JWT_SECRET', () => {
    expect(() => loadEnv({ ...validEnv, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('requires LLM_API_KEY when the provider is not fake', () => {
    expect(() => loadEnv({ ...validEnv, LLM_PROVIDER: 'gemini' })).toThrow(/LLM_API_KEY/);
    expect(() =>
      loadEnv({ ...validEnv, LLM_PROVIDER: 'gemini', LLM_API_KEY: 'some-key' }),
    ).not.toThrow();
  });
});
