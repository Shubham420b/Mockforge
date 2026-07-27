/** The LLM responded, but its output failed JSON parsing or schema validation. */
export class GenerationValidationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'GenerationValidationError';
  }
}

/** The LLM request itself failed (network, timeout, non-2xx status). */
export class LlmRequestError extends Error {
  /** HTTP status, when the upstream responded with a non-2xx (e.g. 429, 503). */
  readonly status?: number;
  /** Upstream response body (truncated) — carries the real reason for a failure. */
  readonly detail?: string;

  constructor(message: string, options?: { cause?: unknown; status?: number; detail?: string }) {
    super(message, options);
    this.name = 'LlmRequestError';
    this.status = options?.status;
    this.detail = options?.detail;
  }
}
