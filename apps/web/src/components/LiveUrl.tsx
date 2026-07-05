import { CopyButton } from './CopyButton';

export function LiveUrl({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-slate-950 px-3 py-2">
      <code className="flex-1 truncate text-sm text-emerald-300">{url}</code>
      <CopyButton value={url} />
    </div>
  );
}
