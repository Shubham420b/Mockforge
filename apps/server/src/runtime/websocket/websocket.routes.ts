import type { WebsocketMockConfig } from '@mockforge/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { z } from 'zod';

import type { WebsocketRuntimeEngine } from './websocket-runtime';

export interface WebsocketRuntimeRoutesOptions {
  engine: WebsocketRuntimeEngine;
}

const paramsSchema = z.object({ publicId: z.string().min(1) });

/**
 * Live WS endpoint (FR-4.1): ws://…/mock/:publicId/ws. Gating runs in
 * preValidation — before the protocol upgrade — so unknown/disabled mocks
 * get a clean HTTP 404 instead of a connect-then-close.
 */
export const websocketRuntimeRoutes: FastifyPluginAsync<WebsocketRuntimeRoutesOptions> = (
  app,
  options,
) => {
  const { engine } = options;
  // Hands the gated config from preValidation to the ws handler without
  // widening the FastifyRequest type for the whole app.
  const gatedConfigs = new WeakMap<FastifyRequest, WebsocketMockConfig>();

  app.get(
    '/:publicId/ws',
    {
      websocket: true,
      preValidation: async (request) => {
        const { publicId } = paramsSchema.parse(request.params);
        gatedConfigs.set(request, await engine.open(publicId));
      },
    },
    (socket, request) => {
      const config = gatedConfigs.get(request);
      const { publicId } = paramsSchema.parse(request.params);
      if (!config) {
        socket.close(1011, 'mock gating failed');
        return;
      }
      engine.stream(socket, config, publicId);
    },
  );

  return Promise.resolve();
};
