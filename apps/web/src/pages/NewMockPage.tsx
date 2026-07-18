import type { GeneratedMock, HttpMethod, MockProtocol } from '@mockforge/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';

import { ConfigPreview } from '../components/ConfigPreview';
import { ChevronLeftIcon, SparkleIcon } from '../components/icons';
import {
  buttonGhostClass,
  buttonPrimaryClass,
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

type Tab = 'describe' | 'paste' | 'pair' | 'database';

const TABS: { id: Tab; label: string }[] = [
  { id: 'describe', label: 'Describe in English' },
  { id: 'paste', label: 'Paste example response' },
  { id: 'pair', label: 'Request/response pair' },
  { id: 'database', label: 'From database' },
];

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const monoInput = `${inputClass} font-mono`;

function tabClass(active: boolean): string {
  return `rounded-lg px-3.5 py-2 text-[13px] font-medium transition-colors ${
    active
      ? 'bg-primary text-primary-foreground'
      : 'bg-transparent text-muted hover:bg-surface-2 hover:text-foreground'
  }`;
}

function protocolClass(active: boolean): string {
  return `rounded-lg border px-4 py-2 text-[13px] font-semibold tracking-[0.02em] uppercase transition-colors ${
    active
      ? 'border-primary bg-primary-subtle text-primary-strong'
      : 'border-border bg-transparent text-muted hover:bg-surface-2 hover:text-foreground'
  }`;
}

export function NewMockPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('describe');
  const [protocol, setProtocol] = useState<MockProtocol>('rest');

  const [description, setDescription] = useState('');
  const [exampleJson, setExampleJson] = useState('');
  const [pasteContext, setPasteContext] = useState('');
  const [pairMethod, setPairMethod] = useState<HttpMethod>('GET');
  const [pairPath, setPairPath] = useState('/users/:id');
  const [pairStatus, setPairStatus] = useState(200);
  const [pairRequestJson, setPairRequestJson] = useState('');
  const [pairResponseJson, setPairResponseJson] = useState('');
  const [pairContext, setPairContext] = useState('');
  const [connectionString, setConnectionString] = useState('');
  const [requirement, setRequirement] = useState('');

  const [draft, setDraft] = useState<GeneratedMock | null>(null);
  const [name, setName] = useState('');

  const describe = useDescribeMock();
  const infer = useInferFromExample();
  const pair = useInferFromPair();
  const fromDb = useGenerateFromDatabase();
  const create = useCreateMock();
  const generation =
    tab === 'describe' ? describe : tab === 'paste' ? infer : tab === 'pair' ? pair : fromDb;

  // WebSocket-from-database isn't supported by the generator yet, so the DB tab
  // only offers REST and GraphQL (both map cleanly from a schema).
  const availableProtocols: MockProtocol[] =
    tab === 'database' ? ['rest', 'graphql'] : ['rest', 'graphql', 'websocket'];
  const showProtocol = tab === 'describe' || tab === 'database';

  const chooseTab = (next: Tab) => {
    setTab(next);
    setDraft(null);
    if (next === 'database' && protocol === 'websocket') setProtocol('rest');
  };
  const chooseProtocol = (next: MockProtocol) => {
    setProtocol(next);
    setDraft(null);
  };

  const generate = async () => {
    let result: GeneratedMock;
    if (tab === 'describe') {
      result = await describe.mutateAsync({ protocol, description });
    } else if (tab === 'paste') {
      result = await infer.mutateAsync({
        exampleJson,
        description: pasteContext.trim() || undefined,
      });
    } else if (tab === 'pair') {
      result = await pair.mutateAsync({
        method: pairMethod,
        path: pairPath,
        requestJson: pairRequestJson.trim() || undefined,
        responseStatus: pairStatus,
        responseJson: pairResponseJson,
        description: pairContext.trim() || undefined,
      });
    } else {
      result = await fromDb.mutateAsync({ connectionString, requirement, protocol });
    }
    setDraft(result);
    setName(result.name);
  };

  const save = async () => {
    if (!draft) return;
    const mock = await create.mutateAsync({ name, config: draft.config });
    void navigate(`/mocks/${mock.id}`);
  };

  const canGenerate =
    tab === 'describe'
      ? description.trim() !== ''
      : tab === 'paste'
        ? exampleJson.trim() !== ''
        : tab === 'pair'
          ? pairPath.trim() !== '' && pairResponseJson.trim() !== ''
          : connectionString.trim() !== '' && requirement.trim() !== '';

  return (
    <div>
      <button
        type="button"
        onClick={() => void navigate('/')}
        className="mb-3 inline-flex items-center gap-1.5 bg-transparent py-1 text-[13px] font-medium text-muted transition-colors hover:text-foreground"
      >
        <ChevronLeftIcon size={15} />
        Your mocks
      </button>
      <h1 className="text-2xl font-bold tracking-tight">New mock</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Describe what you need — MockForge builds a live API.
      </p>

      <Card>
        <div className="mb-[22px] flex flex-wrap gap-1.5 border-b border-border pb-5">
          {TABS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => chooseTab(option.id)}
              className={tabClass(tab === option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {showProtocol ? (
          <div className="mb-5">
            <FieldLabel>Protocol</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {availableProtocols.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => chooseProtocol(option)}
                  className={protocolClass(protocol === option)}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {tab === 'describe' ? (
          <div className="mb-5">
            <FieldLabel>Description</FieldLabel>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`${inputClass} min-h-[110px] resize-y leading-relaxed`}
              placeholder="e.g. A REST API for a team task manager. Each task has a title, status (todo, doing, done), a due date, and an assignee with a name and email."
            />
          </div>
        ) : null}

        {tab === 'paste' ? (
          <>
            <div className="mb-4">
              <FieldLabel>Example response (JSON)</FieldLabel>
              <textarea
                value={exampleJson}
                onChange={(e) => setExampleJson(e.target.value)}
                className={`${monoInput} min-h-[140px] resize-y text-[13px] leading-relaxed`}
                placeholder='[{ "id": 1, "name": "Ada Lovelace", "role": "admin", "active": true }]'
              />
            </div>
            <ContextField
              value={pasteContext}
              onChange={setPasteContext}
              placeholder="e.g. This is a single order from our billing API."
            />
          </>
        ) : null}

        {tab === 'pair' ? (
          <>
            <div className="mb-4 flex flex-wrap gap-3">
              <div className="w-[120px]">
                <FieldLabel>Method</FieldLabel>
                <select
                  className={inputClass}
                  value={pairMethod}
                  onChange={(e) => setPairMethod(e.target.value as HttpMethod)}
                >
                  {HTTP_METHODS.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </div>
              <div className="min-w-[180px] flex-1">
                <FieldLabel>Path</FieldLabel>
                <input
                  className={monoInput}
                  value={pairPath}
                  onChange={(e) => setPairPath(e.target.value)}
                />
              </div>
              <div className="w-[110px]">
                <FieldLabel>Status</FieldLabel>
                <input
                  type="number"
                  className={monoInput}
                  value={pairStatus}
                  onChange={(e) => setPairStatus(Number(e.target.value) || 0)}
                />
              </div>
            </div>
            <div className="mb-4">
              <FieldLabel>Request body</FieldLabel>
              <textarea
                value={pairRequestJson}
                onChange={(e) => setPairRequestJson(e.target.value)}
                className={`${monoInput} min-h-[80px] resize-y text-[13px]`}
                placeholder="{}"
              />
            </div>
            <div className="mb-4">
              <FieldLabel>Response body</FieldLabel>
              <textarea
                value={pairResponseJson}
                onChange={(e) => setPairResponseJson(e.target.value)}
                className={`${monoInput} min-h-[100px] resize-y text-[13px]`}
                placeholder='{ "id": 42, "name": "Grace Hopper" }'
              />
            </div>
            <ContextField
              value={pairContext}
              onChange={setPairContext}
              placeholder="e.g. This pairs a lookup with a 404 for unknown ids."
            />
          </>
        ) : null}

        {tab === 'database' ? (
          <>
            <div className="mb-4">
              <FieldLabel>Connection string</FieldLabel>
              <input
                type="password"
                className={monoInput}
                value={connectionString}
                onChange={(e) => setConnectionString(e.target.value)}
                placeholder="postgres://user:pass@db.internal:5432/app"
              />
              <p className="mt-[7px] text-xs text-faint">
                Used once to introspect your schema. Connection details are not stored.
              </p>
            </div>
            <div className="mb-5">
              <FieldLabel>What should the mock return?</FieldLabel>
              <textarea
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
                className={`${inputClass} min-h-[90px] resize-y leading-relaxed`}
                placeholder="e.g. A paginated list of orders joined to their customer, most recent first."
              />
            </div>
          </>
        ) : null}

        {generation.isPending ? (
          <button type="button" disabled className={`${buttonPrimaryClass} opacity-70`}>
            <span
              className="inline-block size-3.5 rounded-full border-2 border-white/40 border-t-white"
              style={{ animation: 'mf-spin .7s linear infinite' }}
              aria-hidden="true"
            />
            Generating…
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void generate().catch(() => undefined)}
            disabled={!canGenerate}
            className={buttonPrimaryClass}
          >
            <SparkleIcon />
            {draft ? 'Regenerate' : 'Generate with AI'}
          </button>
        )}
        <ErrorText>{generation.error?.message}</ErrorText>
      </Card>

      {draft ? (
        <div className="mt-4 flex flex-col gap-4">
          <ConfigPreview config={draft.config} />
          <Card title="Save">
            <FieldLabel>Mock name</FieldLabel>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${inputClass} mb-4 max-w-[360px]`}
            />
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void save().catch(() => undefined)}
                disabled={create.isPending || name.trim() === ''}
                className={buttonPrimaryClass}
              >
                {create.isPending ? 'Saving…' : 'Save & get live URL'}
              </button>
              <button type="button" onClick={() => setDraft(null)} className={buttonGhostClass}>
                Discard
              </button>
            </div>
            <ErrorText>{create.error?.message}</ErrorText>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function ContextField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="mb-5">
      <FieldLabel>Context (optional)</FieldLabel>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} min-h-[70px] resize-y leading-relaxed`}
        placeholder={placeholder}
      />
    </div>
  );
}
