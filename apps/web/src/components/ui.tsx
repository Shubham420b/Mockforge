import type { ReactNode } from 'react';

import { Logo } from './icons';

export { Logo };

/**
 * Shared style vocabulary (violet theme). Everything is a semantic token
 * (bg-surface, text-muted, border-border, …) defined in index.css, so the UI
 * re-themes light/dark by swapping variables. Controls are 8px (`rounded-lg`),
 * cards 16px (`rounded-2xl`); the primary action is a FILLED accent button.
 */

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const buttonBase = `inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-[background,transform,border-color,color] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;

/** Primary = filled violet accent. */
export const buttonPrimaryClass = `${buttonBase} bg-primary px-4 py-2 text-primary-foreground shadow-[var(--shadow)] hover:bg-primary-hover`;

/** Secondary = surface with a hairline border. */
export const buttonSecondaryClass = `${buttonBase} border border-border bg-surface px-3.5 py-2 text-foreground hover:bg-surface-2 hover:border-border-strong`;

/** Ghost = transparent; used for Discard, Log out, back links. */
export const buttonGhostClass = `${buttonBase} bg-transparent px-3 py-2 text-muted hover:bg-surface-2 hover:text-foreground`;

/** Destructive = transparent → danger-tinted on hover. */
export const buttonDangerClass = `${buttonBase} border border-danger-subtle bg-transparent px-3.5 py-2 text-danger hover:bg-danger-subtle`;

export const inputClass = `w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-foreground placeholder-faint transition-colors focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-ring`;

export function Card({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow)] sm:p-[22px]">
      {title ? <CardTitle>{title}</CardTitle> : null}
      {children}
    </section>
  );
}

/** The small uppercase, wide-tracked section label used at the top of cards. */
export function CardTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-3.5 text-xs font-semibold uppercase tracking-[0.08em] text-faint">
      {children}
    </h2>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <label className="mb-1.5 block text-[13px] font-medium text-muted">{children}</label>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="mt-2 text-sm text-danger">{children}</p>;
}

export function ProtocolBadge({ protocol }: { protocol: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-primary-subtle px-[7px] py-[3px] text-[11px] font-semibold uppercase tracking-[0.04em] text-primary-strong">
      {protocol}
    </span>
  );
}

export function EnabledBadge({ isEnabled }: { isEnabled: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] text-xs font-medium ${
        isEnabled ? 'bg-success-subtle text-success' : 'bg-surface-2 text-faint'
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${isEnabled ? 'bg-success' : 'bg-faint'}`}
        aria-hidden="true"
      />
      {isEnabled ? 'Enabled' : 'Disabled'}
    </span>
  );
}
