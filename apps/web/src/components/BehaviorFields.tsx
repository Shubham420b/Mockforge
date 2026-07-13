import type { MockBehavior, MockProtocol } from '@mockforge/shared';

import { FieldLabel, inputClass } from './ui';

export interface BehaviorValues {
  latencyMs: number;
  errorRatePercent: number;
  recordCount: number | '';
  rateLimitMaxRequests: number | '';
  rateLimitWindowSeconds: number | '';
}

export function behaviorValuesFrom(behavior: MockBehavior): Omit<BehaviorValues, 'recordCount'> {
  return {
    latencyMs: typeof behavior.latencyMs === 'number' ? behavior.latencyMs : 0,
    errorRatePercent: Math.round(behavior.errorRate * 100),
    rateLimitMaxRequests: behavior.rateLimit?.maxRequests ?? '',
    rateLimitWindowSeconds: behavior.rateLimit?.windowSeconds ?? '',
  };
}

/** Both inputs must be set for a limit; a lone value is treated as off. */
export function toBehaviorConfig(values: BehaviorValues): MockBehavior {
  const hasRateLimit = values.rateLimitMaxRequests !== '' && values.rateLimitWindowSeconds !== '';
  return {
    latencyMs: values.latencyMs,
    errorRate: values.errorRatePercent / 100,
    rateLimit: hasRateLimit
      ? {
          maxRequests: values.rateLimitMaxRequests as number,
          windowSeconds: values.rateLimitWindowSeconds as number,
        }
      : undefined,
  };
}

function optionalNumber(raw: string): number | '' {
  return raw === '' ? '' : Number(raw);
}

/** Shared behaviour inputs (FR-5.1, FR-5.2, FR-5.4, FR-1.3). */
export function BehaviorFields({
  values,
  onChange,
  protocol,
}: {
  values: BehaviorValues;
  onChange: (values: BehaviorValues) => void;
  /** Record count only seeds a CRUD dataset — meaningless for a WebSocket stream. */
  protocol: MockProtocol;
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
      {protocol !== 'websocket' ? (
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
              onChange({ ...values, recordCount: optionalNumber(event.target.value) })
            }
          />
        </div>
      ) : null}
      <div>
        <FieldLabel>Rate limit (requests)</FieldLabel>
        <input
          type="number"
          min={1}
          max={10000}
          placeholder="unlimited"
          className={inputClass}
          value={values.rateLimitMaxRequests}
          onChange={(event) =>
            onChange({ ...values, rateLimitMaxRequests: optionalNumber(event.target.value) })
          }
        />
      </div>
      <div>
        <FieldLabel>Rate limit window (seconds)</FieldLabel>
        <input
          type="number"
          min={1}
          max={3600}
          placeholder="e.g. 60"
          className={inputClass}
          value={values.rateLimitWindowSeconds}
          onChange={(event) =>
            onChange({ ...values, rateLimitWindowSeconds: optionalNumber(event.target.value) })
          }
        />
      </div>
    </div>
  );
}
