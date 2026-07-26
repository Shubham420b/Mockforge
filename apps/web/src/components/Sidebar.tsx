import type { MockSummary } from '@mockforge/shared';
import { LayoutGrid, LogOut, Plus } from 'lucide-react';
import type { ComponentType } from 'react';
import { NavLink } from 'react-router';

import { useMocksList } from '../hooks/useMocks';
import { useAuth } from '../lib/auth';
import { cn } from '../lib/cn';
import { useFavorites } from '../lib/favorites';
import { ThemeToggle } from '../lib/theme';

import { Logo } from './icons';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  end?: boolean;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Mocks', icon: LayoutGrid, end: true },
  { to: '/mocks/new', label: 'New mock', icon: Plus },
];

const PROTOCOL_DOT: Record<string, string> = {
  rest: 'bg-primary',
  graphql: 'bg-info',
  websocket: 'bg-warning',
};

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  const { data: mocks } = useMocksList();
  const { favorites } = useFavorites();

  const favMocks = favorites
    .map((id) => (mocks ?? []).find((mock) => mock.id === id))
    .filter((mock): mock is MockSummary => Boolean(mock));

  return (
    <aside className="flex h-full flex-col border-r border-border bg-surface">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <Logo size={26} />
        <span className="text-base font-bold tracking-tight">MockForge</span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2">
        <nav className="space-y-1">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary-subtle text-primary-strong'
                    : 'text-muted hover:bg-surface-2 hover:text-foreground',
                )
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-6">
          <div className="px-3 pb-1.5 text-xs font-semibold uppercase tracking-wide text-faint">
            Favourites
          </div>
          {favMocks.length > 0 ? (
            <div className="space-y-0.5">
              {favMocks.map((mock) => (
                <NavLink
                  key={mock.id}
                  to={`/mocks/${mock.id}`}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition-colors',
                      isActive
                        ? 'bg-primary-subtle text-primary-strong'
                        : 'text-muted hover:bg-surface-2 hover:text-foreground',
                    )
                  }
                >
                  <span
                    className={cn(
                      'size-1.5 shrink-0 rounded-full',
                      PROTOCOL_DOT[mock.protocol] ?? 'bg-faint',
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{mock.name}</span>
                </NavLink>
              ))}
            </div>
          ) : (
            <p className="px-3 py-1 text-xs leading-relaxed text-faint">
              Star a mock to pin it here for quick access.
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-border p-3">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          {user?.email ? (
            <span className="truncate text-xs text-muted" title={user.email}>
              {user.email}
            </span>
          ) : (
            <span />
          )}
          <ThemeToggle />
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LogOut size={17} />
          Log out
        </button>
      </div>
    </aside>
  );
}
