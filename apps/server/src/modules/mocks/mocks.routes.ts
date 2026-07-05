import { createMockInputSchema, updateMockInputSchema } from '@mockforge/shared';
import type { MockDetail, MockSummary } from '@mockforge/shared';
import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

import type { MockRecord } from './mock.repository';
import type { MocksService } from './mocks.service';

export interface MocksRoutesOptions {
  mocksService: MocksService;
}

const idParamsSchema = z.object({ id: z.string().min(1) });

function toSummary(record: MockRecord): MockSummary {
  return {
    id: record.id,
    publicId: record.publicId,
    name: record.name,
    protocol: record.protocol,
    isEnabled: record.isEnabled,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toDetail(record: MockRecord): MockDetail {
  return { ...toSummary(record), config: record.config };
}

export const mocksRoutes: FastifyPluginAsync<MocksRoutesOptions> = (app, options) => {
  const { mocksService } = options;

  app.addHook('preHandler', app.authenticate);

  app.get('/mocks', async (request) => {
    const mocks = await mocksService.list(request.user.sub);
    return { mocks: mocks.map(toSummary) };
  });

  app.post('/mocks', async (request, reply) => {
    const input = createMockInputSchema.parse(request.body);
    const mock = await mocksService.create(request.user.sub, input);
    reply.code(201);
    return toDetail(mock);
  });

  app.get('/mocks/:id', async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    return toDetail(await mocksService.get(request.user.sub, id));
  });

  app.put('/mocks/:id', async (request) => {
    const { id } = idParamsSchema.parse(request.params);
    const input = updateMockInputSchema.parse(request.body);
    return toDetail(await mocksService.update(request.user.sub, id, input));
  });

  app.delete('/mocks/:id', async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await mocksService.remove(request.user.sub, id);
    return reply.code(204).send();
  });

  app.post('/mocks/:id/reset-state', async (request, reply) => {
    const { id } = idParamsSchema.parse(request.params);
    await mocksService.resetState(request.user.sub, id);
    return reply.code(204).send();
  });

  return Promise.resolve();
};
