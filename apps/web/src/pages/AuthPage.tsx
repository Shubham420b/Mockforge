import { zodResolver } from '@hookform/resolvers/zod';
import { loginInputSchema, registerInputSchema } from '@mockforge/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';

import { Logo } from '../components/icons';
import { buttonPrimaryClass, ErrorText, FieldLabel, inputClass } from '../components/ui';
import { useAuth } from '../lib/auth';

type AuthFormValues = { email: string; password: string };

/** Login and registration share one layout; `mode` picks the copy + action. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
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

      {/* key={mode} remounts the form when switching login <-> register, so the
          resolver and field state always match the active mode. */}
      <AuthForm key={mode} mode={mode} />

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

function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { login, register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(mode === 'login' ? loginInputSchema : registerInputSchema),
    // Only validate on submit (the button); after a failed submit, re-validate on
    // change so messages clear as the user fixes them. No errors on blur.
    mode: 'onSubmit',
  });
  const { errors, isSubmitting } = form.formState;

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
    <form
      noValidate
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
          aria-invalid={errors.email ? 'true' : 'false'}
          className={inputClass}
          {...form.register('email')}
        />
        <ErrorText>{errors.email?.message}</ErrorText>
      </div>
      <div className="mb-5">
        <FieldLabel>Password</FieldLabel>
        <input
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          aria-invalid={errors.password ? 'true' : 'false'}
          className={inputClass}
          {...form.register('password')}
        />
        <ErrorText>{errors.password?.message}</ErrorText>
        {mode === 'register' && !errors.password && (
          <p className="mt-1.5 text-[12px] text-muted">
            At least 8 characters, including a letter and a number.
          </p>
        )}
      </div>

      <button type="submit" disabled={isSubmitting} className={`${buttonPrimaryClass} w-full`}>
        {mode === 'login' ? 'Sign in' : 'Create account'}
      </button>
      <ErrorText>{serverError}</ErrorText>
    </form>
  );
}
