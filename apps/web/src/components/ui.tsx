import type { ReactNode } from 'react';

/**
 * Shared style vocabulary. Everything is expressed in semantic tokens
 * (bg-surface, text-muted, border-border, …) defined in index.css, so the
 * whole UI re-themes light/dark by swapping those variables.
 */

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0';

export const inputClass = `w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-foreground placeholder-faint transition-colors focus:border-primary ${focusRing}`;

export const buttonPrimaryClass = `inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-all hover:bg-primary-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;

export const buttonSecondaryClass = `inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-2 hover:border-border-strong disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;

export const buttonDangerClass = `inline-flex items-center justify-center gap-2 rounded-lg border border-danger-subtle px-4 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger-subtle disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow)] transition-colors sm:p-6">
      {title ? (
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-faint">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <label className="mb-1.5 block text-sm font-medium text-muted">{children}</label>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="mt-2 text-sm text-danger">{children}</p>;
}

const PROTOCOL_STYLES: Record<string, string> = {
  rest: 'bg-primary-subtle text-primary-strong',
  graphql: 'bg-primary-subtle text-primary-strong',
  websocket: 'bg-primary-subtle text-primary-strong',
};

export function ProtocolBadge({ protocol }: { protocol: string }) {
  const style = PROTOCOL_STYLES[protocol] ?? 'bg-surface-2 text-muted';
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${style}`}
    >
      {protocol}
    </span>
  );
}

export function EnabledBadge({ isEnabled }: { isEnabled: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
        isEnabled ? 'bg-success-subtle text-success' : 'bg-surface-2 text-faint'
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${isEnabled ? 'bg-success' : 'bg-faint'}`}
        aria-hidden="true"
      />
      {isEnabled ? 'enabled' : 'disabled'}
    </span>
  );
}
