import { z } from 'zod';

import { mockConfigSchema } from './mock-config';
import type { MockConfig, MockProtocol } from './mock-config';

export const createMockInputSchema = z.object({
  name: z.string().min(1).max(100),
  config: mockConfigSchema,
});
export type CreateMockInput = z.infer<typeof createMockInputSchema>;

export const updateMockInputSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    config: mockConfigSchema.optional(),
    isEnabled: z.boolean().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, { message: 'update must change something' });
export type UpdateMockInput = z.infer<typeof updateMockInputSchema>;

export interface MockSummary {
  id: string;
  publicId: string;
  name: string;
  protocol: MockProtocol;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MockDetail extends MockSummary {
  config: MockConfig;
}

/** Mock ids the current user has favourited, most-recently-favourited first. */
export interface FavoritesResponse {
  favorites: string[];
}
