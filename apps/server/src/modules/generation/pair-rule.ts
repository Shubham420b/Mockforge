import type { RequestResponsePairInput, ResponseRule } from '@mockforge/shared';

function parseQuery(queryString: string | undefined): Record<string, string> | undefined {
  if (!queryString) {
    return undefined;
  }
  const entries = [...new URLSearchParams(queryString).entries()];
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function parseBodyContains(requestJson: string | undefined): Record<string, unknown> | undefined {
  if (!requestJson) {
    return undefined;
  }
  const parsed: unknown = JSON.parse(requestJson);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return undefined;
  }
  const record = parsed as Record<string, unknown>;
  return Object.keys(record).length > 0 ? record : undefined;
}

/**
 * The rule for a pasted pair is built deterministically from the user's exact
 * input (FR-1.7) — only the resource name comes from the LLM. The pasted path
 * is re-anchored onto the resource segment ("/api/v1/orders/42" → "/orders/42")
 * so the rule lives under the mock's live base URL; paths without that segment
 * are preserved verbatim and served by the runtime's catch-all.
 */
export function buildRuleFromPair(input: RequestResponsePairInput, resource: string): ResponseRule {
  const [pathname = '', queryString] = input.path.split('?', 2);
  const segments = pathname.split('/').filter((segment) => segment.length > 0);
  const resourceIndex = segments.indexOf(resource);
  const anchored = resourceIndex >= 0 ? segments.slice(resourceIndex) : segments;
  const path = anchored.length > 0 ? `/${anchored.join('/')}` : `/${resource}`;

  return {
    match: {
      method: input.method,
      path,
      query: parseQuery(queryString),
      bodyContains: parseBodyContains(input.requestJson),
    },
    response: {
      status: input.responseStatus,
      body: JSON.parse(input.responseJson) as unknown,
    },
  };
}
