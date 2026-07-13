import type {
  DescribeMockInput,
  ExampleResponseInput,
  GeneratedMock,
  GenerateFromDatabaseInput,
  RequestResponsePairInput,
} from '@mockforge/shared';
import { useMutation } from '@tanstack/react-query';

import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';

export function useDescribeMock() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: (input: DescribeMockInput) =>
      apiFetch<GeneratedMock>('/api/generation/describe', { method: 'POST', body: input, token }),
  });
}

export function useInferFromExample() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: (input: ExampleResponseInput) =>
      apiFetch<GeneratedMock>('/api/generation/infer', { method: 'POST', body: input, token }),
  });
}

export function useInferFromPair() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: (input: RequestResponsePairInput) =>
      apiFetch<GeneratedMock>('/api/generation/from-pair', { method: 'POST', body: input, token }),
  });
}

export function useGenerateFromDatabase() {
  const { token } = useAuth();
  return useMutation({
    mutationFn: (input: GenerateFromDatabaseInput) =>
      apiFetch<GeneratedMock>('/api/generation/from-database', {
        method: 'POST',
        body: input,
        token,
      }),
  });
}
