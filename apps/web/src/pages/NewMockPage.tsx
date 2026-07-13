import type { GeneratedMock, HttpMethod, MockProtocol } from '@mockforge/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { BehaviorFields, behaviorValuesFrom, toBehaviorConfig } from '../components/BehaviorFields';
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
import {
  useDescribeMock,
  useGenerateFromDatabase,
  useInferFromExample,
  useInferFromPair,
} from '../hooks/useGeneration';
import { useCreateMock } from '../hooks/useMocks';

type CreationMode = 'describe' | 'example' | 'pair' | 'database';

const MODE_LABELS: Record<CreationMode, string> = {
  describe: 'Describe in English',
  example: 'Paste example response',
  pair: 'Request/response pair',
  database: 'From database',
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
  const [protocol, setProtocol] = useState<MockProtocol>('rest');
  const [description, setDescription] = useState('');
  const [exampleJson, setExampleJson] = useState('');
  const [pairMethod, setPairMethod] = useState<HttpMethod>('GET');
  const [pairPath, setPairPath] = useState('');
  const [pairStatus, setPairStatus] = useState(200);
  const [pairRequestJson, setPairRequestJson] = useState('');
  const [pairResponseJson, setPairResponseJson] = useState('');
  const [connectionString, setConnectionString] = useState('');
  const [requirement, setRequirement] = useState('');
  const [draft, setDraft] = useState<GeneratedMock | null>(null);
  const [name, setName] = useState('');
  const [behavior, setBehavior] = useState<BehaviorValues>({
    latencyMs: 0,
    errorRatePercent: 0,
    recordCount: '',
    rateLimitMaxRequests: '',
    rateLimitWindowSeconds: '',
  });

  const describe = useDescribeMock();
  const infer = useInferFromExample();
  const inferPair = useInferFromPair();
  const fromDatabase = useGenerateFromDatabase();
  const createMock = useCreateMock();
  const generation =
    mode === 'describe'
      ? describe
      : mode === 'example'
        ? infer
        : mode === 'pair'
          ? inferPair
          : fromDatabase;

  const optionalDescription = description.trim() === '' ? undefined : description;

  const generate = async () => {
    const generated =
      mode === 'describe'
        ? await describe.mutateAsync({ protocol, description })
        : mode === 'example'
          ? await infer.mutateAsync({ exampleJson, description: optionalDescription })
          : mode === 'pair'
            ? await inferPair.mutateAsync({
                method: pairMethod,
                path: pairPath,
                requestJson: pairRequestJson.trim() === '' ? undefined : pairRequestJson,
                responseStatus: pairStatus,
                responseJson: pairResponseJson,
                description: optionalDescription,
              })
            : await fromDatabase.mutateAsync({ connectionString, requirement, protocol });
    setDraft(generated);
    setName(generated.name);
    setBehavior({
      ...behaviorValuesFrom(generated.config.behavior),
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
        behavior: toBehaviorConfig(behavior),
      },
    });
    void navigate(`/mocks/${mock.id}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">New mock</h1>
        <p className="mt-1 text-sm text-muted">
          Generate a live mock API from a description, an example, a request/response pair, or your
          database.
        </p>
      </div>

      <Card>
        <div className="mb-4 flex gap-2">
          {(['describe', 'example', 'pair', 'database'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMode(option)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === option
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted hover:bg-surface-2 hover:text-foreground'
              }`}
            >
              {MODE_LABELS[option]}
            </button>
          ))}
        </div>

        {mode === 'describe' || mode === 'database' ? (
          <div className="mb-4">
            <FieldLabel>Protocol</FieldLabel>
            <div className="flex gap-2">
              {(['rest', 'graphql', 'websocket'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setProtocol(option)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-colors ${
                    protocol === option
                      ? 'border-primary bg-primary-subtle text-primary-strong'
                      : 'border-border text-muted hover:bg-surface-2 hover:text-foreground'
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

        {mode === 'database' ? (
          <>
            <div className="mb-4">
              <FieldLabel>Database connection string</FieldLabel>
              <input
                type="password"
                className={`${inputClass} font-mono`}
                placeholder="postgresql://user:password@host:5432/dbname"
                value={connectionString}
                onChange={(event) => setConnectionString(event.target.value)}
              />
              <p className="mt-1 text-xs text-faint">
                Read-only — used once to introspect the schema, never stored.
              </p>
            </div>
            <div className="mb-4">
              <FieldLabel>What endpoint do you need?</FieldLabel>
              <textarea
                rows={3}
                className={inputClass}
                placeholder="e.g. tasks for a given project, each with its assignee and labels"
                value={requirement}
                onChange={(event) => setRequirement(event.target.value)}
              />
            </div>
          </>
        ) : (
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
        )}

        <button
          type="button"
          onClick={() => void generate().catch(() => undefined)}
          disabled={
            generation.isPending ||
            (mode === 'describe'
              ? !description.trim()
              : mode === 'example'
                ? !exampleJson.trim()
                : mode === 'pair'
                  ? !pairPath.trim() || !pairResponseJson.trim()
                  : !connectionString.trim() || !requirement.trim())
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
            <BehaviorFields
              values={behavior}
              onChange={setBehavior}
              protocol={draft.config.protocol}
            />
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
