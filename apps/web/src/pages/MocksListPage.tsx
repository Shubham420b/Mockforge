import { Link } from 'react-router';

import { buttonPrimaryClass, Card, EnabledBadge, ProtocolBadge } from '../components/ui';
import { useMocksList } from '../hooks/useMocks';

export function MocksListPage() {
  const { data: mocks, isLoading, error } = useMocksList();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Your mocks</h1>
          <p className="mt-1 text-sm text-muted">Live, shareable mock APIs from plain English.</p>
        </div>
        <Link to="/mocks/new" className={buttonPrimaryClass}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          New mock
        </Link>
      </div>

      {isLoading ? <p className="text-muted">Loading…</p> : null}
      {error ? <p className="text-danger">Failed to load mocks: {error.message}</p> : null}

      {mocks && mocks.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-primary-subtle text-primary-strong">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <p className="max-w-sm text-sm text-muted">
              No mocks yet. Describe your first endpoint in plain English and get a live URL in
              seconds.
            </p>
            <Link to="/mocks/new" className={buttonPrimaryClass}>
              Create your first mock
            </Link>
          </div>
        </Card>
      ) : null}

      <ul className="space-y-3">
        {mocks?.map((mock) => (
          <li key={mock.id}>
            <Link
              to={`/mocks/${mock.id}`}
              className="group flex items-center gap-3 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow)] transition-all hover:border-border-strong hover:shadow-md"
            >
              <span className="font-medium text-foreground">{mock.name}</span>
              <ProtocolBadge protocol={mock.protocol} />
              <EnabledBadge isEnabled={mock.isEnabled} />
              <span className="ml-auto hidden text-xs text-faint sm:inline">
                updated {new Date(mock.updatedAt).toLocaleDateString()}
              </span>
              <svg
                className="text-faint transition-transform group-hover:translate-x-0.5"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
