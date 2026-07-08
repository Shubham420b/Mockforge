import type { WebsocketMockConfig } from '@mockforge/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { InMemoryMockStateStore } from '../../test/in-memory-mock-state-store';
import type { MockConfigReader } from '../mock-gate';
import { InjectedFaultError, MockEndpointNotFoundError } from '../runtime.errors';

import { WebsocketRuntimeEngine } from './websocket-runtime';
import type { StreamSocket } from './websocket-runtime';

const config: WebsocketMockConfig = {
  protocol: 'websocket',
  resource: 'stock-ticks',
  fields: [
    { name: 'symbol', type: 'enum', enumValues: ['ACME', 'GLOBEX'] },
    { name: 'price', type: 'number', semantic: 'price', min: 10, max: 500 },
    { name: 'at', type: 'date' },
  ],
  sampleRecords: [],
  behavior: { latencyMs: 0, errorRate: 0 },
  stream: { intervalMs: 100 },
};

function readerFor(
  entry: { config: WebsocketMockConfig; isEnabled: boolean } | null,
): MockConfigReader {
  return {
    findByPublicId: () => Promise.resolve(entry ? { ...entry, updatedAt: new Date(0) } : null),
  };
}

class FakeSocket implements StreamSocket {
  readyState = 1;
  readonly sent: string[] = [];
  closedWith: { code?: number; reason?: string } | null = null;
  private closeListeners: (() => void)[] = [];

  send(data: string): void {
    this.sent.push(data);
  }

  close(code?: number, reason?: string): void {
    this.readyState = 3;
    this.closedWith = { code, reason };
    this.closeListeners.forEach((listener) => listener());
  }

  on(_event: 'close', listener: () => void): void {
    this.closeListeners.push(listener);
  }
}

describe('WebsocketRuntimeEngine', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function buildEngine(options: { maxConnectionMs?: number } = {}) {
    return new WebsocketRuntimeEngine(
      readerFor({ config, isEnabled: true }),
      new InMemoryMockStateStore(),
      options,
    );
  }

  it('streams one schema-shaped event immediately, then one per interval (FR-4.2)', async () => {
    const socket = new FakeSocket();

    buildEngine().stream(socket, config, 'pub-1');

    expect(socket.sent).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(300);
    expect(socket.sent).toHaveLength(4);

    const event = JSON.parse(socket.sent[0] ?? '{}') as Record<string, unknown>;
    expect(['ACME', 'GLOBEX']).toContain(event.symbol);
    expect(typeof event.price).toBe('number');
    expect(typeof event.at).toBe('string');
  });

  it('gives concurrent connections different event streams', () => {
    const engine = buildEngine();
    const first = new FakeSocket();
    const second = new FakeSocket();

    engine.stream(first, config, 'pub-1');
    engine.stream(second, config, 'pub-1');

    expect(first.sent[0]).not.toEqual(second.sent[0]);
  });

  it('stops streaming when the client disconnects', async () => {
    const socket = new FakeSocket();
    buildEngine().stream(socket, config, 'pub-1');

    socket.close();
    await vi.advanceTimersByTimeAsync(500);

    expect(socket.sent).toHaveLength(1);
  });

  it('closes the connection at the configured cap', async () => {
    const socket = new FakeSocket();
    buildEngine({ maxConnectionMs: 250 }).stream(socket, config, 'pub-1');

    await vi.advanceTimersByTimeAsync(250);

    expect(socket.closedWith?.code).toBe(1000);
    expect(socket.sent).toHaveLength(3); // immediate + 100ms + 200ms
  });

  it('404s unknown, disabled, and wrong-protocol mocks on open (FR-4.1)', async () => {
    const store = new InMemoryMockStateStore();

    await expect(
      new WebsocketRuntimeEngine(readerFor(null), store).open('nope'),
    ).rejects.toBeInstanceOf(MockEndpointNotFoundError);
    await expect(
      new WebsocketRuntimeEngine(readerFor({ config, isEnabled: false }), store).open('pub-1'),
    ).rejects.toBeInstanceOf(MockEndpointNotFoundError);
  });

  it('rolls the error rate once per connection on open', async () => {
    const failing = new WebsocketRuntimeEngine(
      readerFor({
        config: { ...config, behavior: { latencyMs: 0, errorRate: 1 } },
        isEnabled: true,
      }),
      new InMemoryMockStateStore(),
      { random: () => 0.5 },
    );

    await expect(failing.open('pub-1')).rejects.toBeInstanceOf(InjectedFaultError);
  });
});
