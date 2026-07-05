import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';

import type { ListQuery, RestRuntimeEngine } from './rest-runtime';

export interface RestRuntimeRoutesOptions {
  engine: RestRuntimeEngine;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

const collectionParamsSchema = z.object({
  publicId: z.string().min(1),
  resource: z.string().min(1),
});

const recordParamsSchema = collectionParamsSchema.extend({
  recordId: z.string().min(1),
});

const knownQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
  offset: z.coerce.number().int().min(0).default(0),
  sort: z.string().optional(),
});

const RESERVED_QUERY_KEYS = new Set(['limit', 'offset', 'sort']);

const recordBodySchema = z.record(z.string(), z.unknown());

function parseListQuery(request: FastifyRequest): ListQuery {
  const raw = request.query as Record<string, string | string[] | undefined>;
  const known = knownQuerySchema.parse(raw);

  const filters: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!RESERVED_QUERY_KEYS.has(key) && typeof value === 'string') {
      filters[key] = value;
    }
  }
  return { ...known, filters };
}

/** The public data plane: no auth — the unguessable publicId is the key (FR-6.1). */
export const restRuntimeRoutes: FastifyPluginAsync<RestRuntimeRoutesOptions> = (app, options) => {
  const { engine } = options;

  app.get('/:publicId/:resource', async (request) => {
    const { publicId, resource } = collectionParamsSchema.parse(request.params);
    return engine.list(publicId, resource, parseListQuery(request));
  });

  app.post('/:publicId/:resource', async (request, reply) => {
    const { publicId, resource } = collectionParamsSchema.parse(request.params);
    const body = recordBodySchema.parse(request.body ?? {});
    const record = await engine.create(publicId, resource, body);
    reply.code(201);
    return record;
  });

  app.get('/:publicId/:resource/:recordId', async (request) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    return engine.get(publicId, resource, recordId);
  });

  app.put('/:publicId/:resource/:recordId', async (request) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    const body = recordBodySchema.parse(request.body ?? {});
    return engine.replace(publicId, resource, recordId, body);
  });

  app.patch('/:publicId/:resource/:recordId', async (request) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    const body = recordBodySchema.parse(request.body ?? {});
    return engine.merge(publicId, resource, recordId, body);
  });

  app.delete('/:publicId/:resource/:recordId', async (request, reply) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    await engine.remove(publicId, resource, recordId);
    return reply.code(204).send();
  });

  return Promise.resolve();
};
