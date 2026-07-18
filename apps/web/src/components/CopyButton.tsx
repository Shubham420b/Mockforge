import { useRef, useState } from 'react';

import { CheckIcon, CopyIcon } from './icons';

/** Ghost copy button: copy icon → check + "Copied!" for ~1.6s. */
export function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const copy = () => {
    navigator.clipboard
      .writeText(value)
      .then(() => {
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), 1600);
      })
      .catch(() => setCopied(false));
  };

  if (copied) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[13px] font-medium text-success">
        <CheckIcon size={15} />
        Copied!
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1.5 rounded-md bg-transparent px-2.5 py-1.5 text-[13px] font-medium text-muted transition-colors hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CopyIcon size={15} />
      Copy
    </button>
  );
}
