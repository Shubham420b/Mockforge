import { CopyButton } from './CopyButton';

/** Inset row: monospace URL in accent, truncating, with a ghost copy button. */
export function LiveUrl({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-2 py-2 pl-3.5 pr-2">
      <span className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-primary-strong">
        {url}
      </span>
      <CopyButton value={url} />
    </div>
  );
}
