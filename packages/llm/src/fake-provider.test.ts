import { generatedMockSchema } from '@mockforge/shared';
import { describe, expect, it } from 'vitest';

import { FakeProvider } from './fake-provider';

describe('FakeProvider', () => {
  const provider = new FakeProvider();

  it('returns a schema-valid mock from a plain-English description', async () => {
    const result = await provider.generateFromDescription({
      protocol: 'rest',
      description: 'a paginated list of e-commerce orders',
    });

    expect(() => generatedMockSchema.parse(result)).not.toThrow();
    expect(result.config.protocol).toBe('rest');
    expect(result.config.sampleRecords.length).toBeGreaterThan(0);
  });

  it('returns a schema-valid mock from an example response', async () => {
    const result = await provider.inferFromExample({
      exampleJson: '{"id": 1, "status": "shipped"}',
    });

    expect(() => generatedMockSchema.parse(result)).not.toThrow();
    expect(result.config.fields.length).toBeGreaterThan(0);
  });

  it('maps an introspected schema to fields, including enum columns', async () => {
    const result = await provider.inferFromSchema({
      protocol: 'rest',
      requirement: 'all users',
      schema: {
        tables: [
          {
            name: 'users',
            columns: [
              { name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true },
              { name: 'full_name', dataType: 'varchar', nullable: false, isPrimaryKey: false },
              { name: 'created_at', dataType: 'timestamptz', nullable: false, isPrimaryKey: false },
              {
                name: 'role',
                dataType: 'user_role',
                nullable: false,
                isPrimaryKey: false,
                enumValues: ['admin', 'member'],
              },
            ],
            foreignKeys: [],
          },
        ],
      },
    });

    expect(() => generatedMockSchema.parse(result)).not.toThrow();
    expect(result.config.resource).toBe('users');
    const byName = Object.fromEntries(result.config.fields.map((field) => [field.name, field]));
    // snake_case columns become camelCase fields with mapped types.
    expect(byName.id?.type).toBe('uuid');
    expect(byName.fullName?.type).toBe('string');
    expect(byName.createdAt?.type).toBe('date');
    expect(byName.role).toMatchObject({ type: 'enum', enumValues: ['admin', 'member'] });
  });
});
