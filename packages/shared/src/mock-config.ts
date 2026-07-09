import { z } from 'zod';

export const mockProtocolSchema = z.enum(['rest', 'graphql', 'websocket']);
export type MockProtocol = z.infer<typeof mockProtocolSchema>;

export const fieldTypeSchema = z.enum([
  'string',
  'number',
  'boolean',
  'date',
  'uuid',
  'email',
  'url',
  'enum',
  'object',
  'array',
]);
export type FieldType = z.infer<typeof fieldTypeSchema>;

const MAX_FIELDS = 50;
const MAX_SAMPLE_RECORDS = 20;
const MAX_LATENCY_MS = 60_000;
const MAX_RECORD_COUNT = 1000;
const MAX_RULES = 20;
const MAX_PATH_LENGTH = 256;

export const httpMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
export type HttpMethod = z.infer<typeof httpMethodSchema>;

/**
 * One field of a mocked resource. `semantic` is a hint for realistic data
 * generation (e.g. "personName", "price", "city"); `fields` describes nested
 * objects and `item` the element shape of arrays.
 */
export const mockFieldSchema = z.object({
  // Constrained to names valid in both JSON and GraphQL SDL.
  name: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z][A-Za-z0-9_]*$/, 'field names must be alphanumeric (camelCase)'),
  type: fieldTypeSchema,
  semantic: z.string().max(64).optional(),
  enumValues: z.array(z.string()).min(1).max(50).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  get fields() {
    return z.array(mockFieldSchema).max(MAX_FIELDS).optional();
  },
  get item() {
    return mockFieldSchema.optional();
  },
});
export type MockField = z.infer<typeof mockFieldSchema>;

export const latencySchema = z.union([
  z.number().int().nonnegative().max(MAX_LATENCY_MS),
  z
    .object({
      minMs: z.number().int().nonnegative().max(MAX_LATENCY_MS),
      maxMs: z.number().int().nonnegative().max(MAX_LATENCY_MS),
    })
    .refine((range) => range.minMs <= range.maxMs, {
      message: 'minMs must not exceed maxMs',
    }),
]);
export type Latency = z.infer<typeof latencySchema>;

const MAX_RATE_LIMIT_REQUESTS = 10_000;
const MAX_RATE_LIMIT_WINDOW_SECONDS = 3600;

/** FR-5.4: requests beyond maxRequests within a window get a 429. */
export const rateLimitSchema = z.object({
  maxRequests: z.number().int().min(1).max(MAX_RATE_LIMIT_REQUESTS),
  windowSeconds: z.number().int().min(1).max(MAX_RATE_LIMIT_WINDOW_SECONDS),
});
export type RateLimit = z.infer<typeof rateLimitSchema>;

export const mockBehaviorSchema = z.object({
  latencyMs: latencySchema.default(0),
  errorRate: z.number().min(0).max(1).default(0),
  /** Absent means unlimited. */
  rateLimit: rateLimitSchema.optional(),
});
export type MockBehavior = z.infer<typeof mockBehaviorSchema>;

/** The protocol-agnostic core every mock shares (§2: one config model). */
const dataMockCoreSchema = z.object({
  resource: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z][a-z0-9-]*$/, 'resource must be kebab-case (e.g. "orders")'),
  fields: z.array(mockFieldSchema).min(1).max(MAX_FIELDS),
  sampleRecords: z.array(z.record(z.string(), z.unknown())).max(MAX_SAMPLE_RECORDS).default([]),
  /** Seed size for the served dataset; defaults to the sample count (FR-1.3 "make it 100 records"). */
  recordCount: z.number().int().min(1).max(MAX_RECORD_COUNT).optional(),
  behavior: mockBehaviorSchema.default({ latencyMs: 0, errorRate: 0 }),
});

/**
 * A conditional response rule (FR-2.4, FR-2.5): when a live request matches
 * every specified condition (AND), the runtime returns `response` verbatim
 * instead of the normal stateful CRUD behaviour. First matching rule wins;
 * no match falls through to CRUD.
 */
export const responseRuleSchema = z.object({
  match: z.object({
    method: httpMethodSchema.optional(),
    /** Sub-path after the publicId, e.g. "/orders/42". */
    path: z.string().min(1).max(MAX_PATH_LENGTH).optional(),
    /** Header names are matched case-insensitively; values exactly. */
    headers: z.record(z.string(), z.string()).optional(),
    query: z.record(z.string(), z.string()).optional(),
    /** Top-level subset match against a JSON request body (deep-equal per key). */
    bodyContains: z.record(z.string(), z.unknown()).optional(),
  }),
  response: z.object({
    status: z.number().int().min(100).max(599).default(200),
    headers: z.record(z.string(), z.string()).optional(),
    body: z.unknown().optional(),
  }),
});
export type ResponseRule = z.infer<typeof responseRuleSchema>;

export const restMockConfigSchema = dataMockCoreSchema.extend({
  protocol: z.literal('rest'),
  /** Conditional request→response rules, evaluated before stateful CRUD (FR-2.4). */
  rules: z.array(responseRuleSchema).max(MAX_RULES).default([]),
});
export type RestMockConfig = z.infer<typeof restMockConfigSchema>;

export const graphqlMockConfigSchema = dataMockCoreSchema.extend({
  protocol: z.literal('graphql'),
  /** GraphQL object type name derived from the resource (e.g. "Order" for orders). */
  typeName: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Z][A-Za-z0-9]*$/, 'typeName must be PascalCase (e.g. "Order")'),
});
export type GraphqlMockConfig = z.infer<typeof graphqlMockConfigSchema>;

const MIN_STREAM_INTERVAL_MS = 100;
const MAX_STREAM_INTERVAL_MS = 60_000;

export const websocketMockConfigSchema = dataMockCoreSchema.extend({
  protocol: z.literal('websocket'),
  /** FR-4.2: one event (shaped by `fields`) is streamed every intervalMs. */
  stream: z
    .object({
      intervalMs: z
        .number()
        .int()
        .min(MIN_STREAM_INTERVAL_MS)
        .max(MAX_STREAM_INTERVAL_MS)
        .default(1000),
    })
    .default({ intervalMs: 1000 }),
});
export type WebsocketMockConfig = z.infer<typeof websocketMockConfigSchema>;

export const mockConfigSchema = z.discriminatedUnion('protocol', [
  restMockConfigSchema,
  graphqlMockConfigSchema,
  websocketMockConfigSchema,
]);
export type MockConfig = z.infer<typeof mockConfigSchema>;

/**
 * A mock as produced by AI generation, before user refinement and persistence.
 * Every LLM provider must validate its output against this schema.
 */
export const generatedMockSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(2000).optional(),
  config: mockConfigSchema,
});
export type GeneratedMock = z.infer<typeof generatedMockSchema>;
