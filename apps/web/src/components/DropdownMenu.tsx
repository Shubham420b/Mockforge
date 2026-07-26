import * as Radix from '@radix-ui/react-dropdown-menu';
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

export const DropdownMenu = Radix.Root;
export const DropdownMenuTrigger = Radix.Trigger;

export function DropdownMenuContent({
  children,
  align = 'end',
}: {
  children: ReactNode;
  align?: 'start' | 'center' | 'end';
}) {
  return (
    <Radix.Portal>
      <Radix.Content
        align={align}
        sideOffset={6}
        className="z-50 min-w-[180px] rounded-lg border border-border bg-surface p-1 shadow-[var(--shadow-lift)]"
      >
        {children}
      </Radix.Content>
    </Radix.Portal>
  );
}

export function DropdownMenuItem({
  children,
  onSelect,
  selected,
}: {
  children: ReactNode;
  onSelect?: () => void;
  selected?: boolean;
}) {
  return (
    <Radix.Item
      onSelect={onSelect}
      className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-sm text-foreground outline-none transition-colors data-[highlighted]:bg-surface-2"
    >
      {children}
      {selected && <Check size={15} className="text-primary-strong" />}
    </Radix.Item>
  );
}
