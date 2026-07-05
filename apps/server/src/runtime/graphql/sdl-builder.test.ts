import type { GraphqlMockConfig } from '@mockforge/shared';
import { buildSchema } from 'graphql';
import { describe, expect, it } from 'vitest';

import { buildSdl, graphqlFieldNames } from './sdl-builder';

const config: GraphqlMockConfig = {
  protocol: 'graphql',
  typeName: 'Order',
  resource: 'blog-orders',
  fields: [
    { name: 'id', type: 'uuid' },
    { name: 'status', type: 'enum', enumValues: ['pending', 'shipped'] },
    { name: 'weirdStatus', type: 'enum', enumValues: ['in-transit', 'on hold'] },
    { name: 'price', type: 'number' },
    {
      name: 'customer',
      type: 'object',
      fields: [{ name: 'name', type: 'string', semantic: 'personName' }],
    },
    { name: 'tags', type: 'array', item: { name: 'tag', type: 'string' } },
  ],
  sampleRecords: [],
  behavior: { latencyMs: 0, errorRate: 0 },
};

describe('buildSdl', () => {
  const sdl = buildSdl(config);

  it('produces valid, parseable SDL', () => {
    expect(() => buildSchema(sdl)).not.toThrow();
  });

  it('maps field types to GraphQL types', () => {
    expect(sdl).toContain('id: ID!');
    expect(sdl).toContain('price: Float!');
    expect(sdl).toContain('status: OrderStatus!');
    expect(sdl).toContain('enum OrderStatus {\n  pending\n  shipped\n}');
  });

  it('degrades enums with invalid GraphQL names to String', () => {
    expect(sdl).toContain('weirdStatus: String!');
  });

  it('emits nested object and list types', () => {
    expect(sdl).toContain('customer: OrderCustomer!');
    expect(sdl).toContain('type OrderCustomer {');
    expect(sdl).toContain('tags: [String!]!');
  });

  it('exposes paginated queries and CRUD mutations from the derived names', () => {
    const names = graphqlFieldNames(config);
    expect(names.list).toBe('blogOrders');
    expect(sdl).toContain('blogOrders(limit: Int, offset: Int): [Order!]!');
    expect(sdl).toContain('order(id: ID!): Order');
    expect(sdl).toContain('createOrder(input: OrderDataInput!): Order!');
    expect(sdl).toContain('updateOrder(id: ID!, input: OrderDataInput!): Order');
    expect(sdl).toContain('deleteOrder(id: ID!): Boolean!');
  });

  it('excludes id from the mutation input and keeps input fields optional', () => {
    expect(sdl).toMatch(/input OrderDataInput \{(?![^}]*\bid:)/);
    expect(sdl).toContain('customer: OrderCustomerInput\n');
  });
});
