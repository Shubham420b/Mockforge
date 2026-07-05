import { z } from 'zod';

export const mockProtocolSchema = z.enum(['rest', 'graphql', 'websocket']);
export type MockProtocol = z.infer<typeof mockProtocolSchema>;

/**
 * A mock as produced by AI generation, before user refinement and persistence.
 * Deliberately minimal: fields are added with the feature that consumes them,
 * and every LLM provider must validate its output against this schema.
 */
export const generatedMockSchema = z.object({
  name: z.string().min(1),
  protocol: mockProtocolSchema,
  description: z.string().optional(),
});
export type GeneratedMock = z.infer<typeof generatedMockSchema>;
