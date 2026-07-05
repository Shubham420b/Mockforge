import { FieldLabel, inputClass } from './ui';

export interface BehaviorValues {
  latencyMs: number;
  errorRatePercent: number;
  recordCount: number | '';
}

/** Shared latency / error-rate / record-count inputs (FR-5.1, FR-5.2, FR-1.3). */
export function BehaviorFields({
  values,
  onChange,
}: {
  values: BehaviorValues;
  onChange: (values: BehaviorValues) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <div>
        <FieldLabel>Latency (ms)</FieldLabel>
        <input
          type="number"
          min={0}
          max={60000}
          className={inputClass}
          value={values.latencyMs}
          onChange={(event) => onChange({ ...values, latencyMs: Number(event.target.value) || 0 })}
        />
      </div>
      <div>
        <FieldLabel>Error rate (%)</FieldLabel>
        <input
          type="number"
          min={0}
          max={100}
          className={inputClass}
          value={values.errorRatePercent}
          onChange={(event) =>
            onChange({
              ...values,
              errorRatePercent: Math.min(100, Math.max(0, Number(event.target.value) || 0)),
            })
          }
        />
      </div>
      <div>
        <FieldLabel>Record count</FieldLabel>
        <input
          type="number"
          min={1}
          max={1000}
          placeholder="sample size"
          className={inputClass}
          value={values.recordCount}
          onChange={(event) =>
            onChange({
              ...values,
              recordCount: event.target.value === '' ? '' : Number(event.target.value),
            })
          }
        />
      </div>
    </div>
  );
}
