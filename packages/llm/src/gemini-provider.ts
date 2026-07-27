import { generatedMockSchema } from '@mockforge/shared';
import type {
  DescribeMockInput,
  ExampleResponseInput,
  GeneratedMock,
  SchemaGenerationInput,
} from '@mockforge/shared';
import { z, ZodError } from 'zod';

import { GenerationValidationError, LlmRequestError } from './errors';
import { buildDescribePrompt, buildInferPrompt, buildSchemaPrompt } from './prompts';
import type { LlmProvider } from './provider';

const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const REQUEST_TIMEOUT_MS = 25_000;
const TEMPERATURE = 0.4;
/** Cap the upstream error body we echo into the error so logs stay readable. */
const MAX_DETAIL_LENGTH = 600;

function truncate(text: string, max: number): string {
  const trimmed = text.trim();
  return trimmed.length > max ? `${trimmed.slice(0, max)}… (truncated)` : trimmed;
}

/** The minimal slice of Gemini's response envelope we depend on. */
const geminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(z.object({ text: z.string().optional() })),
        }),
      }),
    )
    .min(1),
});

export interface GeminiProviderOptions {
  apiKey: string;
  model?: string;
  /** Injectable for tests; defaults to global fetch. */
  fetchFn?: typeof fetch;
  baseUrl?: string;
}

export class GeminiProvider implements LlmProvider {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly fetchFn: typeof fetch;
  private readonly baseUrl: string;

  constructor(options: GeminiProviderOptions) {
    this.apiKey = options.apiKey;
    this.model = options.model ?? DEFAULT_MODEL;
    this.fetchFn = options.fetchFn ?? fetch;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
  }

  generateFromDescription(input: DescribeMockInput): Promise<GeneratedMock> {
    return this.generate(buildDescribePrompt(input));
  }

  inferFromExample(input: ExampleResponseInput): Promise<GeneratedMock> {
    return this.generate(buildInferPrompt(input));
  }

  inferFromSchema(input: SchemaGenerationInput): Promise<GeneratedMock> {
    return this.generate(buildSchemaPrompt(input));
  }

  private async generate(prompt: string): Promise<GeneratedMock> {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.baseUrl}/models/${this.model}:generateContent`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: TEMPERATURE,
          },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new LlmRequestError('Gemini request failed or timed out', { cause: error });
    }

    if (!response.ok) {
      // The body is where Gemini explains the failure (quota exhausted, invalid
      // key, safety block, …) — capture it so it reaches the logs.
      const detail = await response.text().catch(() => '');
      throw new LlmRequestError(`Gemini request failed with status ${response.status}`, {
        status: response.status,
        detail: detail ? truncate(detail, MAX_DETAIL_LENGTH) : undefined,
      });
    }

    const envelope = geminiResponseSchema.safeParse(await response.json());
    if (!envelope.success) {
      throw new GenerationValidationError('Gemini response envelope had an unexpected shape', {
        cause: envelope.error,
      });
    }

    const text = envelope.data.candidates[0]?.content.parts.map((part) => part.text ?? '').join('');
    if (!text) {
      throw new GenerationValidationError('Gemini returned an empty response');
    }

    try {
      return generatedMockSchema.parse(JSON.parse(text));
    } catch (error) {
      if (error instanceof ZodError) {
        throw new GenerationValidationError('Gemini output failed mock schema validation', {
          cause: error,
        });
      }
      throw new GenerationValidationError('Gemini output was not valid JSON', { cause: error });
    }
  }
}
