import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '../lib/cn';

const badge = cva(
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-semibold uppercase tracking-[0.04em]',
  {
    variants: {
      tone: {
        neutral: 'bg-surface-2 text-muted',
        primary: 'bg-primary-subtle text-primary-strong',
        success: 'bg-success-subtle text-success',
        danger: 'bg-danger-subtle text-danger',
        warning: 'bg-warning-subtle text-warning',
        info: 'bg-info-subtle text-info',
      },
      size: {
        sm: 'px-1.5 py-0.5 text-[10px]',
        md: 'px-2 py-0.5 text-[11px]',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'md' },
  },
);

export function Badge({
  tone,
  size,
  className,
  children,
}: VariantProps<typeof badge> & { className?: string; children: ReactNode }) {
  return <span className={cn(badge({ tone, size }), className)}>{children}</span>;
}

const PROTOCOL_TONE: Record<string, VariantProps<typeof badge>['tone']> = {
  rest: 'primary',
  graphql: 'info',
  websocket: 'warning',
};

export function ProtocolBadge({ protocol }: { protocol: string }) {
  return <Badge tone={PROTOCOL_TONE[protocol] ?? 'neutral'}>{protocol}</Badge>;
}

const METHOD_TONE: Record<string, VariantProps<typeof badge>['tone']> = {
  GET: 'success',
  POST: 'primary',
  PUT: 'warning',
  PATCH: 'info',
  DELETE: 'danger',
};

export function MethodBadge({ method }: { method: string }) {
  return (
    <Badge
      tone={METHOD_TONE[method] ?? 'neutral'}
      className="w-[54px] justify-center tracking-normal"
    >
      {method}
    </Badge>
  );
}

/** Pill with a status dot — used for enabled/disabled. */
export function EnabledBadge({ isEnabled }: { isEnabled: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-xs font-medium',
        isEnabled ? 'bg-success-subtle text-success' : 'bg-surface-2 text-faint',
      )}
    >
      <span
        className={cn('size-1.5 rounded-full', isEnabled ? 'bg-success' : 'bg-faint')}
        aria-hidden="true"
      />
      {isEnabled ? 'Enabled' : 'Disabled'}
    </span>
  );
}
