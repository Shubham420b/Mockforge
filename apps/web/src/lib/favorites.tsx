import type { FavoritesResponse } from '@mockforge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { ReactNode } from 'react';

import { apiFetch } from './api';
import { useAuth } from './auth';

const FAVORITES_KEY = ['favorites'];

interface FavoritesValue {
  /** Mock ids, most-recently-favourited first. */
  favorites: string[];
  isFavorite: (id: string) => boolean;
  toggle: (id: string) => void;
}

/**
 * Kept as a thin wrapper so wiring stays declarative in `main.tsx`; favourites
 * now live in the database (per user) and are read through react-query, so no
 * client-side state needs to be provided here.
 */
export function FavoritesProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useFavorites(): FavoritesValue {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: FAVORITES_KEY,
    queryFn: async () => (await apiFetch<FavoritesResponse>('/api/favorites', { token })).favorites,
    enabled: token !== null,
  });

  const favorites = data ?? [];

  const mutation = useMutation({
    mutationFn: ({ id, next }: { id: string; next: boolean }) =>
      apiFetch<void>(`/api/favorites/${id}`, { method: next ? 'PUT' : 'DELETE', token }),
    // Optimistic: reflect the star immediately, roll back if the request fails.
    onMutate: async ({ id, next }) => {
      await queryClient.cancelQueries({ queryKey: FAVORITES_KEY });
      const previous = queryClient.getQueryData<string[]>(FAVORITES_KEY) ?? [];
      const optimistic = next
        ? [id, ...previous.filter((x) => x !== id)]
        : previous.filter((x) => x !== id);
      queryClient.setQueryData<string[]>(FAVORITES_KEY, optimistic);
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context) {
        queryClient.setQueryData<string[]>(FAVORITES_KEY, context.previous);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: FAVORITES_KEY }),
  });

  const isFavorite = useCallback((id: string) => favorites.includes(id), [favorites]);

  const toggle = useCallback(
    (id: string) => mutation.mutate({ id, next: !favorites.includes(id) }),
    [favorites, mutation],
  );

  return { favorites, isFavorite, toggle };
}
