import { describe, expect, it } from 'vitest';

import { buildSchema } from './schema-introspector';

const columnRows = [
  {
    table_name: 'tasks',
    column_name: 'id',
    udt_name: 'uuid',
    data_type: 'uuid',
    is_nullable: 'NO' as const,
    ordinal_position: 1,
  },
  {
    table_name: 'tasks',
    column_name: 'assignee_id',
    udt_name: 'uuid',
    data_type: 'uuid',
    is_nullable: 'YES' as const,
    ordinal_position: 2,
  },
  {
    table_name: 'tasks',
    column_name: 'status',
    udt_name: 'task_status',
    data_type: 'USER-DEFINED',
    is_nullable: 'NO' as const,
    ordinal_position: 3,
  },
  {
    table_name: 'users',
    column_name: 'id',
    udt_name: 'uuid',
    data_type: 'uuid',
    is_nullable: 'NO' as const,
    ordinal_position: 1,
  },
];
const primaryKeyRows = [
  { table_name: 'tasks', column_name: 'id' },
  { table_name: 'users', column_name: 'id' },
];
const foreignKeyRows = [
  {
    table_name: 'tasks',
    column_name: 'assignee_id',
    foreign_table_name: 'users',
    foreign_column_name: 'id',
  },
];
const enumRows = [
  { udt_name: 'task_status', label: 'todo' },
  { udt_name: 'task_status', label: 'in_progress' },
  { udt_name: 'task_status', label: 'done' },
];

describe('buildSchema', () => {
  const schema = buildSchema(columnRows, primaryKeyRows, foreignKeyRows, enumRows);
  const tasks = schema.tables.find((table) => table.name === 'tasks');

  it('groups columns under their tables', () => {
    expect(schema.tables.map((table) => table.name).sort()).toEqual(['tasks', 'users']);
    expect(tasks?.columns).toHaveLength(3);
  });

  it('marks primary keys and nullability', () => {
    const id = tasks?.columns.find((column) => column.name === 'id');
    const assignee = tasks?.columns.find((column) => column.name === 'assignee_id');
    expect(id).toMatchObject({ isPrimaryKey: true, nullable: false });
    expect(assignee).toMatchObject({ isPrimaryKey: false, nullable: true });
  });

  it('attaches enum values to enum-typed columns in definition order', () => {
    const status = tasks?.columns.find((column) => column.name === 'status');
    expect(status?.dataType).toBe('task_status');
    expect(status?.enumValues).toEqual(['todo', 'in_progress', 'done']);
  });

  it('maps foreign keys to their referenced table and column', () => {
    expect(tasks?.foreignKeys).toEqual([
      { column: 'assignee_id', referencesTable: 'users', referencesColumn: 'id' },
    ]);
  });

  it('leaves non-enum columns without enumValues', () => {
    const id = tasks?.columns.find((column) => column.name === 'id');
    expect(id?.enumValues).toBeUndefined();
  });
});
