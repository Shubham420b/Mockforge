import { CopyButton } from './CopyButton';

export function LiveUrl({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2.5">
      <code className="flex-1 truncate text-sm text-primary-strong">{url}</code>
      <CopyButton value={url} />
    </div>
  );
}
