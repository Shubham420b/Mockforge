import type { WebSocket } from '@fastify/websocket';
import type { MockDetail, WebsocketMockConfig } from '@mockforge/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildTestApp } from '../../test/test-app';

const baseConfig: WebsocketMockConfig = {
  protocol: 'websocket',
  resource: 'stock-ticks',
  fields: [
    { name: 'symbol', type: 'enum', enumValues: ['ACME', 'GLOBEX'] },
    { name: 'price', type: 'number', semantic: 'price', min: 10, max: 500 },
  ],
  sampleRecords: [],
  behavior: { latencyMs: 0, errorRate: 0 },
  stream: { intervalMs: 100 },
};

function collectMessages(socket: WebSocket, count: number): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const messages: string[] = [];
    socket.on('message', (data: Buffer) => {
      messages.push(data.toString());
      if (messages.length === count) {
        resolve(messages);
      }
    });
    socket.on('error', reject);
  });
}

describe('WebSocket runtime routes', () => {
  let app: FastifyInstance;
  let token: string;

  beforeAll(async () => {
    app = await buildTestApp();
    await app.ready();
    const registered = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'ws@example.com', password: 'password123' },
    });
    token = registered.json<{ token: string }>().token;
  });

  afterAll(async () => {
    await app.close();
  });

  async function createMock(config: WebsocketMockConfig = baseConfig): Promise<MockDetail> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/mocks',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: 'Ticks stream', config },
    });
    return response.json<MockDetail>();
  }

  it('streams periodic schema-shaped events to a connected client (FR-4.1, FR-4.2)', async () => {
    const mock = await createMock();

    const socket = await app.injectWS(`/mock/${mock.publicId}/ws`);
    try {
      const messages = await collectMessages(socket, 3);

      for (const message of messages) {
        const event = JSON.parse(message) as Record<string, unknown>;
        expect(['ACME', 'GLOBEX']).toContain(event.symbol);
        expect(typeof event.price).toBe('number');
      }
      expect(new Set(messages).size).toBeGreaterThan(1); // events vary, not one repeated payload
    } finally {
      socket.terminate();
    }
  });

  it('rejects the upgrade for unknown and disabled mocks with an HTTP error', async () => {
    await expect(app.injectWS('/mock/does-not-exist/ws')).rejects.toThrow();

    const mock = await createMock();
    await app.inject({
      method: 'PUT',
      url: `/api/mocks/${mock.id}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { isEnabled: false },
    });
    await expect(app.injectWS(`/mock/${mock.publicId}/ws`)).rejects.toThrow();
  });

  it('rejects the upgrade for a mock of a different protocol', async () => {
    const restMock = await app.inject({
      method: 'POST',
      url: '/api/mocks',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'REST mock',
        config: {
          protocol: 'rest',
          resource: 'orders',
          fields: [{ name: 'id', type: 'uuid' }],
          sampleRecords: [],
          behavior: { latencyMs: 0, errorRate: 0 },
          rules: [],
        },
      },
    });
    const { publicId } = restMock.json<MockDetail>();

    await expect(app.injectWS(`/mock/${publicId}/ws`)).rejects.toThrow();
  });
});
