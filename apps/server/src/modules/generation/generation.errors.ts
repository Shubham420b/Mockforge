/** Introspection failed: bad connection string, unreachable DB, or an empty schema. */
export class DatabaseIntrospectionError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DatabaseIntrospectionError';
  }
}
