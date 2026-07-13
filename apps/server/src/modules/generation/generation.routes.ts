import {
  describeMockInputSchema,
  exampleResponseInputSchema,
  generateFromDatabaseInputSchema,
  requestResponsePairInputSchema,
} from '@mockforge/shared';
import type { FastifyPluginAsync } from 'fastify';

import type { GenerationService } from './generation.service';

export interface GenerationRoutesOptions {
  generationService: GenerationService;
}

export const generationRoutes: FastifyPluginAsync<GenerationRoutesOptions> = (app, options) => {
  const { generationService } = options;

  app.post('/generation/describe', { preHandler: [app.authenticate] }, async (request) => {
    const input = describeMockInputSchema.parse(request.body);
    return generationService.describeMock(input);
  });

  app.post('/generation/infer', { preHandler: [app.authenticate] }, async (request) => {
    const input = exampleResponseInputSchema.parse(request.body);
    return generationService.inferFromExample(input);
  });

  app.post('/generation/from-pair', { preHandler: [app.authenticate] }, async (request) => {
    const input = requestResponsePairInputSchema.parse(request.body);
    return generationService.inferFromPair(input);
  });

  app.post('/generation/from-database', { preHandler: [app.authenticate] }, async (request) => {
    const input = generateFromDatabaseInputSchema.parse(request.body);
    return generationService.generateFromDatabase(input);
  });

  return Promise.resolve();
};
