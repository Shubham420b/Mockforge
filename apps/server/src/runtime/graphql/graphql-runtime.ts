import { randomUUID } from 'node:crypto';

import type { GraphqlMockConfig } from '@mockforge/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createSchema, createYoga } from 'graphql-yoga';

import { gateMockRequest } from '../mock-gate';
import type { MockConfigReader } from '../mock-gate';
import { MockEndpointNotFoundError } from '../runtime.errors';
import type { MockStateRecord, MockStateStore } from '../state/mock-state-store';

import { buildSdl, graphqlFieldNames } from './sdl-builder';

export interface GraphqlServerContext {
  req: FastifyRequest;
  reply: FastifyReply;
}

type Yoga = ReturnType<typeof createYoga<GraphqlServerContext>>;

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

interface EngineOptions {
  /** Injectable for deterministic error-injection and latency tests. */
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Drop explicit nulls/undefined so partial mutation inputs merge cleanly. */
function definedEntries(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== null && value !== undefined),
  );
}

export class GraphqlRuntimeEngine {
  private readonly random: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly yogaCache = new Map<string, { version: number; yoga: Yoga }>();

  constructor(
    private readonly reader: MockConfigReader,
    private readonly store: MockStateStore,
    options: EngineOptions = {},
  ) {
    this.random = options.random ?? Math.random;
    this.sleep = options.sleep ?? defaultSleep;
  }

  /** Gate the request (behaviour + seeding run per call), then return the cached Yoga. */
  async resolveYoga(publicId: string): Promise<Yoga> {
    const { config, updatedAt } = await gateMockRequest(
      this.reader,
      this.store,
      publicId,
      'graphql',
      {
        random: this.random,
        sleep: this.sleep,
      },
    );
    if (config.protocol !== 'graphql') {
      throw new MockEndpointNotFoundError();
    }

    const version = updatedAt.getTime();
    const cached = this.yogaCache.get(publicId);
    if (cached && cached.version === version) {
      return cached.yoga;
    }

    const yoga = createYoga<GraphqlServerContext>({
      schema: createSchema<GraphqlServerContext>({
        typeDefs: buildSdl(config),
        resolvers: this.buildResolvers(config, publicId),
      }),
      graphqlEndpoint: `/mock/${publicId}/graphql`,
      landingPage: false,
      logging: false,
    });
    this.yogaCache.set(publicId, { version, yoga });
    return yoga;
  }

  private buildResolvers(config: GraphqlMockConfig, publicId: string) {
    const names = graphqlFieldNames(config);
    const store = this.store;

    return {
      Query: {
        [names.list]: async (
          _parent: unknown,
          args: { limit?: number | null; offset?: number | null },
        ): Promise<MockStateRecord[]> => {
          const limit = Math.min(args.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
          const offset = Math.max(args.offset ?? 0, 0);
          const records = await store.list(publicId);
          records.sort((a, b) => String(a.id).localeCompare(String(b.id)));
          return records.slice(offset, offset + limit);
        },
        [names.single]: (_parent: unknown, args: { id: string }): Promise<MockStateRecord | null> =>
          store.get(publicId, args.id),
      },
      Mutation: {
        [names.create]: async (
          _parent: unknown,
          args: { input: Record<string, unknown> },
        ): Promise<MockStateRecord> => {
          const record = { ...definedEntries(args.input), id: randomUUID() };
          await store.put(publicId, record.id, record);
          return record;
        },
        [names.update]: async (
          _parent: unknown,
          args: { id: string; input: Record<string, unknown> },
        ): Promise<MockStateRecord | null> => {
          const existing = await store.get(publicId, args.id);
          if (!existing) {
            return null;
          }
          const record = { ...existing, ...definedEntries(args.input), id: args.id };
          await store.put(publicId, args.id, record);
          return record;
        },
        [names.remove]: (_parent: unknown, args: { id: string }): Promise<boolean> =>
          store.delete(publicId, args.id),
      },
    };
  }
}
