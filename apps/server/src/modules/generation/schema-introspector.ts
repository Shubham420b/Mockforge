import type { DatabaseColumn, DatabaseSchema, DatabaseTable, ForeignKey } from '@mockforge/shared';
import { Client } from 'pg';

import { DatabaseIntrospectionError } from './generation.errors';

const CONNECT_TIMEOUT_MS = 5000;
const STATEMENT_TIMEOUT_MS = 5000;
// Bound how much schema we pull into the LLM prompt.
const MAX_TABLES = 40;
const MAX_COLUMNS_PER_TABLE = 60;

export interface IntrospectOptions {
  schemaName?: string;
  /** Injectable so tests can substitute a fake client without a real DB. */
  createClient?: (connectionString: string) => IntrospectionClient;
}

/** The slice of pg.Client we depend on (§7 ISP) — lets tests fake it. */
export interface IntrospectionClient {
  connect(): Promise<void>;
  query<T>(text: string, values?: unknown[]): Promise<{ rows: T[] }>;
  end(): Promise<void>;
}

interface ColumnRow {
  table_name: string;
  column_name: string;
  udt_name: string;
  data_type: string;
  is_nullable: 'YES' | 'NO';
  ordinal_position: number;
}

interface KeyRow {
  table_name: string;
  column_name: string;
}

interface ForeignKeyRow {
  table_name: string;
  column_name: string;
  foreign_table_name: string;
  foreign_column_name: string;
}

interface EnumRow {
  udt_name: string;
  label: string;
}

function defaultClient(connectionString: string): IntrospectionClient {
  return new Client({
    connectionString,
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    statement_timeout: STATEMENT_TIMEOUT_MS,
    // A generated mock never needs a persistent connection; keep it single-shot.
    application_name: 'mockforge-introspect',
  }) as unknown as IntrospectionClient;
}

const COLUMNS_QUERY = `
  SELECT table_name, column_name, udt_name, data_type, is_nullable, ordinal_position
  FROM information_schema.columns
  WHERE table_schema = $1
  ORDER BY table_name, ordinal_position
`;

const PRIMARY_KEYS_QUERY = `
  SELECT tc.table_name, kcu.column_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
  WHERE tc.table_schema = $1 AND tc.constraint_type = 'PRIMARY KEY'
`;

const FOREIGN_KEYS_QUERY = `
  SELECT tc.table_name, kcu.column_name,
         ccu.table_name AS foreign_table_name, ccu.column_name AS foreign_column_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
  JOIN information_schema.constraint_column_usage ccu
    ON tc.constraint_name = ccu.constraint_name AND tc.table_schema = ccu.table_schema
  WHERE tc.table_schema = $1 AND tc.constraint_type = 'FOREIGN KEY'
`;

// Enum type labels, in definition order, for enums used by columns in the schema.
const ENUMS_QUERY = `
  SELECT t.typname AS udt_name, e.enumlabel AS label
  FROM pg_type t
  JOIN pg_enum e ON e.enumtypid = t.oid
  JOIN pg_namespace n ON n.oid = t.typnamespace
  WHERE n.nspname = $1
  ORDER BY t.typname, e.enumsortorder
`;

function groupBy<T, K extends string>(rows: readonly T[], key: (row: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const row of rows) {
    const bucket = map.get(key(row)) ?? [];
    bucket.push(row);
    map.set(key(row), bucket);
  }
  return map;
}

/**
 * Read a database's structure for mock generation (FR-1.8). Read-only, fixed
 * catalog queries only — never any caller-provided SQL — with connection and
 * statement timeouts. The connection is opened, drained, and closed here; the
 * connection string is never retained.
 */
export async function introspectDatabase(
  connectionString: string,
  options: IntrospectOptions = {},
): Promise<DatabaseSchema> {
  const schemaName = options.schemaName ?? 'public';
  const client = (options.createClient ?? defaultClient)(connectionString);

  try {
    await client.connect();
  } catch (error) {
    throw new DatabaseIntrospectionError('Could not connect to the database', { cause: error });
  }

  try {
    await client.query('SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY');

    const [columns, primaryKeys, foreignKeys, enums] = await Promise.all([
      client.query<ColumnRow>(COLUMNS_QUERY, [schemaName]),
      client.query<KeyRow>(PRIMARY_KEYS_QUERY, [schemaName]),
      client.query<ForeignKeyRow>(FOREIGN_KEYS_QUERY, [schemaName]),
      client.query<EnumRow>(ENUMS_QUERY, [schemaName]),
    ]);

    const schema = buildSchema(columns.rows, primaryKeys.rows, foreignKeys.rows, enums.rows);
    if (schema.tables.length === 0) {
      throw new DatabaseIntrospectionError(
        `No tables found in schema "${schemaName}" — check the schema name and permissions`,
      );
    }
    return schema;
  } catch (error) {
    if (error instanceof DatabaseIntrospectionError) {
      throw error;
    }
    throw new DatabaseIntrospectionError('Failed while reading the database schema', {
      cause: error,
    });
  } finally {
    await client.end().catch(() => undefined);
  }
}

/** Pure assembly of query rows into the normalized schema — unit-testable on its own. */
export function buildSchema(
  columnRows: readonly ColumnRow[],
  primaryKeyRows: readonly KeyRow[],
  foreignKeyRows: readonly ForeignKeyRow[],
  enumRows: readonly EnumRow[],
): DatabaseSchema {
  const enumValues = groupBy(enumRows, (row) => row.udt_name);
  const primaryKeys = new Set(primaryKeyRows.map((row) => `${row.table_name}.${row.column_name}`));
  const foreignKeysByTable = groupBy(foreignKeyRows, (row) => row.table_name);
  const columnsByTable = groupBy(columnRows, (row) => row.table_name);

  const tables: DatabaseTable[] = [...columnsByTable.entries()]
    .slice(0, MAX_TABLES)
    .map(([tableName, tableColumns]) => {
      const columns: DatabaseColumn[] = tableColumns
        .slice(0, MAX_COLUMNS_PER_TABLE)
        .map((column) => {
          const labels = enumValues.get(column.udt_name);
          return {
            name: column.column_name,
            dataType: column.udt_name,
            nullable: column.is_nullable === 'YES',
            isPrimaryKey: primaryKeys.has(`${tableName}.${column.column_name}`),
            ...(labels ? { enumValues: labels.map((row) => row.label) } : {}),
          };
        });

      const foreignKeys: ForeignKey[] = (foreignKeysByTable.get(tableName) ?? []).map((fk) => ({
        column: fk.column_name,
        referencesTable: fk.foreign_table_name,
        referencesColumn: fk.foreign_column_name,
      }));

      return { name: tableName, columns, foreignKeys };
    });

  return { tables };
}
