import { z } from 'zod';

import { httpMethodSchema, mockProtocolSchema } from './mock-config';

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
