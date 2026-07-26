import { zodResolver } from '@hookform/resolvers/zod';
import { loginInputSchema, registerInputSchema } from '@mockforge/shared';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';

import { Button } from '../components/Button';
import { FieldError, FieldHint, Input, Label } from '../components/Field';
import { Logo } from '../components/icons';
import { useAuth } from '../lib/auth';

type AuthFormValues = { email: string; password: string };

const HIGHLIGHTS = [
  'REST, GraphQL & WebSocket from one config',
  'Stateful CRUD, pagination & filtering',
  'Configurable latency, errors & rate limits',
];

/** Login and registration share one layout; `mode` picks the copy + action. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-surface p-12 lg:flex">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(40rem 24rem at 20% -10%, var(--primary-subtle), transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-2.5">
          <Logo size={30} />
          <span className="text-lg font-bold tracking-tight">MockForge</span>
        </div>
        <div className="relative">
          <h1 className="max-w-md text-3xl font-bold leading-tight tracking-tight">
            Live mock APIs from plain English.
          </h1>
          <p className="mt-3 max-w-md text-sm text-muted">
            Describe an endpoint, paste an example, or point at a database — get a shareable mock in
            seconds, so the frontend never waits on the backend.
          </p>
          <ul className="mt-8 space-y-3">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-3 text-sm text-foreground">
                <span className="grid size-5 place-items-center rounded-full bg-primary-subtle text-primary-strong">
                  <Check size={13} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative text-xs text-faint">MockForge — API mocking for developers</div>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[380px]">
          <div className="mb-7 flex flex-col items-center gap-3 text-center lg:hidden">
            <Logo size={44} />
            <span className="text-xl font-bold tracking-tight">MockForge</span>
          </div>
          {/* key={mode} remounts the form when switching login <-> register. */}
          <AuthForm key={mode} mode={mode} />
        </div>
      </main>
    </div>
  );
}

function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { login, register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(mode === 'login' ? loginInputSchema : registerInputSchema),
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
      className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow)]"
    >
      <div className="mb-1 text-lg font-semibold">
        {mode === 'login' ? 'Welcome back' : 'Create your account'}
      </div>
      <p className="mb-5 text-sm text-muted">
        {mode === 'login' ? 'Sign in to your mocks.' : 'Start mocking APIs in seconds.'}
      </p>

      <div className="mb-4">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="dev@acme.io"
          aria-invalid={errors.email ? 'true' : 'false'}
          {...form.register('email')}
        />
        <FieldError>{errors.email?.message}</FieldError>
      </div>

      <div className="mb-5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          aria-invalid={errors.password ? 'true' : 'false'}
          {...form.register('password')}
        />
        <FieldError>{errors.password?.message}</FieldError>
        {mode === 'register' && !errors.password && (
          <FieldHint>At least 8 characters, including a letter and a number.</FieldHint>
        )}
      </div>

      <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
        {mode === 'login' ? 'Sign in' : 'Create account'}
      </Button>
      <FieldError>{serverError}</FieldError>

      <div className="mt-5 text-center text-sm text-muted">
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
    </form>
  );
}
