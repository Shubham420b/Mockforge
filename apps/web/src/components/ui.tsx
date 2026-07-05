import type { ReactNode } from 'react';

/** Small shared style vocabulary so pages stay visually consistent. */
export const inputClass =
  'w-full rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none';

export const buttonPrimaryClass =
  'rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50';

export const buttonSecondaryClass =
  'rounded-md border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50';

export const buttonDangerClass =
  'rounded-md border border-rose-800 px-4 py-2 text-sm font-medium text-rose-400 hover:bg-rose-950 disabled:cursor-not-allowed disabled:opacity-50';

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/60 p-5">
      {title ? (
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-400">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <label className="mb-1 block text-sm font-medium text-slate-300">{children}</label>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return <p className="mt-2 text-sm text-rose-400">{children}</p>;
}

export function ProtocolBadge({ protocol }: { protocol: string }) {
  return (
    <span className="rounded bg-indigo-950 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-indigo-300">
      {protocol}
    </span>
  );
}

export function EnabledBadge({ isEnabled }: { isEnabled: boolean }) {
  return (
    <span
      className={`rounded px-2 py-0.5 text-xs font-semibold ${
        isEnabled ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'
      }`}
    >
      {isEnabled ? 'enabled' : 'disabled'}
    </span>
  );
}
