import type { GeneratedMock, MockProtocol } from '@mockforge/shared';
import { ArrowLeft, Braces, Database, Loader2, Sparkles } from 'lucide-react';
import type { ComponentType } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Button } from '../components/Button';
import { ConfigPreview } from '../components/ConfigPreview';
import { FieldError, FieldHint, Input, Label, Textarea } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { Section } from '../components/Surface';
import {
  useDescribeMock,
  useGenerateFromDatabase,
  useInferFromExample,
} from '../hooks/useGeneration';
import { useCreateMock } from '../hooks/useMocks';
import { cn } from '../lib/cn';

type Tab = 'describe' | 'paste' | 'database';

const MODES: { id: Tab; label: string; desc: string; icon: ComponentType<{ size?: number }> }[] = [
  {
    id: 'database',
    label: 'From database schema',
    desc: 'Introspect a Postgres schema',
    icon: Database,
  },
  {
    id: 'describe',
    label: 'Describe in English',
    desc: 'Plain-language description',
    icon: Sparkles,
  },
  { id: 'paste', label: 'Paste example response', desc: 'Infer from example JSON', icon: Braces },
];

export function NewMockPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('database');
  const [protocol, setProtocol] = useState<MockProtocol>('rest');

  const [description, setDescription] = useState('');
  const [exampleJson, setExampleJson] = useState('');
  const [pasteContext, setPasteContext] = useState('');
  const [connectionString, setConnectionString] = useState('');
  const [requirement, setRequirement] = useState('');

  const [draft, setDraft] = useState<GeneratedMock | null>(null);
  const [name, setName] = useState('');

  const describe = useDescribeMock();
  const infer = useInferFromExample();
  const fromDb = useGenerateFromDatabase();
  const create = useCreateMock();
  const generation = tab === 'describe' ? describe : tab === 'paste' ? infer : fromDb;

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
        : connectionString.trim() !== '' && requirement.trim() !== '';

  return (
    <div>
      <PageHeader
        breadcrumbs={
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft size={15} />
            Mocks
          </Link>
        }
        title="New mock"
        subtitle="Describe what you need — MockForge builds a live API."
      />

      {/* Mode picker */}
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {MODES.map(({ id, label, desc, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => chooseTab(id)}
              className={cn(
                'flex items-start gap-3 rounded-xl border p-4 text-left transition-colors',
                active
                  ? 'border-primary bg-primary-subtle'
                  : 'border-border bg-surface hover:border-border-strong hover:bg-surface-2',
              )}
            >
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-lg',
                  active ? 'bg-primary text-primary-foreground' : 'bg-surface-2 text-muted',
                )}
              >
                <Icon size={17} />
              </span>
              <span className="min-w-0">
                <span
                  className={cn(
                    'block text-sm font-semibold',
                    active ? 'text-primary-strong' : 'text-foreground',
                  )}
                >
                  {label}
                </span>
                <span className="mt-0.5 block text-xs text-muted">{desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      <Section title="Configure">
        {showProtocol && (
          <div className="mb-5">
            <Label>Protocol</Label>
            <SegmentedControl
              value={protocol}
              onChange={chooseProtocol}
              ariaLabel="Protocol"
              options={availableProtocols.map((p) => ({ value: p, label: p.toUpperCase() }))}
            />
          </div>
        )}

        {tab === 'describe' && (
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[120px]"
              placeholder="e.g. A REST API for a team task manager. Each task has a title, status (todo, doing, done), a due date, and an assignee with a name and email."
            />
          </div>
        )}

        {tab === 'paste' && (
          <>
            <div className="mb-4">
              <Label htmlFor="example">Example response (JSON)</Label>
              <Textarea
                id="example"
                value={exampleJson}
                onChange={(e) => setExampleJson(e.target.value)}
                className="min-h-[150px] font-mono"
                placeholder={
                  '[{ "id": 1, "name": "Ada Lovelace", "role": "admin", "active": true }]'
                }
              />
            </div>
            <ContextField
              value={pasteContext}
              onChange={setPasteContext}
              placeholder="e.g. This is a single order from our billing API."
            />
          </>
        )}

        {tab === 'database' && (
          <>
            <div className="mb-4">
              <Label htmlFor="connection">Connection string</Label>
              <Input
                id="connection"
                type="password"
                className="font-mono"
                value={connectionString}
                onChange={(e) => setConnectionString(e.target.value)}
                placeholder="postgres://user:pass@db.internal:5432/app"
              />
              <FieldHint>
                Used once to introspect your schema. Connection details are not stored.
              </FieldHint>
            </div>
            <div>
              <Label htmlFor="requirement">What should the mock return?</Label>
              <Textarea
                id="requirement"
                value={requirement}
                onChange={(e) => setRequirement(e.target.value)}
                className="min-h-[96px]"
                placeholder="e.g. A paginated list of orders joined to their customer, most recent first."
              />
            </div>
          </>
        )}

        <div className="mt-5">
          <Button
            onClick={() => void generate().catch(() => undefined)}
            disabled={!canGenerate || generation.isPending}
          >
            {generation.isPending ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Generating…
              </>
            ) : (
              <>
                <Sparkles size={16} />
                {draft ? 'Regenerate' : 'Generate with AI'}
              </>
            )}
          </Button>
          <FieldError>{generation.error?.message}</FieldError>
        </div>
      </Section>

      {draft && (
        <div className="mt-4 flex flex-col gap-4">
          <ConfigPreview config={draft.config} />
          <Section title="Save">
            <Label htmlFor="mock-name">Mock name</Label>
            <Input
              id="mock-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mb-4 max-w-[360px]"
            />
            <div className="flex flex-wrap gap-2.5">
              <Button
                onClick={() => void save().catch(() => undefined)}
                disabled={create.isPending || name.trim() === ''}
              >
                {create.isPending ? 'Saving…' : 'Save & get live URL'}
              </Button>
              <Button variant="ghost" onClick={() => setDraft(null)}>
                Discard
              </Button>
            </div>
            <FieldError>{create.error?.message}</FieldError>
          </Section>
        </div>
      )}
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
    <div>
      <Label htmlFor="context">Context (optional)</Label>
      <Textarea
        id="context"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[76px]"
        placeholder={placeholder}
      />
    </div>
  );
}
