import type { ResponseRule } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { findMatchingRule } from './rule-matcher';
import type { RuleRequest } from './rule-matcher';

function request(overrides: Partial<RuleRequest> = {}): RuleRequest {
  return {
    method: 'GET',
    path: '/orders',
    headers: {},
    query: {},
    body: undefined,
    ...overrides,
  };
}

function rule(match: ResponseRule['match'], status = 418): ResponseRule {
  return { match, response: { status } };
}

describe('findMatchingRule', () => {
  it('returns null when there are no rules or nothing matches', () => {
    expect(findMatchingRule([], request())).toBeNull();
    expect(findMatchingRule([rule({ method: 'POST' })], request())).toBeNull();
  });

  it('matches on method and path, normalising slashes', () => {
    const matched = findMatchingRule(
      [rule({ method: 'GET', path: 'orders/42/' })],
      request({ path: '/orders/42' }),
    );
    expect(matched?.response.status).toBe(418);
  });

  it('matches headers case-insensitively by name and exactly by value', () => {
    const rules = [rule({ headers: { 'X-Api-Version': 'v2' } })];

    expect(findMatchingRule(rules, request({ headers: { 'x-api-version': 'v2' } }))).not.toBeNull();
    expect(findMatchingRule(rules, request({ headers: { 'x-api-version': 'v1' } }))).toBeNull();
    expect(findMatchingRule(rules, request())).toBeNull();
  });

  it('matches query parameters', () => {
    const rules = [rule({ query: { status: 'failed' } })];

    expect(findMatchingRule(rules, request({ query: { status: 'failed' } }))).not.toBeNull();
    expect(findMatchingRule(rules, request({ query: { status: 'ok' } }))).toBeNull();
  });

  it('matches a top-level body subset with deep equality', () => {
    const rules = [rule({ bodyContains: { customer: { name: 'Alice' }, amount: 5 } })];

    expect(
      findMatchingRule(
        rules,
        request({ body: { customer: { name: 'Alice' }, amount: 5, extra: 'ignored' } }),
      ),
    ).not.toBeNull();
    expect(
      findMatchingRule(rules, request({ body: { customer: { name: 'Bob' }, amount: 5 } })),
    ).toBeNull();
    expect(findMatchingRule(rules, request({ body: 'not an object' }))).toBeNull();
  });

  it('requires every specified condition (AND semantics)', () => {
    const rules = [rule({ method: 'POST', path: '/orders', query: { dryRun: 'true' } })];

    expect(
      findMatchingRule(rules, request({ method: 'POST', query: { dryRun: 'true' } })),
    ).not.toBeNull();
    expect(findMatchingRule(rules, request({ method: 'POST' }))).toBeNull();
  });

  it('returns the first matching rule in order', () => {
    const matched = findMatchingRule(
      [rule({ method: 'GET' }, 503), rule({}, 200)],
      request({ method: 'GET' }),
    );
    expect(matched?.response.status).toBe(503);
  });
});
