import { zodResolver } from '@hookform/resolvers/zod';
import { registerInputSchema } from '@mockforge/shared';
import type { RegisterInput } from '@mockforge/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';

import { buttonPrimaryClass, ErrorText, FieldLabel, inputClass } from '../components/ui';
import { useAuth } from '../lib/auth';

/** Login and registration share one form shape; `mode` picks the action. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<RegisterInput>({ resolver: zodResolver(registerInputSchema) });

  const onSubmit = form.handleSubmit(async (input) => {
    setServerError(null);
    try {
      await (mode === 'login'
        ? login(input.email, input.password)
        : registerAccount(input.email, input.password));
      void navigate('/', { replace: true });
    } catch (error) {
      setServerError(error instanceof Error ? error.message : 'Something went wrong');
    }
  });

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2 4 6v6c0 5 3.5 8 8 10 4.5-2 8-5 8-10V6z" />
            </svg>
          </span>
        </div>
        <h1 className="mb-1 text-center text-2xl font-bold tracking-tight">MockForge</h1>
        <p className="mb-8 text-center text-sm text-muted">
          {mode === 'login' ? 'Sign in to your account' : 'Create your account'}
        </p>
        <form
          onSubmit={(event) => void onSubmit(event)}
          className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow)]"
        >
          <div>
            <FieldLabel>Email</FieldLabel>
            <input
              type="email"
              autoComplete="email"
              className={inputClass}
              {...form.register('email')}
            />
            <ErrorText>{form.formState.errors.email?.message}</ErrorText>
          </div>
          <div>
            <FieldLabel>Password</FieldLabel>
            <input
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className={inputClass}
              {...form.register('password')}
            />
            <ErrorText>{form.formState.errors.password?.message}</ErrorText>
          </div>
          <button
            type="submit"
            disabled={form.formState.isSubmitting}
            className={`${buttonPrimaryClass} w-full`}
          >
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
          <ErrorText>{serverError}</ErrorText>
        </form>
        <p className="mt-6 text-center text-sm text-muted">
          {mode === 'login' ? (
            <>
              No account?{' '}
              <Link to="/register" className="font-medium text-primary-strong hover:underline">
                Register
              </Link>
            </>
          ) : (
            <>
              Already registered?{' '}
              <Link to="/login" className="font-medium text-primary-strong hover:underline">
                Sign in
              </Link>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
