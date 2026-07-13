import type { Latency, MockConfig, MockProtocol } from '@mockforge/shared';

import { buildSeedRecords } from './data/generator';
import { createRng } from './data/rng';
import {
  InjectedFaultError,
  MockEndpointNotFoundError,
  RateLimitExceededError,
} from './runtime.errors';
import type { MockStateStore } from './state/mock-state-store';

/** The narrow read surface the runtime needs (§7 ISP) — not the full repository. */
export interface MockConfigReader {
  findByPublicId(
    publicId: string,
  ): Promise<{ config: MockConfig; isEnabled: boolean; updatedAt: Date } | null>;
}

export interface GateOptions {
  random: () => number;
  sleep: (ms: number) => Promise<void>;
}

export interface GatedMock {
  config: MockConfig;
  updatedAt: Date;
}

function resolveLatency(latency: Latency, random: () => number): number {
  if (typeof latency === 'number') {
    return latency;
  }
  return latency.minMs + Math.floor(random() * (latency.maxMs - latency.minMs + 1));
}

/**
 * Every runtime request passes through here: resolve + gate the mock
 * (unknown, disabled, and wrong-protocol are indistinguishable 404s),
 * apply behaviour (latency, error injection), and lazily seed state.
 */
export async function gateMockRequest(
  reader: MockConfigReader,
  store: MockStateStore,
  publicId: string,
  protocol: MockProtocol,
  options: GateOptions,
): Promise<GatedMock> {
  const mock = await reader.findByPublicId(publicId);
  if (!mock || !mock.isEnabled || mock.config.protocol !== protocol) {
    throw new MockEndpointNotFoundError();
  }
  const config = mock.config;

  // Checked before latency, like a real limiter: rejected requests fail fast.
  const rateLimit = config.behavior.rateLimit;
  if (rateLimit) {
    const window = await store.incrementRateWindow(publicId, rateLimit.windowSeconds);
    if (window.count > rateLimit.maxRequests) {
      throw new RateLimitExceededError(window.retryAfterSeconds);
    }
  }

  const latency = resolveLatency(config.behavior.latencyMs, options.random);
  if (latency > 0) {
    await options.sleep(latency);
  }
  if (config.behavior.errorRate > 0 && options.random() < config.behavior.errorRate) {
    throw new InjectedFaultError();
  }

  // WebSocket has no CRUD dataset to seed — its engine only ever generates a
  // fresh record per tick, so seeding here would just write unread state.
  if (config.protocol !== 'websocket' && !(await store.exists(publicId))) {
    await store.putMany(publicId, buildSeedRecords(config, createRng(publicId)));
  }
  return { config, updatedAt: mock.updatedAt };
}
