import type { RequestResponsePairInput } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { buildRuleFromPair } from './pair-rule';

const baseInput: RequestResponsePairInput = {
  method: 'GET',
  path: '/api/v1/orders/42',
  responseStatus: 200,
  responseJson: '{"id": "42", "status": "shipped"}',
};

describe('buildRuleFromPair', () => {
  it('re-anchors the pasted path onto the resource segment', () => {
    const rule = buildRuleFromPair(baseInput, 'orders');

    expect(rule.match).toEqual({
      method: 'GET',
      path: '/orders/42',
      query: undefined,
      bodyContains: undefined,
    });
    expect(rule.response).toEqual({ status: 200, body: { id: '42', status: 'shipped' } });
  });

  it('preserves a path that does not contain the resource segment', () => {
    const rule = buildRuleFromPair({ ...baseInput, path: '/auth/login' }, 'sessions');

    expect(rule.match.path).toBe('/auth/login');
  });

  it('extracts query parameters into the match', () => {
    const rule = buildRuleFromPair(
      { ...baseInput, path: '/orders?status=failed&expand=customer' },
      'orders',
    );

    expect(rule.match.path).toBe('/orders');
    expect(rule.match.query).toEqual({ status: 'failed', expand: 'customer' });
  });

  it('uses the request body as a top-level subset match', () => {
    const rule = buildRuleFromPair(
      {
        ...baseInput,
        method: 'POST',
        path: '/orders',
        requestJson: '{"amount": -1}',
        responseStatus: 422,
        responseJson: '{"error": "amount must be positive"}',
      },
      'orders',
    );

    expect(rule.match.bodyContains).toEqual({ amount: -1 });
    expect(rule.response.status).toBe(422);
  });

  it('ignores non-object request bodies for matching', () => {
    const rule = buildRuleFromPair({ ...baseInput, requestJson: '[1, 2]' }, 'orders');

    expect(rule.match.bodyContains).toBeUndefined();
  });
});
