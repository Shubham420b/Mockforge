import { z } from 'zod';

/**
 * A normalized description of an introspected database, produced at mock
 * creation time and handed to the LLM as context. Deliberately minimal —
 * enough to map columns to mock fields and foreign keys to relationships,
 * nothing that could carry credentials or connection details.
 */
export const databaseColumnSchema = z.object({
  name: z.string(),
  /** Normalized data type, e.g. "uuid", "varchar", "integer", "timestamptz". */
  dataType: z.string(),
  nullable: z.boolean(),
  isPrimaryKey: z.boolean(),
  /** Present when the column's type is a Postgres enum. */
  enumValues: z.array(z.string()).optional(),
});
export type DatabaseColumn = z.infer<typeof databaseColumnSchema>;

export const foreignKeySchema = z.object({
  column: z.string(),
  referencesTable: z.string(),
  referencesColumn: z.string(),
});
export type ForeignKey = z.infer<typeof foreignKeySchema>;

export const databaseTableSchema = z.object({
  name: z.string(),
  columns: z.array(databaseColumnSchema),
  foreignKeys: z.array(foreignKeySchema),
});
export type DatabaseTable = z.infer<typeof databaseTableSchema>;

export const databaseSchemaSchema = z.object({
  tables: z.array(databaseTableSchema),
});
export type DatabaseSchema = z.infer<typeof databaseSchemaSchema>;
