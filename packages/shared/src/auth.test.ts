import { describe, expect, it } from 'vitest';

import { loginInputSchema, registerInputSchema } from './auth';

/** First validation message for a field, or undefined if the field passed. */
function messageFor(
  result: ReturnType<typeof registerInputSchema.safeParse>,
  field: string,
): string | undefined {
  if (result.success) return undefined;
  return result.error.issues.find((issue) => issue.path[0] === field)?.message;
}

describe('registerInputSchema', () => {
  it('accepts a valid email + strong password and normalises the email', () => {
    const result = registerInputSchema.safeParse({
      email: '  Dev@Acme.IO ',
      password: 'password123',
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe('dev@acme.io');
  });

  it('rejects a missing "@" with a clear message', () => {
    const result = registerInputSchema.safeParse({ email: 'devacme.io', password: 'password123' });
    expect(messageFor(result, 'email')).toBe('Please enter a valid email address');
  });

  it('requires an email', () => {
    const result = registerInputSchema.safeParse({ email: '   ', password: 'password123' });
    expect(messageFor(result, 'email')).toBe('Email is required');
  });

  it('enforces password length, a letter, and a number', () => {
    expect(
      messageFor(registerInputSchema.safeParse({ email: 'a@b.co', password: 'ab1' }), 'password'),
    ).toBe('Password must be at least 8 characters');
    expect(
      messageFor(
        registerInputSchema.safeParse({ email: 'a@b.co', password: 'abcdefgh' }),
        'password',
      ),
    ).toBe('Password must contain at least one number');
    expect(
      messageFor(
        registerInputSchema.safeParse({ email: 'a@b.co', password: '12345678' }),
        'password',
      ),
    ).toBe('Password must contain at least one letter');
  });
});

describe('loginInputSchema', () => {
  it('validates the email but only requires the password to be present', () => {
    const ok = loginInputSchema.safeParse({ email: 'dev@acme.io', password: 'x' });
    expect(ok.success).toBe(true);
  });

  it('rejects an invalid email', () => {
    const result = loginInputSchema.safeParse({ email: 'nope', password: 'x' });
    expect(messageFor(result, 'email')).toBe('Please enter a valid email address');
  });

  it('requires a password', () => {
    const result = loginInputSchema.safeParse({ email: 'dev@acme.io', password: '' });
    expect(messageFor(result, 'password')).toBe('Password is required');
  });
});
