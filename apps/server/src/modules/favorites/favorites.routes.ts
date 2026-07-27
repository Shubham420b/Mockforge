import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import type { FavoritesService } from './favorites.service';

export interface FavoritesRoutesOptions {
  favoritesService: FavoritesService;
}

const mockIdParamsSchema = z.object({ mockId: z.string().min(1) });

export const favoritesRoutes: FastifyPluginAsync<FavoritesRoutesOptions> = (app, options) => {
  const { favoritesService } = options;

  app.addHook('preHandler', app.authenticate);

  app.get('/favorites', async (request) => {
    const favorites = await favoritesService.list(request.user.sub);
    return { favorites };
  });

  // PUT/DELETE give idempotent set semantics: repeating either is safe and the
  // client never has to know the current state to reach the desired one.
  app.put('/favorites/:mockId', async (request, reply) => {
    const { mockId } = mockIdParamsSchema.parse(request.params);
    await favoritesService.add(request.user.sub, mockId);
    return reply.code(204).send();
  });

  app.delete('/favorites/:mockId', async (request, reply) => {
    const { mockId } = mockIdParamsSchema.parse(request.params);
    await favoritesService.remove(request.user.sub, mockId);
    return reply.code(204).send();
  });

  return Promise.resolve();
};
