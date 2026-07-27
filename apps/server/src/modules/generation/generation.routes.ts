import {
  describeMockInputSchema,
  exampleResponseInputSchema,
  generateFromDatabaseInputSchema,
} from '@mockforge/shared';
import type { GeneratedMock } from '@mockforge/shared';
import type { FastifyBaseLogger, FastifyPluginAsync } from 'fastify';

import type { GenerationService } from './generation.service';

export interface GenerationRoutesOptions {
  generationService: GenerationService;
}

/** Log the outcome of a generation request with its shape and total duration. */
function logCompleted(
  logger: FastifyBaseLogger,
  operation: string,
  startedAt: number,
  result: GeneratedMock,
): void {
  logger.info(
    {
      operation,
      durationMs: Date.now() - startedAt,
      resource: result.config.resource,
      protocol: result.config.protocol,
      fieldCount: result.config.fields.length,
      sampleCount: result.config.sampleRecords.length,
      recordCount: result.config.recordCount,
    },
    'AI generation request completed',
  );
}

export const generationRoutes: FastifyPluginAsync<GenerationRoutesOptions> = (app, options) => {
  const { generationService } = options;

  app.post('/generation/describe', { preHandler: [app.authenticate] }, async (request) => {
    const startedAt = Date.now();
    const input = describeMockInputSchema.parse(request.body);
    const result = await generationService.describeMock(input, request.log);
    logCompleted(request.log, 'describe', startedAt, result);
    return result;
  });

  app.post('/generation/infer', { preHandler: [app.authenticate] }, async (request) => {
    const startedAt = Date.now();
    const input = exampleResponseInputSchema.parse(request.body);
    const result = await generationService.inferFromExample(input, request.log);
    logCompleted(request.log, 'infer', startedAt, result);
    return result;
  });

  app.post('/generation/from-database', { preHandler: [app.authenticate] }, async (request) => {
    const startedAt = Date.now();
    const input = generateFromDatabaseInputSchema.parse(request.body);
    const result = await generationService.generateFromDatabase(input, request.log);
    logCompleted(request.log, 'from-database', startedAt, result);
    return result;
  });

  return Promise.resolve();
};
