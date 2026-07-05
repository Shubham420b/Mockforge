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

export const mockBehaviorSchema = z.object({
  latencyMs: latencySchema.default(0),
  errorRate: z.number().min(0).max(1).default(0),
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

export const restMockConfigSchema = dataMockCoreSchema.extend({
  protocol: z.literal('rest'),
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

/** The WebSocket variant joins this union in its own slice. */
export const mockConfigSchema = z.discriminatedUnion('protocol', [
  restMockConfigSchema,
  graphqlMockConfigSchema,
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
