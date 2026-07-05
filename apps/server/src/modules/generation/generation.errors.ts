import type { MockProtocol } from '@mockforge/shared';

export class UnsupportedProtocolError extends Error {
  constructor(protocol: MockProtocol) {
    super(`Generation for "${protocol}" mocks is not supported yet — rest and graphql for now`);
    this.name = 'UnsupportedProtocolError';
  }
}
