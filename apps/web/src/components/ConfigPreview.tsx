import type { MockConfig, MockField } from '@mockforge/shared';

import { Card } from './ui';

function FieldRows({ fields, depth = 0 }: { fields: readonly MockField[]; depth?: number }) {
  return (
    <>
      {fields.map((field) => (
        <FieldRow key={`${depth}-${field.name}`} field={field} depth={depth} />
      ))}
    </>
  );
}

function FieldRow({ field, depth }: { field: MockField; depth: number }) {
  return (
    <>
      <tr className="border-t border-slate-800">
        <td className="py-1.5 pr-4 font-mono text-sm text-slate-200">
          <span style={{ paddingLeft: `${depth * 16}px` }}>{field.name}</span>
        </td>
        <td className="py-1.5 pr-4 text-sm text-indigo-300">{field.type}</td>
        <td className="py-1.5 text-sm text-slate-400">
          {field.type === 'enum' && field.enumValues
            ? field.enumValues.join(' | ')
            : (field.semantic ?? '')}
        </td>
      </tr>
      {field.fields ? <FieldRows fields={field.fields} depth={depth + 1} /> : null}
      {field.item ? <FieldRow field={field.item} depth={depth + 1} /> : null}
    </>
  );
}

export function ConfigPreview({ config }: { config: MockConfig }) {
  const title =
    config.protocol === 'graphql'
      ? `Schema — type ${config.typeName}`
      : config.protocol === 'websocket'
        ? `Event schema — ${config.resource} (one event every ${config.stream.intervalMs}ms)`
        : `Schema — /${config.resource}`;
  return (
    <div className="space-y-4">
      <Card title={title}>
        <table className="w-full text-left">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-slate-500">
              <th className="pb-2 pr-4 font-medium">Field</th>
              <th className="pb-2 pr-4 font-medium">Type</th>
              <th className="pb-2 font-medium">Details</th>
            </tr>
          </thead>
          <tbody>
            <FieldRows fields={config.fields} />
          </tbody>
        </table>
      </Card>
      <Card title={`Sample data (${config.sampleRecords.length} records)`}>
        <pre className="max-h-64 overflow-auto rounded bg-slate-950 p-3 text-xs text-slate-300">
          {JSON.stringify(config.sampleRecords, null, 2)}
        </pre>
      </Card>
    </div>
  );
}
