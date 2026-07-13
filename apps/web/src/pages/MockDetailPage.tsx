import { mockConfigSchema } from '@mockforge/shared';
import type { MockDetail } from '@mockforge/shared';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';

import { BehaviorFields, behaviorValuesFrom, toBehaviorConfig } from '../components/BehaviorFields';
import type { BehaviorValues } from '../components/BehaviorFields';
import { ConfigPreview } from '../components/ConfigPreview';
import { LiveUrl } from '../components/LiveUrl';
import {
  buttonDangerClass,
  buttonPrimaryClass,
  buttonSecondaryClass,
  Card,
  EnabledBadge,
  ErrorText,
  inputClass,
  ProtocolBadge,
} from '../components/ui';
import { useDeleteMock, useMock, useResetMockState, useUpdateMock } from '../hooks/useMocks';
import { liveGraphqlUrl, liveMockUrl, liveWebsocketUrl } from '../lib/api';

function behaviorFromMock(mock: MockDetail): BehaviorValues {
  return {
    ...behaviorValuesFrom(mock.config.behavior),
    recordCount: mock.config.recordCount ?? '',
  };
}

export function MockDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();

  const { data: mock, isLoading, error } = useMock(id);
  const updateMock = useUpdateMock(id);
  const deleteMock = useDeleteMock();
  const resetState = useResetMockState(id);

  const [behavior, setBehavior] = useState<BehaviorValues | null>(null);
  const [configJson, setConfigJson] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  if (isLoading) return <p className="text-muted">Loading…</p>;
  if (error || !mock) {
    return <p className="text-danger">Failed to load mock: {error?.message ?? 'not found'}</p>;
  }

  const behaviorValues = behavior ?? behaviorFromMock(mock);

  const saveBehavior = async () => {
    setStatusNote(null);
    await updateMock.mutateAsync({
      config: {
        ...mock.config,
        recordCount: behaviorValues.recordCount === '' ? undefined : behaviorValues.recordCount,
        behavior: toBehaviorConfig(behaviorValues),
      },
    });
    setBehavior(null);
    setStatusNote('Behaviour saved — runtime state was re-seeded.');
  };

  const toggleEnabled = async () => {
    setStatusNote(null);
    await updateMock.mutateAsync({ isEnabled: !mock.isEnabled });
  };

  const saveConfigJson = async () => {
    if (configJson === null) return;
    setConfigError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(configJson);
    } catch {
      setConfigError('Not valid JSON');
      return;
    }
    const result = mockConfigSchema.safeParse(parsed);
    if (!result.success) {
      setConfigError(
        result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
      );
      return;
    }
    await updateMock.mutateAsync({ config: result.data });
    setConfigJson(null);
    setStatusNote('Config saved — runtime state was re-seeded.');
  };

  const removeMock = async () => {
    if (!window.confirm(`Delete "${mock.name}" and its live URL permanently?`)) return;
    await deleteMock.mutateAsync(mock.id);
    void navigate('/');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{mock.name}</h1>
        <ProtocolBadge protocol={mock.protocol} />
        <EnabledBadge isEnabled={mock.isEnabled} />
        <button
          type="button"
          onClick={() => void toggleEnabled().catch(() => undefined)}
          disabled={updateMock.isPending}
          className={`${buttonSecondaryClass} ml-auto`}
        >
          {mock.isEnabled ? 'Disable' : 'Enable'}
        </button>
      </div>

      <Card title="Live URL">
        <LiveUrl
          url={
            mock.config.protocol === 'graphql'
              ? liveGraphqlUrl(mock.publicId)
              : mock.config.protocol === 'websocket'
                ? liveWebsocketUrl(mock.publicId)
                : liveMockUrl(mock.publicId, mock.config.resource)
          }
        />
        {mock.config.protocol === 'graphql' ? (
          <p className="mt-3 text-xs text-faint">
            POST queries and mutations to this endpoint, or{' '}
            <a
              href={liveGraphqlUrl(mock.publicId)}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-primary-strong hover:underline"
            >
              open GraphiQL
            </a>{' '}
            to explore the schema interactively. Mutations persist for this mock.
          </p>
        ) : mock.config.protocol === 'websocket' ? (
          <p className="mt-3 text-xs text-faint">
            Connect any WebSocket client to receive a generated event every{' '}
            {mock.config.stream.intervalMs}ms. Try it:{' '}
            <code className="text-muted">npx wscat -c {liveWebsocketUrl(mock.publicId)}</code>
          </p>
        ) : (
          <p className="mt-3 text-xs text-faint">
            Full CRUD is live: GET (with ?limit, ?offset, ?sort, ?field=value), POST, and
            GET/PUT/PATCH/DELETE with /:id. Writes persist for this mock.
          </p>
        )}
      </Card>

      <Card title="Behaviour">
        <BehaviorFields
          values={behaviorValues}
          onChange={setBehavior}
          protocol={mock.config.protocol}
        />
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void saveBehavior().catch(() => undefined)}
            disabled={updateMock.isPending || behavior === null}
            className={buttonPrimaryClass}
          >
            {updateMock.isPending ? 'Saving…' : 'Save behaviour'}
          </button>
          {statusNote ? <span className="text-sm text-success">{statusNote}</span> : null}
        </div>
        <ErrorText>{updateMock.error?.message}</ErrorText>
      </Card>

      <ConfigPreview config={mock.config} />

      <Card title="Advanced — edit config as JSON">
        {configJson === null ? (
          <button
            type="button"
            onClick={() => setConfigJson(JSON.stringify(mock.config, null, 2))}
            className={buttonSecondaryClass}
          >
            Open editor
          </button>
        ) : (
          <div className="space-y-3">
            <textarea
              rows={16}
              className={`${inputClass} font-mono text-xs`}
              value={configJson}
              onChange={(event) => setConfigJson(event.target.value)}
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => void saveConfigJson().catch(() => undefined)}
                disabled={updateMock.isPending}
                className={buttonPrimaryClass}
              >
                Validate & save
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfigJson(null);
                  setConfigError(null);
                }}
                className={buttonSecondaryClass}
              >
                Cancel
              </button>
            </div>
            <ErrorText>{configError}</ErrorText>
          </div>
        )}
      </Card>

      <Card title="Danger zone">
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => {
              setStatusNote(null);
              void resetState
                .mutateAsync()
                .then(() => setStatusNote('State reset — next request re-seeds the data.'))
                .catch(() => undefined);
            }}
            disabled={resetState.isPending}
            className={buttonSecondaryClass}
          >
            Reset state
          </button>
          <button
            type="button"
            onClick={() => void removeMock().catch(() => undefined)}
            disabled={deleteMock.isPending}
            className={buttonDangerClass}
          >
            Delete mock
          </button>
        </div>
      </Card>
    </div>
  );
}
