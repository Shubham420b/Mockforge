import type { CreateMockInput, MockDetail, MockSummary, UpdateMockInput } from '@mockforge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';

const MOCKS_KEY = ['mocks'];

export function useMocksList() {
  const { token } = useAuth();
  return useQuery({
    queryKey: MOCKS_KEY,
    queryFn: async () => (await apiFetch<{ mocks: MockSummary[] }>('/api/mocks', { token })).mocks,
  });
}

export function useMock(id: string) {
  const { token } = useAuth();
  return useQuery({
    queryKey: [...MOCKS_KEY, id],
    queryFn: () => apiFetch<MockDetail>(`/api/mocks/${id}`, { token }),
  });
}

export function useCreateMock() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMockInput) =>
      apiFetch<MockDetail>('/api/mocks', { method: 'POST', body: input, token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MOCKS_KEY }),
  });
}

export function useUpdateMock(id: string) {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMockInput) =>
      apiFetch<MockDetail>(`/api/mocks/${id}`, { method: 'PUT', body: input, token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MOCKS_KEY }),
  });
}

export function useDeleteMock() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/api/mocks/${id}`, { method: 'DELETE', token }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MOCKS_KEY }),
  });
}

export function useResetMockState(id: string) {
  const { token } = useAuth();
  return useMutation({
    mutationFn: () => apiFetch<void>(`/api/mocks/${id}/reset-state`, { method: 'POST', token }),
  });
}
