/**
 * Origin of the API/runtime server. Used both for the /api control-plane calls
 * (below) and for the live /mock/* URLs users paste into their own apps. In
 * production this is set at build time (VITE_SERVER_ORIGIN); in dev it defaults
 * to the local server, which allows cross-origin requests (CORS).
 */
export const SERVER_ORIGIN = import.meta.env.VITE_SERVER_ORIGIN ?? 'http://localhost:3001';

export function liveMockUrl(publicId: string, resource: string): string {
  return `${SERVER_ORIGIN}/mock/${publicId}/${resource}`;
}

export function liveGraphqlUrl(publicId: string): string {
  return `${SERVER_ORIGIN}/mock/${publicId}/graphql`;
}

export function liveWebsocketUrl(publicId: string): string {
  return `${SERVER_ORIGIN.replace(/^http/, 'ws')}/mock/${publicId}/ws`;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ErrorBody {
  error?: string;
  message?: string;
  issues?: { path: string; message: string }[];
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null } = {},
): Promise<T> {
  const response = await fetch(`${SERVER_ORIGIN}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ErrorBody;
    const detail = body.issues?.map((issue) => `${issue.path}: ${issue.message}`).join('; ');
    throw new ApiError(
      response.status,
      body.error ?? 'UnknownError',
      detail ?? body.message ?? `Request failed with status ${response.status}`,
    );
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}
