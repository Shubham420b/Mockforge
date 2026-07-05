import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import type { GraphqlRuntimeEngine } from './graphql-runtime';

export interface GraphqlRuntimeRoutesOptions {
  engine: GraphqlRuntimeEngine;
}

const paramsSchema = z.object({ publicId: z.string().min(1) });

/**
 * Live GraphQL endpoint per mock (FR-3.2): POST serves queries/mutations,
 * GET serves the built-in GraphiQL explorer. Public — the publicId is the key.
 */
export const graphqlRuntimeRoutes: FastifyPluginAsync<GraphqlRuntimeRoutesOptions> = (
  app,
  options,
) => {
  app.route({
    method: ['GET', 'POST', 'OPTIONS'],
    url: '/:publicId/graphql',
    handler: async (request, reply) => {
      const { publicId } = paramsSchema.parse(request.params);
      const yoga = await options.engine.resolveYoga(publicId);

      const response = await yoga.handleNodeRequestAndResponse(request, reply, {
        req: request,
        reply,
      });
      response.headers.forEach((value, key) => {
        reply.header(key, value);
      });
      reply.status(response.status);
      return reply.send(response.body);
    },
  });

  return Promise.resolve();
};
