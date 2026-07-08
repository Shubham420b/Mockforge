import type { WebsocketMockConfig } from '@mockforge/shared';

import { generateRecords } from '../data/generator';
import { createRng } from '../data/rng';
import { gateMockRequest } from '../mock-gate';
import type { MockConfigReader } from '../mock-gate';
import { MockEndpointNotFoundError } from '../runtime.errors';
import type { MockStateStore } from '../state/mock-state-store';

/** The narrow socket surface the engine streams to (ws.WebSocket satisfies it). */
export interface StreamSocket {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: 'close', listener: () => void): void;
}

const WEBSOCKET_OPEN = 1;
/** Connections are capped so an abandoned client can't stream forever. */
const DEFAULT_MAX_CONNECTION_MS = 15 * 60 * 1000;
const STREAM_ENDED_CLOSE_CODE = 1000;

interface EngineOptions {
  /** Injectable for deterministic error-injection and latency tests. */
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
  maxConnectionMs?: number;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class WebsocketRuntimeEngine {
  private readonly random: () => number;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly maxConnectionMs: number;
  /** Varies the deterministic RNG so concurrent clients see different events. */
  private connectionCounter = 0;

  constructor(
    private readonly reader: MockConfigReader,
    private readonly store: MockStateStore,
    options: EngineOptions = {},
  ) {
    this.random = options.random ?? Math.random;
    this.sleep = options.sleep ?? defaultSleep;
    this.maxConnectionMs = options.maxConnectionMs ?? DEFAULT_MAX_CONNECTION_MS;
  }

  /**
   * Gate the upgrade request like any other runtime request (FR-4.1): 404 for
   * unknown/disabled/wrong-protocol, latency delays the handshake, and the
   * error rate is rolled once per connection — a failed roll rejects it.
   */
  async open(publicId: string): Promise<WebsocketMockConfig> {
    const { config } = await gateMockRequest(this.reader, this.store, publicId, 'websocket', {
      random: this.random,
      sleep: this.sleep,
    });
    if (config.protocol !== 'websocket') {
      throw new MockEndpointNotFoundError();
    }
    return config;
  }

  /**
   * FR-4.2: send one locally generated event immediately, then one every
   * intervalMs until the client disconnects or the connection cap is hit.
   * The config is read once at connect; edits apply on reconnect.
   */
  stream(socket: StreamSocket, config: WebsocketMockConfig, publicId: string): void {
    const rng = createRng(`${publicId}:${this.connectionCounter++}`);

    const sendEvent = (): void => {
      if (socket.readyState !== WEBSOCKET_OPEN) {
        return;
      }
      const [event] = generateRecords(config, 1, rng);
      socket.send(JSON.stringify(event));
    };

    sendEvent();
    const interval = setInterval(sendEvent, config.stream.intervalMs);
    const cap = setTimeout(() => {
      socket.close(STREAM_ENDED_CLOSE_CODE, 'mock stream ended — reconnect to resume');
    }, this.maxConnectionMs);

    socket.on('close', () => {
      clearInterval(interval);
      clearTimeout(cap);
    });
  }
}
