import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    // Bind address. Defaults to all interfaces so cloud platforms can reach it;
    // override to 127.0.0.1 locally if you prefer.
    HOST: z.string().default('0.0.0.0'),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    LLM_PROVIDER: z.enum(['fake', 'gemini', 'groq']).default('fake'),
    LLM_API_KEY: z.string().optional(),
    LLM_MODEL: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.LLM_PROVIDER !== 'fake' && !env.LLM_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['LLM_API_KEY'],
        message: `required when LLM_PROVIDER is "${env.LLM_PROVIDER}"`,
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Fails fast: the process must never boot with missing or invalid configuration. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration — ${issues}`);
  }
  return parsed.data;
}
