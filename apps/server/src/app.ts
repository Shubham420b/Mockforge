import cors from '@fastify/cors';
import Fastify from 'fastify';
import type { FastifyInstance, FastifyServerOptions } from 'fastify';
import { ZodError } from 'zod';

import { EmailAlreadyRegisteredError, InvalidCredentialsError } from './modules/auth/auth.errors';
import { authRoutes } from './modules/auth/auth.routes';
import type { AuthService } from './modules/auth/auth.service';
import { jwtPlugin } from './modules/auth/jwt.plugin';

export interface AppDependencies {
  authService: AuthService;
}

export interface BuildAppOptions {
  jwtSecret: string;
  deps: AppDependencies;
  logger?: FastifyServerOptions['logger'];
}

const API_PREFIX = '/api';

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false });

  await app.register(cors, { origin: true });
  await app.register(jwtPlugin, { secret: options.jwtSecret });

  // Single place where errors become HTTP responses (§9): domain errors map to
  // their status, validation to 400, everything else is logged and hidden.
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: 'ValidationError',
        issues: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }
    if (error instanceof EmailAlreadyRegisteredError) {
      return reply.code(409).send({ error: 'EmailAlreadyRegistered', message: error.message });
    }
    if (error instanceof InvalidCredentialsError) {
      return reply.code(401).send({ error: 'InvalidCredentials', message: error.message });
    }
    if (
      error instanceof Error &&
      'statusCode' in error &&
      typeof error.statusCode === 'number' &&
      error.statusCode < 500
    ) {
      return reply.code(error.statusCode).send({ error: error.name, message: error.message });
    }
    request.log.error(error);
    return reply.code(500).send({ error: 'InternalServerError', message: 'Something went wrong' });
  });

  app.get('/health', () => ({ status: 'ok' }));

  await app.register(authRoutes, { prefix: API_PREFIX, authService: options.deps.authService });

  return app;
}
