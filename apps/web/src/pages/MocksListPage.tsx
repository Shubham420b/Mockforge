import type { MockSummary } from '@mockforge/shared';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { ChevronRightIcon, GridIcon, ListIcon, PlusIcon } from '../components/icons';
import { buttonPrimaryClass, Card, EnabledBadge, ProtocolBadge } from '../components/ui';
import { useMocksList } from '../hooks/useMocks';

type Layout = 'rows' | 'grid';

const cardClass =
  'group cursor-pointer rounded-2xl border border-border bg-surface shadow-[var(--shadow)] transition-[border-color,box-shadow] duration-150 hover:border-border-strong hover:shadow-[var(--shadow-lift)]';

/** Compact relative time for the "Updated {when}" meta. */
function formatUpdated(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export function MocksListPage() {
  const navigate = useNavigate();
  const [layout, setLayout] = useState<Layout>('rows');
  const { data: mocks, isLoading, error } = useMocksList();

  const open = (mock: MockSummary) => {
    void navigate(`/mocks/${mock.id}`);
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Your mocks</h1>
          <p className="mt-1 text-sm text-muted">
            Live endpoints across REST, GraphQL, and WebSocket.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="flex overflow-hidden rounded-lg border border-border">
            <LayoutButton
              active={layout === 'rows'}
              onClick={() => setLayout('rows')}
              label="List view"
            >
              <ListIcon />
            </LayoutButton>
            <LayoutButton
              active={layout === 'grid'}
              onClick={() => setLayout('grid')}
              label="Grid view"
            >
              <GridIcon />
            </LayoutButton>
          </div>
          <Link to="/mocks/new" className={buttonPrimaryClass}>
            <PlusIcon />
            New mock
          </Link>
        </div>
      </div>

      {isLoading ? <p className="text-muted">Loading…</p> : null}
      {error ? <p className="text-danger">Failed to load mocks: {error.message}</p> : null}

      {mocks && mocks.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary-subtle text-primary-strong">
              <PlusIcon size={22} />
            </span>
            <p className="max-w-sm text-sm text-muted">
              No mocks yet. Describe an endpoint in plain English and get a live, shareable URL in
              seconds.
            </p>
            <Link to="/mocks/new" className={buttonPrimaryClass}>
              Create your first mock
            </Link>
          </div>
        </Card>
      ) : null}

      {mocks && mocks.length > 0 && layout === 'rows' ? (
        <div className="flex flex-col gap-2.5">
          {mocks.map((mock) => (
            <button
              key={mock.id}
              type="button"
              onClick={() => open(mock)}
              className={`${cardClass} flex items-center gap-3.5 px-5 py-[15px] text-left`}
            >
              <span className="text-base font-medium">{mock.name}</span>
              <ProtocolBadge protocol={mock.protocol} />
              <EnabledBadge isEnabled={mock.isEnabled} />
              <span className="flex-1" />
              <span className="text-sm text-muted dark:text-zinc-300">
                Updated {formatUpdated(mock.updatedAt)}
              </span>
              <ChevronRightIcon size={18} className="text-faint" />
            </button>
          ))}
        </div>
      ) : null}

      {mocks && mocks.length > 0 && layout === 'grid' ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
          {mocks.map((mock) => (
            <button
              key={mock.id}
              type="button"
              onClick={() => open(mock)}
              className={`${cardClass} flex flex-col gap-3.5 px-5 py-[18px] text-left`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <span className="text-base font-medium">{mock.name}</span>
                <ChevronRightIcon size={18} className="text-faint" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ProtocolBadge protocol={mock.protocol} />
                <EnabledBadge isEnabled={mock.isEnabled} />
              </div>
              <span className="text-sm text-muted dark:text-zinc-300">
                Updated {formatUpdated(mock.updatedAt)}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function LayoutButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`grid h-8 w-9 place-items-center transition-colors ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-transparent text-muted hover:text-foreground'
      }`}
    >
      {children}
    </button>
  );
}
