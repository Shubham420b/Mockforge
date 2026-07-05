import type { FastifyServerOptions } from 'fastify';

import type { Env } from './config/env';

/** Pretty logs in development, structured JSON in production, silent in tests. */
export function buildLoggerOptions(nodeEnv: Env['NODE_ENV']): FastifyServerOptions['logger'] {
  if (nodeEnv === 'test') {
    return false;
  }
  if (nodeEnv === 'development') {
    return {
      level: 'debug',
      transport: { target: 'pino-pretty' },
    };
  }
  return { level: 'info' };
}
