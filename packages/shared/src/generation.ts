import { z } from 'zod';

import { mockProtocolSchema } from './mock-config';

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
