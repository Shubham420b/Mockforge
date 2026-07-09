/** Unknown publicId, disabled mock, wrong protocol, or wrong resource — all indistinguishable by design. */
export class MockEndpointNotFoundError extends Error {
  constructor() {
    super('No mock endpoint at this URL');
    this.name = 'MockEndpointNotFoundError';
  }
}

export class RecordNotFoundError extends Error {
  constructor(id: string) {
    super(`No record with id "${id}"`);
    this.name = 'RecordNotFoundError';
  }
}

export class RecordConflictError extends Error {
  constructor(id: string) {
    super(`A record with id "${id}" already exists`);
    this.name = 'RecordConflictError';
  }
}

/** Thrown when the configured errorRate fires — maps to a deliberate 500. */
export class InjectedFaultError extends Error {
  constructor() {
    super('Error injected by mock configuration (errorRate)');
    this.name = 'InjectedFaultError';
  }
}

/** Thrown when the configured rate limit is exceeded — maps to 429 + Retry-After (FR-5.4). */
export class RateLimitExceededError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('Rate limit exceeded — simulated by mock configuration');
    this.name = 'RateLimitExceededError';
  }
}
