import type { ResponseRule } from '@mockforge/shared';

/** The request facts a conditional rule can match against (FR-2.4). */
export interface RuleRequest {
  method: string;
  /** Sub-path after the publicId, e.g. "/orders/42". */
  path: string;
  headers: Readonly<Record<string, string | string[] | undefined>>;
  query: Readonly<Record<string, string | string[] | undefined>>;
  body: unknown;
}

function normalizePath(path: string): string {
  const withLeadingSlash = path.startsWith('/') ? path : `/${path}`;
  return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, '') : withLeadingSlash;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isDeepEqual(a: unknown, b: unknown): boolean {
  if (a === b) {
    return true;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => isDeepEqual(item, b[index]));
  }
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
    const aEntries = Object.entries(a as Record<string, unknown>);
    const bRecord = b as Record<string, unknown>;
    return (
      aEntries.length === Object.keys(bRecord).length &&
      aEntries.every(([key, value]) => isDeepEqual(value, bRecord[key]))
    );
  }
  return false;
}

function matches(rule: ResponseRule, request: RuleRequest): boolean {
  const { method, path, headers, query, bodyContains } = rule.match;

  if (method && method !== request.method.toUpperCase()) {
    return false;
  }
  if (path && normalizePath(path) !== normalizePath(request.path)) {
    return false;
  }
  if (headers) {
    const hasEveryHeader = Object.entries(headers).every(
      ([name, expected]) => firstValue(request.headers[name.toLowerCase()]) === expected,
    );
    if (!hasEveryHeader) {
      return false;
    }
  }
  if (query) {
    const hasEveryParam = Object.entries(query).every(
      ([name, expected]) => firstValue(request.query[name]) === expected,
    );
    if (!hasEveryParam) {
      return false;
    }
  }
  if (bodyContains) {
    if (typeof request.body !== 'object' || request.body === null || Array.isArray(request.body)) {
      return false;
    }
    const body = request.body as Record<string, unknown>;
    return Object.entries(bodyContains).every(([key, expected]) =>
      isDeepEqual(body[key], expected),
    );
  }
  return true;
}

/**
 * All specified conditions of a rule must match (AND); unspecified ones are
 * ignored. Rules are evaluated in order and the first match wins.
 */
export function findMatchingRule(
  rules: readonly ResponseRule[],
  request: RuleRequest,
): ResponseRule | null {
  return rules.find((rule) => matches(rule, request)) ?? null;
}
