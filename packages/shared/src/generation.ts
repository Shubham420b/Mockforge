import { z } from 'zod';

import type { DatabaseSchema } from './database-schema';
import { httpMethodSchema, mockProtocolSchema } from './mock-config';
import type { MockProtocol } from './mock-config';

export const describeMockInputSchema = z.object({
  protocol: mockProtocolSchema,
  description: z.string().min(1),
});
export type DescribeMockInput = z.infer<typeof describeMockInputSchema>;

export const exampleResponseInputSchema = z.object({
  exampleJson: z.string().min(1),
  description: z.string().optional(),
});
export type ExampleResponseInput = z.infer<typeof exampleResponseInputSchema>;

function isParseableJson(text: string): boolean {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

const jsonTextSchema = z.string().min(1).refine(isParseableJson, 'must be valid JSON');

/** A pasted request → response pair (FR-1.7); JSON bodies arrive as raw text. */
export const requestResponsePairInputSchema = z.object({
  method: httpMethodSchema,
  path: z.string().min(1).max(256),
  requestJson: jsonTextSchema.optional(),
  responseStatus: z.number().int().min(100).max(599).default(200),
  responseJson: jsonTextSchema,
  description: z.string().optional(),
});
export type RequestResponsePairInput = z.infer<typeof requestResponsePairInputSchema>;

const postgresUrlSchema = z
  .string()
  .min(1)
  .refine(
    (value) => /^postgres(ql)?:\/\//i.test(value),
    'must be a postgres:// or postgresql:// connection string',
  );

/**
 * FR-1.8: generate a mock from a live database schema. The connection string
 * is used once to introspect the schema and is never persisted.
 */
export const generateFromDatabaseInputSchema = z.object({
  connectionString: postgresUrlSchema,
  requirement: z.string().min(1),
  protocol: mockProtocolSchema,
  /** Postgres schema to introspect; defaults to "public". */
  schemaName: z
    .string()
    .min(1)
    .max(63)
    .regex(/^[A-Za-z_][A-Za-z0-9_]*$/)
    .optional(),
});
export type GenerateFromDatabaseInput = z.infer<typeof generateFromDatabaseInputSchema>;

/** What the LLM provider receives once the DB has been introspected server-side. */
export interface SchemaGenerationInput {
  schema: DatabaseSchema;
  requirement: string;
  protocol: MockProtocol;
}
