import { Star } from 'lucide-react';

import { cn } from '../lib/cn';
import { useFavorites } from '../lib/favorites';

/**
 * Star toggle for favouriting a mock. When `showOnHover` is set the button
 * only appears on row hover (or focus) unless the mock is already favourited.
 */
export function FavButton({
  id,
  showOnHover = false,
  className,
}: {
  id: string;
  showOnHover?: boolean;
  className?: string;
}) {
  const { isFavorite, toggle } = useFavorites();
  const active = isFavorite(id);

  return (
    <button
      type="button"
      aria-label={active ? 'Remove from favourites' : 'Add to favourites'}
      aria-pressed={active}
      onClick={() => toggle(id)}
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'text-warning' : 'text-faint hover:bg-surface-2 hover:text-foreground',
        showOnHover && !active && 'opacity-0 focus-visible:opacity-100 group-hover:opacity-100',
        className,
      )}
    >
      <Star size={16} className={active ? 'fill-current' : undefined} />
    </button>
  );
}
