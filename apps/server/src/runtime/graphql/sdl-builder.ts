import type { GraphqlMockConfig, MockField } from '@mockforge/shared';

const GRAPHQL_NAME_PATTERN = /^[_A-Za-z][_0-9A-Za-z]*$/;

export function toCamelCase(kebab: string): string {
  return kebab.replace(/-([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

export function toLowerFirst(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function toPascalCase(name: string): string {
  const camel = toCamelCase(name);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}

/** Query/Mutation field names derived from the config. */
export function graphqlFieldNames(config: GraphqlMockConfig) {
  return {
    list: toCamelCase(config.resource),
    single: toLowerFirst(config.typeName),
    create: `create${config.typeName}`,
    update: `update${config.typeName}`,
    remove: `delete${config.typeName}`,
  };
}

interface SdlCollector {
  definitions: string[];
  emitted: Set<string>;
}

function scalarFor(field: MockField): string | null {
  switch (field.type) {
    case 'uuid':
      return 'ID';
    case 'string':
    case 'email':
    case 'url':
    case 'date':
      return 'String';
    case 'number':
      return 'Float';
    case 'boolean':
      return 'Boolean';
    default:
      return null;
  }
}

function emitEnum(field: MockField, parentType: string, collector: SdlCollector): string | null {
  const values = field.enumValues ?? [];
  if (values.length === 0 || values.some((value) => !GRAPHQL_NAME_PATTERN.test(value))) {
    // Values like "in-transit" aren't valid GraphQL enum names — degrade to String.
    return null;
  }
  const enumName = `${parentType}${toPascalCase(field.name)}`;
  if (!collector.emitted.has(enumName)) {
    collector.emitted.add(enumName);
    collector.definitions.push(`enum ${enumName} {\n  ${values.join('\n  ')}\n}`);
  }
  return enumName;
}

function typeReference(
  field: MockField,
  parentType: string,
  collector: SdlCollector,
  kind: 'type' | 'input',
): string {
  switch (field.type) {
    case 'enum':
      return emitEnum(field, parentType, collector) ?? 'String';
    case 'object': {
      const baseName = `${parentType}${toPascalCase(field.name)}`;
      const name = kind === 'input' ? `${baseName}Input` : baseName;
      if (!collector.emitted.has(name)) {
        collector.emitted.add(name);
        emitObject(name, field.fields ?? [], collector, kind, baseName);
      }
      return name;
    }
    case 'array': {
      const inner = field.item ? typeReference(field.item, parentType, collector, kind) : 'String';
      return `[${inner}!]`;
    }
    default:
      return scalarFor(field) ?? 'String';
  }
}

function emitObject(
  name: string,
  fields: readonly MockField[],
  collector: SdlCollector,
  kind: 'type' | 'input',
  parentType: string,
): void {
  // Every field is nullable — output as well as input. Mock data is loosely
  // shaped (partial mutations, hand-edited records, samples missing a field),
  // and a mock must return null for what's absent, never 500 the whole query.
  const lines = fields.map(
    (field) => `  ${field.name}: ${typeReference(field, parentType, collector, kind)}`,
  );
  collector.definitions.push(`${kind} ${name} {\n${lines.join('\n')}\n}`);
}

/**
 * Derive the full executable SDL from the shared config (FR-3.1): the object
 * type, nested types/enums, paginated queries, and stateful CRUD mutations.
 * All fields are nullable so the runtime tolerates incomplete records.
 */
export function buildSdl(config: GraphqlMockConfig): string {
  const collector: SdlCollector = { definitions: [], emitted: new Set() };
  const names = graphqlFieldNames(config);
  const typeName = config.typeName;

  collector.emitted.add(typeName);
  emitObject(typeName, config.fields, collector, 'type', typeName);

  const inputFields = config.fields.filter((field) => field.name !== 'id');
  collector.emitted.add(`${typeName}DataInput`);
  emitObject(`${typeName}DataInput`, inputFields, collector, 'input', typeName);

  const query = `type Query {
  ${names.list}(limit: Int, offset: Int): [${typeName}!]!
  ${names.single}(id: ID!): ${typeName}
}`;

  const mutation = `type Mutation {
  ${names.create}(input: ${typeName}DataInput!): ${typeName}!
  ${names.update}(id: ID!, input: ${typeName}DataInput!): ${typeName}
  ${names.remove}(id: ID!): Boolean!
}`;

  return [...collector.definitions, query, mutation].join('\n\n');
}
