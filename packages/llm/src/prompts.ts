import type {
  DatabaseSchema,
  DescribeMockInput,
  ExampleResponseInput,
  MockProtocol,
  RequestResponsePairInput,
  SchemaGenerationInput,
} from '@mockforge/shared';

function outputContract(protocol: MockProtocol): string {
  const graphqlExtras =
    protocol === 'graphql'
      ? `\n    "typeName": "<PascalCase singular type name for the resource, e.g. \\"Order\\">",`
      : '';
  const websocketExtras =
    protocol === 'websocket'
      ? `\n    "stream": { "intervalMs": <milliseconds between streamed events, 100 to 60000, e.g. 1000> },`
      : '';

  return `Respond with ONLY a JSON object (no markdown, no commentary) of this exact shape:
{
  "name": "<short human-readable mock name>",
  "description": "<one-sentence summary>",
  "config": {
    "protocol": "${protocol}",${graphqlExtras}${websocketExtras}
    "resource": "<kebab-case plural resource name, e.g. \\"orders\\">",
    "fields": [
      {
        "name": "<camelCase field name, alphanumeric only>",
        "type": "string" | "number" | "boolean" | "date" | "uuid" | "email" | "url" | "enum" | "object" | "array",
        "semantic": "<optional hint for realistic values, e.g. personName, price, city, companyName>",
        "enumValues": ["<required when type is enum; lowercase single words>"],
        "min": <optional number lower bound>,
        "max": <optional number upper bound>,
        "fields": [<nested field objects, required when type is object>],
        "item": <single field object describing elements, required when type is array>
      }
    ],
    "sampleRecords": [<5 to 8 records matching the fields, with realistic and varied values>],
    "behavior": { "latencyMs": 0, "errorRate": 0 }
  }
}

Rules:
- Field names are camelCase. Dates are ISO 8601 strings.
- An array field's "item" is a complete field object: it MUST include its own "name" (the singular of the array field, e.g. "review" for "reviews") and "type", plus "fields" when its type is "object".
- Every record in sampleRecords must contain every field, with realistic values (real-looking names, plausible prices, consistent relationships).
- Include an "id" field of type "uuid" unless the description says otherwise.`;
}

const DESCRIBE_INTROS: Record<MockProtocol, string> = {
  rest: 'You design mock REST APIs. A developer describes the endpoint they need; you produce the resource schema and sample data.',
  graphql:
    'You design mock GraphQL APIs. A developer describes the domain they need; you produce the object type schema and sample data.',
  websocket:
    'You design mock WebSocket streams. A developer describes the event feed they need (e.g. stock ticks, sensor readings); the fields describe ONE streamed event and sampleRecords are example events.',
};

export function buildDescribePrompt(input: DescribeMockInput): string {
  return `${DESCRIBE_INTROS[input.protocol]}

Developer's description:
"""
${input.description}
"""

${outputContract(input.protocol)}`;
}

export function buildInferPrompt(input: ExampleResponseInput): string {
  const context = input.description ? `Additional context: "${input.description}"\n` : '';
  return `You reverse-engineer mock REST APIs. Given one example JSON response, infer the resource schema (field names, types, semantics) and produce additional realistic sample records in the same shape.

Example response:
"""
${input.exampleJson}
"""
${context}
${outputContract('rest')}`;
}

/** Compact, token-friendly rendering of an introspected schema for the prompt. */
export function formatSchema(schema: DatabaseSchema): string {
  return schema.tables
    .map((table) => {
      const columns = table.columns
        .map((column) => {
          const parts = [`${column.name} ${column.dataType}`];
          if (column.isPrimaryKey) parts.push('PK');
          if (!column.nullable) parts.push('NOT NULL');
          if (column.enumValues) parts.push(`enum(${column.enumValues.join(', ')})`);
          return `    ${parts.join(' ')}`;
        })
        .join('\n');
      const foreignKeys = table.foreignKeys
        .map((fk) => `    ${fk.column} -> ${fk.referencesTable}.${fk.referencesColumn}`)
        .join('\n');
      return `Table ${table.name}:\n${columns}${foreignKeys ? `\n  Foreign keys:\n${foreignKeys}` : ''}`;
    })
    .join('\n\n');
}

export function buildSchemaPrompt(input: SchemaGenerationInput): string {
  const protocol = input.protocol === 'graphql' ? 'graphql' : 'rest';
  return `You design mock ${protocol === 'graphql' ? 'GraphQL' : 'REST'} APIs from a real database schema. A backend developer gives you the database structure and a requirement; you produce a mock whose fields faithfully mirror the real columns and relationships.

Database schema (introspected):
"""
${formatSchema(input.schema)}
"""

Developer's requirement:
"""
${input.requirement}
"""

Map the schema to the mock faithfully:
- Choose the resource/type from the table the requirement is primarily about.
- Field names and types must match the real columns: uuid->uuid, varchar/text->string, int*/numeric/float*->number, bool->boolean, date/timestamp*->date, a Postgres enum column->enum with its exact values.
- When the requirement implies related data, resolve foreign keys into nested objects (type "object" with the referenced table's fields) or arrays of objects for one-to-many, instead of exposing raw *_id columns.
- Convert snake_case column names to camelCase field names.

${outputContract(protocol)}`;
}

export function buildPairPrompt(input: RequestResponsePairInput): string {
  const requestBody = input.requestJson ? `Request body:\n"""\n${input.requestJson}\n"""\n` : '';
  const context = input.description ? `Additional context: "${input.description}"\n` : '';
  return `You reverse-engineer mock REST APIs. Given one recorded request/response pair, infer the underlying resource: its kebab-case plural name (usually from the path), its record schema, and realistic sample records.

Recorded request: ${input.method} ${input.path} (response status ${input.responseStatus})
${requestBody}Response body:
"""
${input.responseJson}
"""
${context}
If the response body is a single record, use its shape as the record schema. If it is a list, use the element shape. If it is an error payload (e.g. a 4xx message), infer the record schema from the path and context instead.

${outputContract('rest')}`;
}
