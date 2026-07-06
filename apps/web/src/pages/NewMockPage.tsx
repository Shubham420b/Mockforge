import type { GeneratedMock, HttpMethod, MockProtocol } from '@mockforge/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { BehaviorFields } from '../components/BehaviorFields';
import type { BehaviorValues } from '../components/BehaviorFields';
import { ConfigPreview } from '../components/ConfigPreview';
import {
  buttonPrimaryClass,
  buttonSecondaryClass,
  Card,
  ErrorText,
  FieldLabel,
  inputClass,
} from '../components/ui';
import { useDescribeMock, useInferFromExample, useInferFromPair } from '../hooks/useGeneration';
import { useCreateMock } from '../hooks/useMocks';

type CreationMode = 'describe' | 'example' | 'pair';

const MODE_LABELS: Record<CreationMode, string> = {
  describe: 'Describe in English',
  example: 'Paste example response',
  pair: 'Request/response pair',
};

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

const EXAMPLE_PLACEHOLDER = `{
  "id": 42,
  "status": "shipped",
  "customer": { "name": "Alice Smith" }
}`;

export function NewMockPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<CreationMode>('describe');
  const [protocol, setProtocol] = useState<Exclude<MockProtocol, 'websocket'>>('rest');
  const [description, setDescription] = useState('');
  const [exampleJson, setExampleJson] = useState('');
  const [pairMethod, setPairMethod] = useState<HttpMethod>('GET');
  const [pairPath, setPairPath] = useState('');
  const [pairStatus, setPairStatus] = useState(200);
  const [pairRequestJson, setPairRequestJson] = useState('');
  const [pairResponseJson, setPairResponseJson] = useState('');
  const [draft, setDraft] = useState<GeneratedMock | null>(null);
  const [name, setName] = useState('');
  const [behavior, setBehavior] = useState<BehaviorValues>({
    latencyMs: 0,
    errorRatePercent: 0,
    recordCount: '',
  });

  const describe = useDescribeMock();
  const infer = useInferFromExample();
  const inferPair = useInferFromPair();
  const createMock = useCreateMock();
  const generation = mode === 'describe' ? describe : mode === 'example' ? infer : inferPair;

  const optionalDescription = description.trim() === '' ? undefined : description;

  const generate = async () => {
    const generated =
      mode === 'describe'
        ? await describe.mutateAsync({ protocol, description })
        : mode === 'example'
          ? await infer.mutateAsync({ exampleJson, description: optionalDescription })
          : await inferPair.mutateAsync({
              method: pairMethod,
              path: pairPath,
              requestJson: pairRequestJson.trim() === '' ? undefined : pairRequestJson,
              responseStatus: pairStatus,
              responseJson: pairResponseJson,
              description: optionalDescription,
            });
    setDraft(generated);
    setName(generated.name);
    setBehavior({
      latencyMs:
        typeof generated.config.behavior.latencyMs === 'number'
          ? generated.config.behavior.latencyMs
          : 0,
      errorRatePercent: Math.round(generated.config.behavior.errorRate * 100),
      recordCount: generated.config.recordCount ?? '',
    });
  };

  const save = async () => {
    if (!draft) return;
    const mock = await createMock.mutateAsync({
      name,
      config: {
        ...draft.config,
        recordCount: behavior.recordCount === '' ? undefined : behavior.recordCount,
        behavior: {
          latencyMs: behavior.latencyMs,
          errorRate: behavior.errorRatePercent / 100,
        },
      },
    });
    void navigate(`/mocks/${mock.id}`);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">New mock</h1>

      <Card>
        <div className="mb-4 flex gap-2">
          {(['describe', 'example', 'pair'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMode(option)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                mode === option ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {MODE_LABELS[option]}
            </button>
          ))}
        </div>

        {mode === 'describe' ? (
          <div className="mb-4">
            <FieldLabel>Protocol</FieldLabel>
            <div className="flex gap-2">
              {(['rest', 'graphql'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setProtocol(option)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${
                    protocol === option
                      ? 'border-indigo-500 bg-indigo-950 text-indigo-300'
                      : 'border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {mode === 'example' ? (
          <div className="mb-4">
            <FieldLabel>Example JSON response</FieldLabel>
            <textarea
              rows={7}
              className={`${inputClass} font-mono`}
              placeholder={EXAMPLE_PLACEHOLDER}
              value={exampleJson}
              onChange={(event) => setExampleJson(event.target.value)}
            />
          </div>
        ) : null}

        {mode === 'pair' ? (
          <>
            <div className="mb-4 flex gap-3">
              <div>
                <FieldLabel>Method</FieldLabel>
                <select
                  className={inputClass}
                  value={pairMethod}
                  onChange={(event) => setPairMethod(event.target.value as HttpMethod)}
                >
                  {HTTP_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grow">
                <FieldLabel>Request path</FieldLabel>
                <input
                  className={inputClass}
                  placeholder="/api/v1/orders/42?expand=customer"
                  value={pairPath}
                  onChange={(event) => setPairPath(event.target.value)}
                />
              </div>
              <div className="w-28 shrink-0">
                <FieldLabel>Status</FieldLabel>
                <input
                  type="number"
                  min={100}
                  max={599}
                  className={inputClass}
                  value={pairStatus}
                  onChange={(event) => setPairStatus(Number(event.target.value))}
                />
              </div>
            </div>
            <div className="mb-4">
              <FieldLabel>Request body (optional JSON)</FieldLabel>
              <textarea
                rows={3}
                className={`${inputClass} font-mono`}
                placeholder='{ "status": "shipped" }'
                value={pairRequestJson}
                onChange={(event) => setPairRequestJson(event.target.value)}
              />
            </div>
            <div className="mb-4">
              <FieldLabel>Response body (JSON)</FieldLabel>
              <textarea
                rows={7}
                className={`${inputClass} font-mono`}
                placeholder={EXAMPLE_PLACEHOLDER}
                value={pairResponseJson}
                onChange={(event) => setPairResponseJson(event.target.value)}
              />
            </div>
          </>
        ) : null}

        <div className="mb-4">
          <FieldLabel>
            {mode === 'describe' ? 'What should this endpoint return?' : 'Context (optional)'}
          </FieldLabel>
          <textarea
            rows={mode === 'describe' ? 4 : 2}
            className={inputClass}
            placeholder={
              mode === 'describe'
                ? 'e.g. a paginated list of 50 e-commerce orders, each with a customer, line items, and a status'
                : 'e.g. this is a single order from our billing API'
            }
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        <button
          type="button"
          onClick={() => void generate().catch(() => undefined)}
          disabled={
            generation.isPending ||
            (mode === 'describe'
              ? !description.trim()
              : mode === 'example'
                ? !exampleJson.trim()
                : !pairPath.trim() || !pairResponseJson.trim())
          }
          className={buttonPrimaryClass}
        >
          {generation.isPending ? 'Generating…' : draft ? 'Regenerate' : 'Generate with AI'}
        </button>
        <ErrorText>{generation.error?.message}</ErrorText>
      </Card>

      {draft ? (
        <>
          <ConfigPreview config={draft.config} />

          <Card title="Behaviour">
            <BehaviorFields values={behavior} onChange={setBehavior} />
          </Card>

          <Card title="Save">
            <FieldLabel>Mock name</FieldLabel>
            <div className="flex gap-3">
              <input
                className={inputClass}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <button
                type="button"
                onClick={() => void save().catch(() => undefined)}
                disabled={createMock.isPending || !name.trim()}
                className={`${buttonPrimaryClass} shrink-0`}
              >
                {createMock.isPending ? 'Saving…' : 'Save & get live URL'}
              </button>
              <button
                type="button"
                onClick={() => setDraft(null)}
                className={`${buttonSecondaryClass} shrink-0`}
              >
                Discard
              </button>
            </div>
            <ErrorText>{createMock.error?.message}</ErrorText>
          </Card>
        </>
      ) : null}
    </div>
  );
}
