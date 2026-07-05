/** The LLM responded, but its output failed JSON parsing or schema validation. */
export class GenerationValidationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'GenerationValidationError';
  }
}

/** The LLM request itself failed (network, timeout, non-2xx status). */
export class LlmRequestError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'LlmRequestError';
  }
}
