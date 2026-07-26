import type { MockSummary } from '@mockforge/shared';
import {
  ArrowUpDown,
  ChevronRight,
  Globe,
  LayoutGrid,
  Layers,
  List,
  Plus,
  Radio,
  Search,
  Share2,
} from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { EnabledBadge, ProtocolBadge } from '../components/Badge';
import { Button, buttonVariants } from '../components/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../components/DropdownMenu';
import { FavButton } from '../components/FavButton';
import { EmptyState, Skeleton, StatCard } from '../components/Feedback';
import { Input } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { Card } from '../components/Surface';
import { useMocksList } from '../hooks/useMocks';
import { cn } from '../lib/cn';

type Layout = 'rows' | 'grid';
type SortKey = 'updated' | 'name' | 'protocol';

const SORT_LABELS: Record<SortKey, string> = {
  updated: 'Recently updated',
  name: 'Name (A–Z)',
  protocol: 'Protocol',
};

const PROTOCOL_FILTERS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'rest', label: 'REST' },
  { key: 'graphql', label: 'GraphQL' },
  { key: 'websocket', label: 'WebSocket' },
];

const STAT_ICONS: Record<string, ComponentType<{ size?: number }>> = {
  total: Layers,
  rest: Globe,
  graphql: Share2,
  websocket: Radio,
};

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
  const [query, setQuery] = useState('');
  const [protocolFilter, setProtocolFilter] = useState('all');
  const [sort, setSort] = useState<SortKey>('updated');
  const { data: mocks, isLoading, isError, error } = useMocksList();

  const all = mocks ?? [];
  const counts = {
    total: all.length,
    rest: all.filter((m) => m.protocol === 'rest').length,
    graphql: all.filter((m) => m.protocol === 'graphql').length,
    websocket: all.filter((m) => m.protocol === 'websocket').length,
  };

  const term = query.trim().toLowerCase();
  const visible = all
    .filter((mock) => {
      const matchesProtocol = protocolFilter === 'all' || mock.protocol === protocolFilter;
      const matchesTerm = term === '' || mock.name.toLowerCase().includes(term);
      return matchesProtocol && matchesTerm;
    })
    .sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'protocol') {
        return a.protocol.localeCompare(b.protocol) || a.name.localeCompare(b.name);
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const open = (mock: MockSummary) => void navigate(`/mocks/${mock.id}`);

  return (
    <div>
      <PageHeader
        title="Your mocks"
        subtitle="Live endpoints across REST, GraphQL, and WebSocket."
        actions={
          <Link to="/mocks/new" className={buttonVariants()}>
            <Plus size={16} />
            New mock
          </Link>
        }
      />

      {isError ? (
        <Card className="border-danger-subtle p-5 text-sm text-danger">
          Failed to load mocks: {error instanceof Error ? error.message : 'Unknown error'}
        </Card>
      ) : isLoading ? (
        <ListSkeleton />
      ) : all.length === 0 ? (
        <EmptyState
          icon={<Plus size={22} />}
          title="No mocks yet"
          description="Describe an endpoint in plain English and get a live, shareable URL in seconds."
          action={
            <Link to="/mocks/new" className={buttonVariants()}>
              <Plus size={16} />
              Create your first mock
            </Link>
          }
        />
      ) : (
        <>
          {/* Stats */}
          <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {(['total', 'rest', 'graphql', 'websocket'] as const).map((key) => {
              const Icon = STAT_ICONS[key];
              return (
                <StatCard
                  key={key}
                  label={key === 'total' ? 'Total' : key.toUpperCase()}
                  value={counts[key]}
                  icon={Icon ? <Icon size={18} /> : null}
                />
              );
            })}
          </div>

          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {PROTOCOL_FILTERS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={protocolFilter === key}
                  onClick={() => setProtocolFilter(key)}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                    protocolFilter === key
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-surface text-muted hover:border-border-strong hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">
                    <ArrowUpDown size={15} />
                    {SORT_LABELS[sort]}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  {(Object.keys(SORT_LABELS) as SortKey[]).map((key) => (
                    <DropdownMenuItem
                      key={key}
                      selected={sort === key}
                      onSelect={() => setSort(key)}
                    >
                      {SORT_LABELS[key]}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint"
                />
                <Input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search mocks…"
                  aria-label="Search mocks"
                  className="w-full pl-9 sm:w-56"
                />
              </div>

              <div className="flex overflow-hidden rounded-lg border border-border">
                <ViewButton
                  active={layout === 'rows'}
                  onClick={() => setLayout('rows')}
                  label="List view"
                >
                  <List size={16} />
                </ViewButton>
                <ViewButton
                  active={layout === 'grid'}
                  onClick={() => setLayout('grid')}
                  label="Grid view"
                >
                  <LayoutGrid size={16} />
                </ViewButton>
              </div>
            </div>
          </div>

          {/* Results */}
          {visible.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted">
              No mocks match the current filter.
            </Card>
          ) : layout === 'rows' ? (
            <Card className="divide-y divide-border overflow-hidden">
              {visible.map((mock) => (
                <div
                  key={mock.id}
                  className="group flex items-center gap-1 pr-3 transition-colors hover:bg-surface-2"
                >
                  <button
                    type="button"
                    onClick={() => open(mock)}
                    className="flex min-w-0 flex-1 items-center gap-3.5 py-3.5 pl-5 text-left"
                  >
                    <span className="truncate font-medium text-foreground">{mock.name}</span>
                    <ProtocolBadge protocol={mock.protocol} />
                    <EnabledBadge isEnabled={mock.isEnabled} />
                    <span className="flex-1" />
                    <span className="hidden text-sm text-muted sm:inline dark:text-zinc-300">
                      {formatUpdated(mock.updatedAt)}
                    </span>
                  </button>
                  <FavButton id={mock.id} showOnHover />
                  <ChevronRight size={17} className="shrink-0 text-faint" />
                </div>
              ))}
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((mock) => (
                <div
                  key={mock.id}
                  className="group relative rounded-xl border border-border bg-surface shadow-[var(--shadow)] transition-[border-color,box-shadow] hover:border-border-strong hover:shadow-[var(--shadow-lift)]"
                >
                  <button
                    type="button"
                    onClick={() => open(mock)}
                    className="flex w-full flex-col gap-3.5 p-4 text-left"
                  >
                    <span className="truncate pr-9 font-medium text-foreground">{mock.name}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <ProtocolBadge protocol={mock.protocol} />
                      <EnabledBadge isEnabled={mock.isEnabled} />
                    </div>
                    <span className="text-sm text-muted dark:text-zinc-300">
                      Updated {formatUpdated(mock.updatedAt)}
                    </span>
                  </button>
                  <FavButton id={mock.id} showOnHover className="absolute right-2.5 top-2.5 z-10" />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ViewButton({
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
      className={cn(
        'grid h-9 w-9 place-items-center transition-colors',
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-surface text-muted hover:bg-surface-2 hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

function ListSkeleton() {
  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[68px]" />
        ))}
      </div>
      <Skeleton className="mb-4 h-9 w-full max-w-xs" />
      <Card className="divide-y divide-border">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-5 py-4">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-5 w-14 rounded-md" />
            <span className="flex-1" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </Card>
    </div>
  );
}
