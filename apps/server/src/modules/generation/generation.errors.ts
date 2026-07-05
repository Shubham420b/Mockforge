import type { MockProtocol } from '@mockforge/shared';

export class UnsupportedProtocolError extends Error {
  constructor(protocol: MockProtocol) {
    super(`Generation for "${protocol}" mocks is not supported yet — only "rest" for now`);
    this.name = 'UnsupportedProtocolError';
  }
}
