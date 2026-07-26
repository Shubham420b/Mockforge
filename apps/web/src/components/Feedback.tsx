import type { ReactNode } from 'react';

import { cn } from '../lib/cn';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('animate-pulse rounded-md bg-surface-2', className)} aria-hidden="true" />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-surface px-6 py-14 text-center">
      {icon && (
        <div className="grid size-12 place-items-center rounded-xl bg-primary-subtle text-primary-strong">
          {icon}
        </div>
      )}
      <div>
        <p className="text-base font-semibold text-foreground">{title}</p>
        {description && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon,
}: {
  label: ReactNode;
  value: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow)]">
      {icon && (
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-subtle text-primary-strong">
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <div className="text-2xl font-bold leading-tight tracking-tight text-foreground">
          {value}
        </div>
        <div className="mt-0.5 truncate text-xs font-medium uppercase tracking-wide text-faint">
          {label}
        </div>
      </div>
    </div>
  );
}
