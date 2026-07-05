import { FakeProvider } from './fake-provider';
import { GeminiProvider } from './gemini-provider';
import type { LlmProvider } from './provider';

export type LlmProviderKind = 'fake' | 'gemini' | 'groq';

export interface CreateLlmProviderOptions {
  kind: LlmProviderKind;
  apiKey?: string;
  model?: string;
}

export function createLlmProvider(options: CreateLlmProviderOptions): LlmProvider {
  switch (options.kind) {
    case 'fake':
      return new FakeProvider();
    case 'gemini': {
      if (!options.apiKey) {
        throw new Error('LLM_API_KEY is required for the gemini provider');
      }
      return new GeminiProvider({ apiKey: options.apiKey, model: options.model });
    }
    case 'groq':
      throw new Error('The groq provider is not implemented yet');
  }
}
