import { Fragment, type ReactNode } from 'react';

import { cn } from '../lib/cn';

const TOKEN =
  /("(?:\\.|[^"\\])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function classFor(token: string): string {
  if (token.startsWith('"')) {
    return token.trimEnd().endsWith(':') ? 'text-[var(--tok-key)]' : 'text-[var(--tok-string)]';
  }
  if (token === 'true' || token === 'false') return 'text-[var(--tok-bool)]';
  if (token === 'null') return 'text-[var(--tok-null)]';
  return 'text-[var(--tok-number)]';
}

/** Split JSON into plain text + highlighted token spans (no innerHTML). */
function tokenize(code: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  TOKEN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TOKEN.exec(code)) !== null) {
    if (match.index > last) {
      parts.push(<Fragment key={key++}>{code.slice(last, match.index)}</Fragment>);
    }
    parts.push(
      <span key={key++} className={classFor(match[0])}>
        {match[0]}
      </span>,
    );
    last = match.index + match[0].length;
  }
  if (last < code.length) parts.push(<Fragment key={key}>{code.slice(last)}</Fragment>);
  return parts;
}

export function CodeBlock({
  code,
  language = 'json',
  className,
}: {
  code: string;
  language?: 'json' | 'text';
  className?: string;
}) {
  return (
    <pre
      className={cn(
        'overflow-auto rounded-lg border border-border bg-surface-2 p-3.5 font-mono text-[12.5px] leading-[1.65] text-foreground',
        className,
      )}
    >
      <code>{language === 'json' ? tokenize(code) : code}</code>
    </pre>
  );
}
