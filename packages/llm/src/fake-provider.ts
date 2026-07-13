import { generatedMockSchema } from '@mockforge/shared';
import type {
  DatabaseColumn,
  DescribeMockInput,
  ExampleResponseInput,
  FieldType,
  GeneratedMock,
  RequestResponsePairInput,
  SchemaGenerationInput,
} from '@mockforge/shared';

import type { LlmProvider } from './provider';

function toCamel(snake: string): string {
  return snake.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

/** Deterministic Postgres-type → mock-field-type mapping used by the fake provider. */
function fieldTypeFor(column: DatabaseColumn): FieldType {
  if (column.enumValues) return 'enum';
  if (column.dataType === 'uuid') return 'uuid';
  if (column.dataType === 'bool') return 'boolean';
  if (/^(date|timestamp|timestamptz|time|timetz)$/.test(column.dataType)) return 'date';
  if (/^(int2|int4|int8|numeric|float4|float8|money)$/.test(column.dataType)) return 'number';
  return 'string';
}

/**
 * Canned provider for tests and offline development — never touches the
 * network. Parses its own output through the shared schema so it honours
 * the same contract as real providers.
 */
const PROTOCOL_EXTRAS = {
  rest: { protocol: 'rest' },
  graphql: { protocol: 'graphql', typeName: 'Item' },
  websocket: { protocol: 'websocket', stream: { intervalMs: 250 } },
} as const;

export class FakeProvider implements LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock> {
    return Promise.resolve(this.cannedMock(input.description, input.protocol));
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return Promise.resolve(this.cannedMock(input.description ?? 'inferred from example', 'rest'));
  }

  inferFromRequestResponse(input: RequestResponsePairInput): Promise<GeneratedMock> {
    return Promise.resolve(
      this.cannedMock(input.description ?? `${input.method} ${input.path}`, 'rest'),
    );
  }

  /** Maps the schema's first table to a config so the introspection flow is testable offline. */
  inferFromSchema(input: SchemaGenerationInput): Promise<GeneratedMock> {
    const table = input.schema.tables[0];
    if (!table) {
      return Promise.resolve(this.cannedMock(input.requirement, input.protocol));
    }
    const isGraphql = input.protocol === 'graphql';
    const fields = table.columns.map((column) => ({
      name: toCamel(column.name),
      type: fieldTypeFor(column),
      ...(column.enumValues ? { enumValues: column.enumValues } : {}),
    }));
    return Promise.resolve(
      generatedMockSchema.parse({
        name: `${table.name} from schema`,
        description: input.requirement,
        config: {
          ...(isGraphql
            ? { protocol: 'graphql', typeName: this.typeNameFor(table.name) }
            : { protocol: 'rest' }),
          resource: table.name.replace(/_/g, '-').toLowerCase(),
          fields,
          sampleRecords: [],
          behavior: { latencyMs: 0, errorRate: 0 },
        },
      }),
    );
  }

  private typeNameFor(tableName: string): string {
    const camel = toCamel(tableName.replace(/s$/, ''));
    return camel.charAt(0).toUpperCase() + camel.slice(1);
  }

  private cannedMock(description: string, protocol: keyof typeof PROTOCOL_EXTRAS): GeneratedMock {
    return generatedMockSchema.parse({
      name: description.slice(0, 100),
      description,
      config: {
        ...PROTOCOL_EXTRAS[protocol],
        resource: 'items',
        fields: [
          { name: 'id', type: 'uuid' },
          { name: 'name', type: 'string', semantic: 'productName' },
          { name: 'createdAt', type: 'date' },
        ],
        sampleRecords: [
          {
            id: '3f8a2c1e-0000-4000-8000-000000000001',
            name: 'Sample one',
            createdAt: '2026-07-01T10:00:00Z',
          },
          {
            id: '3f8a2c1e-0000-4000-8000-000000000002',
            name: 'Sample two',
            createdAt: '2026-07-02T11:30:00Z',
          },
          {
            id: '3f8a2c1e-0000-4000-8000-000000000003',
            name: 'Sample three',
            createdAt: '2026-07-03T09:15:00Z',
          },
        ],
        behavior: { latencyMs: 0, errorRate: 0 },
      },
    });
  }
}
