import type {
  DescribeMockInput,
  ExampleResponseInput,
  GeneratedMock,
  SchemaGenerationInput,
} from '@mockforge/shared';

/**
 * The only surface the rest of the app may depend on for LLM access.
 * Concrete providers (Gemini, Groq, Fake) implement this; vendor SDKs
 * never appear outside this package. Implementations must validate
 * their output against `generatedMockSchema` before returning.
 */
export interface LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock>;
  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock>;
  /** FR-1.8: build a mock from an introspected database schema + a requirement. */
  inferFromSchema(input: SchemaGenerationInput): Promise<GeneratedMock>;
}
