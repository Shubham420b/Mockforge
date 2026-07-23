import { z } from 'zod';

/** Normalised, format-checked email — shared by register and login. */
const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(254, 'Email must be at most 254 characters')
  .toLowerCase()
  .pipe(z.email('Please enter a valid email address'));

/**
 * Registration password policy: a sensible length plus at least one letter and
 * one number. Login only checks presence (below): it must never surface the
 * policy or reject an account created under a different one.
 */
const registerPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerInputSchema = z.object({
  email: emailSchema,
  password: registerPasswordSchema,
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

export const loginInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}
