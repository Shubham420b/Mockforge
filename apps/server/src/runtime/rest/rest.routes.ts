import type { ResponseRule, RestMockConfig } from '@mockforge/shared';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';

import { MockEndpointNotFoundError } from '../runtime.errors';

import type { ListQuery, RestRuntimeEngine } from './rest-runtime';
import { findMatchingRule } from './rule-matcher';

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

const wildcardParamsSchema = z.object({
  publicId: z.string().min(1),
  '*': z.string(),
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

function sendRuleResponse(reply: FastifyReply, rule: ResponseRule): FastifyReply {
  void reply.code(rule.response.status);
  if (rule.response.headers) {
    void reply.headers(rule.response.headers);
  }
  return rule.response.body === undefined ? reply.send() : reply.send(rule.response.body);
}

/** The public data plane: no auth — the unguessable publicId is the key (FR-6.1). */
export const restRuntimeRoutes: FastifyPluginAsync<RestRuntimeRoutesOptions> = (app, options) => {
  const { engine } = options;

  /**
   * Gate the mock once (latency/error/seeding), then evaluate conditional
   * rules (FR-2.4) against the raw request. A matched rule answers the request
   * and returns null; otherwise the config falls through to stateful CRUD.
   */
  async function openUnlessRuled(
    request: FastifyRequest,
    reply: FastifyReply,
    publicId: string,
    subPath: string,
  ): Promise<RestMockConfig | null> {
    const config = await engine.open(publicId);
    const rule = findMatchingRule(config.rules, {
      method: request.method,
      path: subPath,
      headers: request.headers,
      query: request.query as Record<string, string | string[] | undefined>,
      body: request.body,
    });
    if (rule) {
      sendRuleResponse(reply, rule);
      return null;
    }
    return config;
  }

  app.get('/:publicId/:resource', async (request, reply) => {
    const { publicId, resource } = collectionParamsSchema.parse(request.params);
    const config = await openUnlessRuled(request, reply, publicId, `/${resource}`);
    if (!config) return reply;
    engine.assertResource(config, resource);
    return engine.list(publicId, parseListQuery(request));
  });

  app.post('/:publicId/:resource', async (request, reply) => {
    const { publicId, resource } = collectionParamsSchema.parse(request.params);
    const config = await openUnlessRuled(request, reply, publicId, `/${resource}`);
    if (!config) return reply;
    engine.assertResource(config, resource);
    const body = recordBodySchema.parse(request.body ?? {});
    const record = await engine.create(publicId, body);
    reply.code(201);
    return record;
  });

  app.get('/:publicId/:resource/:recordId', async (request, reply) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    const config = await openUnlessRuled(request, reply, publicId, `/${resource}/${recordId}`);
    if (!config) return reply;
    engine.assertResource(config, resource);
    return engine.get(publicId, recordId);
  });

  app.put('/:publicId/:resource/:recordId', async (request, reply) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    const config = await openUnlessRuled(request, reply, publicId, `/${resource}/${recordId}`);
    if (!config) return reply;
    engine.assertResource(config, resource);
    const body = recordBodySchema.parse(request.body ?? {});
    return engine.replace(publicId, recordId, body);
  });

  app.patch('/:publicId/:resource/:recordId', async (request, reply) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    const config = await openUnlessRuled(request, reply, publicId, `/${resource}/${recordId}`);
    if (!config) return reply;
    engine.assertResource(config, resource);
    const body = recordBodySchema.parse(request.body ?? {});
    return engine.merge(publicId, recordId, body);
  });

  app.delete('/:publicId/:resource/:recordId', async (request, reply) => {
    const { publicId, resource, recordId } = recordParamsSchema.parse(request.params);
    const config = await openUnlessRuled(request, reply, publicId, `/${resource}/${recordId}`);
    if (!config) return reply;
    engine.assertResource(config, resource);
    await engine.remove(publicId, recordId);
    return reply.code(204).send();
  });

  // Paths outside the resource routes (e.g. "/orders/42/refund", "/auth/login")
  // exist only through conditional rules; anything unmatched is a 404.
  app.all('/:publicId/*', async (request, reply) => {
    const params = wildcardParamsSchema.parse(request.params);
    const config = await openUnlessRuled(request, reply, params.publicId, `/${params['*']}`);
    if (!config) return reply;
    throw new MockEndpointNotFoundError();
  });

  return Promise.resolve();
};
