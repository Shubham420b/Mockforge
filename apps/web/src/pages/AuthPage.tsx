import { zodResolver } from '@hookform/resolvers/zod';
import { registerInputSchema } from '@mockforge/shared';
import type { RegisterInput } from '@mockforge/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';

import { Logo } from '../components/icons';
import { buttonPrimaryClass, ErrorText, FieldLabel, inputClass } from '../components/ui';
import { useAuth } from '../lib/auth';

/** Login and registration share one form; `mode` picks the copy + action. */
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
    <div className="relative z-[1] flex min-h-screen flex-col items-center justify-center px-6">
      <div className="mb-[26px] flex flex-col items-center gap-3.5">
        <span className="shadow-[var(--shadow-lift)]">
          <Logo size={48} />
        </span>
        <div className="text-center">
          <div className="text-[22px] font-bold tracking-tight">MockForge</div>
          <div className="mt-1 text-sm text-muted">Live mock APIs from plain English.</div>
        </div>
      </div>

      <form
        onSubmit={(event) => void onSubmit(event)}
        className="w-full max-w-[380px] rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow)]"
      >
        <div className="mb-[18px] text-base font-semibold">
          {mode === 'login' ? 'Welcome back' : 'Create your account'}
        </div>

        <div className="mb-4">
          <FieldLabel>Email</FieldLabel>
          <input
            type="email"
            autoComplete="email"
            placeholder="dev@acme.io"
            className={inputClass}
            {...form.register('email')}
          />
          <ErrorText>{form.formState.errors.email?.message}</ErrorText>
        </div>
        <div className="mb-5">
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

      <div className="mt-[18px] text-[13px] text-muted">
        {mode === 'login' ? (
          <>
            Don&apos;t have an account?{' '}
            <Link to="/register" className="font-medium text-primary-strong hover:underline">
              Register
            </Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary-strong hover:underline">
              Sign in
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
