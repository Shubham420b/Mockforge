import { Link } from 'react-router';

import { buttonPrimaryClass, Card, EnabledBadge, ProtocolBadge } from '../components/ui';
import { useMocksList } from '../hooks/useMocks';

export function MocksListPage() {
  const { data: mocks, isLoading, error } = useMocksList();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Your mocks</h1>
        <Link to="/mocks/new" className={buttonPrimaryClass}>
          + New mock
        </Link>
      </div>

      {isLoading ? <p className="text-slate-400">Loading…</p> : null}
      {error ? <p className="text-rose-400">Failed to load mocks: {error.message}</p> : null}

      {mocks && mocks.length === 0 ? (
        <Card>
          <p className="text-center text-slate-400">
            No mocks yet. Describe your first endpoint in plain English and get a live URL in
            seconds.
          </p>
        </Card>
      ) : null}

      <ul className="space-y-3">
        {mocks?.map((mock) => (
          <li key={mock.id}>
            <Link
              to={`/mocks/${mock.id}`}
              className="block rounded-lg border border-slate-800 bg-slate-900/60 p-4 hover:border-slate-600"
            >
              <div className="mb-2 flex items-center gap-3">
                <span className="font-medium">{mock.name}</span>
                <ProtocolBadge protocol={mock.protocol} />
                <EnabledBadge isEnabled={mock.isEnabled} />
                <span className="ml-auto text-xs text-slate-500">
                  updated {new Date(mock.updatedAt).toLocaleString()}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {mocks && mocks.length > 0 ? (
        <p className="text-xs text-slate-500">
          Tip: every mock has a public live URL — open one to copy it.
        </p>
      ) : null}
    </div>
  );
}
