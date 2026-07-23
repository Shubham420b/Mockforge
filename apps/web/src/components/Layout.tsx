import { Link, Outlet } from 'react-router';

import { useAuth } from '../lib/auth';
import { ThemeToggle } from '../lib/theme';

import { Logo } from './icons';

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-border bg-[color-mix(in_srgb,var(--background)_80%,transparent)] backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <Logo size={28} />
            <span className="text-base font-bold tracking-tight">MockForge</span>
          </Link>
          <div className="flex-1" />
          <ThemeToggle />
          {user?.email ? (
            <span className="mf-email text-sm text-muted max-[640px]:hidden">{user.email}</span>
          ) : null}
          <button
            type="button"
            onClick={logout}
            className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
          >
            Log out
          </button>
        </div>
      </header>
      <main className="relative z-[1] mx-auto max-w-[1200px] px-6 pb-[88px] pt-10">
        <Outlet />
      </main>
    </div>
  );
}
