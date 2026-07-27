import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import { GenerationValidationError, LlmRequestError } from '@mockforge/llm';
import Fastify from 'fastify';
import type { FastifyInstance, FastifyServerOptions } from 'fastify';
import { ZodError } from 'zod';

import { EmailAlreadyRegisteredError, InvalidCredentialsError } from './modules/auth/auth.errors';
import { authRoutes } from './modules/auth/auth.routes';
import type { AuthService } from './modules/auth/auth.service';
import { jwtPlugin } from './modules/auth/jwt.plugin';
import { favoritesRoutes } from './modules/favorites/favorites.routes';
import type { FavoritesService } from './modules/favorites/favorites.service';
import { DatabaseIntrospectionError } from './modules/generation/generation.errors';
import { generationRoutes } from './modules/generation/generation.routes';
import type { GenerationService } from './modules/generation/generation.service';
import { MockNotFoundError } from './modules/mocks/mocks.errors';
import { mocksRoutes } from './modules/mocks/mocks.routes';
import type { MocksService } from './modules/mocks/mocks.service';
import type { GraphqlRuntimeEngine } from './runtime/graphql/graphql-runtime';
import { graphqlRuntimeRoutes } from './runtime/graphql/graphql.routes';
import type { RestRuntimeEngine } from './runtime/rest/rest-runtime';
import { restRuntimeRoutes } from './runtime/rest/rest.routes';
import {
  InjectedFaultError,
  MockEndpointNotFoundError,
  RateLimitExceededError,
  RecordConflictError,
  RecordNotFoundError,
} from './runtime/runtime.errors';
import type { WebsocketRuntimeEngine } from './runtime/websocket/websocket-runtime';
import { websocketRuntimeRoutes } from './runtime/websocket/websocket.routes';

export interface AppDependencies {
  authService: AuthService;
  mocksService: MocksService;
  favoritesService: FavoritesService;
  generationService: GenerationService;
  restRuntime: RestRuntimeEngine;
  graphqlRuntime: GraphqlRuntimeEngine;
  websocketRuntime: WebsocketRuntimeEngine;
}

export interface BuildAppOptions {
  jwtSecret: string;
  deps: AppDependencies;
  logger?: FastifyServerOptions['logger'];
}

const API_PREFIX = '/api';
const RUNTIME_PREFIX = '/mock';

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: options.logger ?? false });

  // The dashboard is served from a different origin (e.g. Vercel) than this API,
  // so allow cross-origin requests for every method/header the app uses — the
  // default set omits PUT/PATCH/DELETE, which silently breaks update/delete.
  await app.register(cors, {
    origin: true,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  await app.register(websocket);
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
    if (error instanceof MockNotFoundError || error instanceof MockEndpointNotFoundError) {
      return reply.code(404).send({ error: 'MockNotFound', message: error.message });
    }
    if (error instanceof RecordNotFoundError) {
      return reply.code(404).send({ error: 'RecordNotFound', message: error.message });
    }
    if (error instanceof RecordConflictError) {
      return reply.code(409).send({ error: 'RecordConflict', message: error.message });
    }
    if (error instanceof InjectedFaultError) {
      return reply.code(500).send({ error: 'InjectedError', message: error.message });
    }
    if (error instanceof RateLimitExceededError) {
      void reply.header('retry-after', String(error.retryAfterSeconds));
      return reply.code(429).send({ error: 'RateLimitExceeded', message: error.message });
    }
    if (error instanceof DatabaseIntrospectionError) {
      // The message is safe to surface (no credentials); the cause is logged only.
      request.log.warn(error, 'Database introspection failed');
      return reply.code(400).send({ error: 'DatabaseIntrospectionFailed', message: error.message });
    }
    if (error instanceof GenerationValidationError || error instanceof LlmRequestError) {
      request.log.error(error, 'AI generation failed');
      return reply.code(502).send({
        error: 'GenerationFailed',
        message: 'AI generation failed — please try again',
      });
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
  await app.register(mocksRoutes, { prefix: API_PREFIX, mocksService: options.deps.mocksService });
  await app.register(favoritesRoutes, {
    prefix: API_PREFIX,
    favoritesService: options.deps.favoritesService,
  });
  await app.register(generationRoutes, {
    prefix: API_PREFIX,
    generationService: options.deps.generationService,
  });
  // Registered before the generic /:publicId/:resource REST routes: Fastify
  // prefers the static "graphql"/"ws" segments, reserving them as path names.
  await app.register(graphqlRuntimeRoutes, {
    prefix: RUNTIME_PREFIX,
    engine: options.deps.graphqlRuntime,
  });
  await app.register(websocketRuntimeRoutes, {
    prefix: RUNTIME_PREFIX,
    engine: options.deps.websocketRuntime,
  });
  await app.register(restRuntimeRoutes, {
    prefix: RUNTIME_PREFIX,
    engine: options.deps.restRuntime,
  });

  return app;
}
