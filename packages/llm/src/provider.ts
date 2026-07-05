import type { DescribeMockInput, ExampleResponseInput, GeneratedMock } from '@mockforge/shared';

/**
 * The only surface the rest of the app may depend on for LLM access.
 * Concrete providers (Gemini, Groq, Fake) implement this; vendor SDKs
 * never appear outside this package. Implementations must validate
 * their output against `generatedMockSchema` before returning.
 */
export interface LlmProvider {
  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock>;
  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock>;
}
