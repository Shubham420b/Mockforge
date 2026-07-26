import { mockConfigSchema } from '@mockforge/shared';
import type { MockConfig } from '@mockforge/shared';
import { ArrowLeft, Check, ChevronRight, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { EnabledBadge, ProtocolBadge } from '../components/Badge';
import { BehaviorFields, behaviorValuesFrom, toBehaviorConfig } from '../components/BehaviorFields';
import type { BehaviorValues } from '../components/BehaviorFields';
import { Button } from '../components/Button';
import { ConfigPreview } from '../components/ConfigPreview';
import { Dialog, DialogClose, DialogContent, DialogTrigger } from '../components/Dialog';
import { FavButton } from '../components/FavButton';
import { Skeleton } from '../components/Feedback';
import { FieldError, Textarea } from '../components/Field';
import { LiveUrl } from '../components/LiveUrl';
import { PageHeader } from '../components/PageHeader';
import { Card, Section } from '../components/Surface';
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

  const { data: mock, isLoading, isError } = useMock(id);
  const updateMock = useUpdateMock(id);
  const deleteMock = useDeleteMock();
  const resetState = useResetMockState(id);

  const [behavior, setBehavior] = useState<BehaviorValues | null>(null);
  const [saved, setSaved] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [configJson, setConfigJson] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (isLoading) return <DetailSkeleton />;
  if (isError || !mock) {
    return (
      <Card className="border-danger-subtle p-6 text-sm text-danger">
        Failed to load this mock.
      </Card>
    );
  }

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
    await deleteMock.mutateAsync(mock.id);
    void navigate('/');
  };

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
        title={
          <span className="flex flex-wrap items-center gap-3">
            {mock.name}
            <ProtocolBadge protocol={config.protocol} />
            <EnabledBadge isEnabled={mock.isEnabled} />
          </span>
        }
        actions={
          <>
            <FavButton id={mock.id} className="size-9 border border-border" />
            <Button
              variant="secondary"
              onClick={() => updateMock.mutate({ isEnabled: !mock.isEnabled })}
              disabled={updateMock.isPending}
            >
              {mock.isEnabled ? 'Disable' : 'Enable'}
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-4">
        <Section title="Live URL">
          <LiveUrl url={liveUrlFor(config, mock.publicId)} />
          <ProtocolHint config={config} publicId={mock.publicId} />
        </Section>

        <Section title="Behaviour">
          <BehaviorFields
            values={behaviorValues}
            onChange={setBehavior}
            protocol={config.protocol}
          />
          <div className="mt-[18px] flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              onClick={() => void saveBehaviour().catch(() => undefined)}
              disabled={updateMock.isPending}
            >
              Save behaviour
            </Button>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
                <Check size={15} />
                Saved
              </span>
            )}
          </div>
        </Section>

        <ConfigPreview config={config} />

        <Section title="Advanced — edit config as JSON">
          <button
            type="button"
            onClick={() => setAdvancedOpen((open) => !open)}
            className="flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
          >
            <ChevronRight
              size={15}
              className="transition-transform"
              style={{ transform: advancedOpen ? 'rotate(90deg)' : 'rotate(0deg)' }}
            />
            {advancedOpen ? 'Hide editor' : 'Show editor'}
          </button>
          {advancedOpen && (
            <div className="mt-4">
              <Textarea
                className="min-h-[200px] font-mono text-[12.5px] leading-[1.65]"
                value={configJson ?? JSON.stringify(config, null, 2)}
                onChange={(e) => setConfigJson(e.target.value)}
              />
              <Button
                variant="secondary"
                className="mt-3"
                onClick={() => void saveConfigJson().catch(() => undefined)}
                disabled={updateMock.isPending}
              >
                Validate &amp; save
              </Button>
              <FieldError>{configError}</FieldError>
            </div>
          )}
        </Section>

        <Section title="Danger zone" className="border-danger-subtle">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              onClick={() =>
                resetState.mutate(undefined, {
                  onSuccess: () => flashNote('State reset — next request re-seeds the data.'),
                })
              }
              disabled={resetState.isPending}
            >
              <RefreshCw size={15} />
              Reset state
            </Button>

            <Dialog>
              <DialogTrigger asChild>
                <Button variant="danger" disabled={deleteMock.isPending}>
                  <Trash2 size={15} />
                  Delete mock
                </Button>
              </DialogTrigger>
              <DialogContent
                title="Delete this mock?"
                description={`"${mock.name}" and its live URL will be permanently removed. This can't be undone.`}
              >
                <div className="flex justify-end gap-2.5">
                  <DialogClose asChild>
                    <Button variant="ghost">Cancel</Button>
                  </DialogClose>
                  <Button
                    variant="danger"
                    onClick={() => void removeMock().catch(() => undefined)}
                    disabled={deleteMock.isPending}
                  >
                    Delete
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            {note && <span className="text-sm font-medium text-success">{note}</span>}
          </div>
        </Section>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div>
      <Skeleton className="mb-2 h-4 w-16" />
      <Skeleton className="mb-6 h-8 w-72" />
      <div className="flex flex-col gap-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-48 w-full" />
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
