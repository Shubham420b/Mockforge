import { mockConfigSchema } from '@mockforge/shared';
import type { MockConfig } from '@mockforge/shared';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { BehaviorFields, behaviorValuesFrom, toBehaviorConfig } from '../components/BehaviorFields';
import type { BehaviorValues } from '../components/BehaviorFields';
import { ConfigPreview } from '../components/ConfigPreview';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RefreshIcon,
  TrashIcon,
} from '../components/icons';
import { LiveUrl } from '../components/LiveUrl';
import {
  buttonDangerClass,
  buttonSecondaryClass,
  Card,
  EnabledBadge,
  ErrorText,
  inputClass,
  ProtocolBadge,
} from '../components/ui';
import { useDeleteMock, useMock, useResetMockState, useUpdateMock } from '../hooks/useMocks';
import { liveGraphqlUrl, liveMockUrl, liveWebsocketUrl } from '../lib/api';

function liveUrlFor(config: MockConfig, publicId: string): string {
  if (config.protocol === 'graphql') return liveGraphqlUrl(publicId);
  if (config.protocol === 'websocket') return liveWebsocketUrl(publicId);
  return liveMockUrl(publicId, config.resource);
}

export function MockDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const { data: mock, isLoading, error } = useMock(id);
  const updateMock = useUpdateMock(id);
  const deleteMock = useDeleteMock();
  const resetState = useResetMockState(id);

  const [behavior, setBehavior] = useState<BehaviorValues | null>(null);
  const [saved, setSaved] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [configJson, setConfigJson] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (isLoading) return <p className="text-muted">Loading…</p>;
  if (error || !mock) return <p className="text-danger">Failed to load this mock.</p>;

  const config = mock.config;
  const behaviorValues: BehaviorValues = behavior ?? {
    ...behaviorValuesFrom(config.behavior),
    recordCount: config.recordCount ?? '',
  };

  const flashNote = (message: string) => {
    setNote(message);
    setTimeout(() => setNote(null), 2500);
  };

  const saveBehaviour = async () => {
    await updateMock.mutateAsync({
      config: {
        ...config,
        recordCount: behaviorValues.recordCount === '' ? undefined : behaviorValues.recordCount,
        behavior: toBehaviorConfig(behaviorValues),
      },
    });
    setBehavior(null);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const saveConfigJson = async () => {
    const text = configJson ?? JSON.stringify(config, null, 2);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setConfigError('Not valid JSON');
      return;
    }
    const result = mockConfigSchema.safeParse(parsed);
    if (!result.success) {
      setConfigError(
        result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
      );
      return;
    }
    setConfigError(null);
    await updateMock.mutateAsync({ config: result.data });
    setConfigJson(null);
    setAdvancedOpen(false);
    flashNote('Config saved — runtime state re-seeded.');
  };

  const removeMock = async () => {
    if (!window.confirm(`Delete "${mock.name}" and its live URL permanently?`)) return;
    await deleteMock.mutateAsync(mock.id);
    void navigate('/');
  };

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

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{mock.name}</h1>
        <ProtocolBadge protocol={config.protocol} />
        <EnabledBadge isEnabled={mock.isEnabled} />
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => updateMock.mutate({ isEnabled: !mock.isEnabled })}
          disabled={updateMock.isPending}
          className={buttonSecondaryClass}
        >
          {mock.isEnabled ? 'Disable' : 'Enable'}
        </button>
      </div>

      <div className="flex flex-col gap-4">
        <Card title="Live URL">
          <LiveUrl url={liveUrlFor(config, mock.publicId)} />
          <ProtocolHint config={config} publicId={mock.publicId} />
        </Card>

        <Card title="Behaviour">
          <BehaviorFields
            values={behaviorValues}
            onChange={setBehavior}
            protocol={config.protocol}
          />
          <div className="mt-[18px] flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void saveBehaviour().catch(() => undefined)}
              disabled={updateMock.isPending}
              className={buttonSecondaryClass}
            >
              Save behaviour
            </button>
            {saved ? (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-success">
                <CheckIcon size={15} />
                Saved
              </span>
            ) : null}
          </div>
        </Card>

        <ConfigPreview config={config} />

        <section className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow)] sm:p-[22px]">
          <button
            type="button"
            onClick={() => setAdvancedOpen((open) => !open)}
            className="flex w-full items-center gap-2 bg-transparent p-0 text-xs font-semibold uppercase tracking-[0.08em] text-faint"
          >
            <ChevronRightIcon
              size={14}
              className="transition-transform"
              style={{ transform: advancedOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}
            />
            Advanced — edit config as JSON
          </button>
          {advancedOpen ? (
            <div className="mt-4">
              <textarea
                className={`${inputClass} min-h-[180px] resize-y font-mono text-[12.5px] leading-[1.65]`}
                value={configJson ?? JSON.stringify(config, null, 2)}
                onChange={(e) => setConfigJson(e.target.value)}
              />
              <button
                type="button"
                onClick={() => void saveConfigJson().catch(() => undefined)}
                disabled={updateMock.isPending}
                className={`${buttonSecondaryClass} mt-3`}
              >
                Validate &amp; save
              </button>
              <ErrorText>{configError}</ErrorText>
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-danger-subtle bg-surface p-5 shadow-[var(--shadow)] sm:p-[22px]">
          <h2 className="mb-3.5 text-xs font-semibold uppercase tracking-[0.08em] text-danger">
            Danger zone
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                resetState.mutate(undefined, {
                  onSuccess: () => flashNote('State reset — next request re-seeds the data.'),
                })
              }
              disabled={resetState.isPending}
              className={buttonSecondaryClass}
            >
              <RefreshIcon size={15} />
              Reset state
            </button>
            <button
              type="button"
              onClick={() => void removeMock().catch(() => undefined)}
              disabled={deleteMock.isPending}
              className={buttonDangerClass}
            >
              <TrashIcon size={15} />
              Delete mock
            </button>
            {note ? <span className="text-[13px] font-medium text-success">{note}</span> : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function ProtocolHint({ config, publicId }: { config: MockConfig; publicId: string }) {
  const base = 'mt-2.5 text-[12.5px] text-faint';
  if (config.protocol === 'graphql') {
    return (
      <p className={base}>
        POST queries/mutations here, or open the interactive{' '}
        <a
          href={liveGraphqlUrl(publicId)}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary-strong hover:underline"
        >
          GraphiQL explorer
        </a>
        .
      </p>
    );
  }
  if (config.protocol === 'websocket') {
    return (
      <p className={base}>
        Connect with{' '}
        <code className="font-mono text-muted">wscat -c {liveWebsocketUrl(publicId)}</code>
      </p>
    );
  }
  return (
    <p className={base}>
      Supports GET, POST, PUT, PATCH, DELETE. Append <code className="font-mono">/:id</code> for a
      single record.
    </p>
  );
}
