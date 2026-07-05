import type { DescribeMockInput, ExampleResponseInput } from '@mockforge/shared';

const OUTPUT_CONTRACT = `Respond with ONLY a JSON object (no markdown, no commentary) of this exact shape:
{
  "name": "<short human-readable mock name>",
  "description": "<one-sentence summary>",
  "config": {
    "protocol": "rest",
    "resource": "<kebab-case plural resource name, e.g. \\"orders\\">",
    "fields": [
      {
        "name": "<fieldName>",
        "type": "string" | "number" | "boolean" | "date" | "uuid" | "email" | "url" | "enum" | "object" | "array",
        "semantic": "<optional hint for realistic values, e.g. personName, price, city, companyName>",
        "enumValues": ["<required when type is enum>"],
        "min": <optional number lower bound>,
        "max": <optional number upper bound>,
        "fields": [<nested field objects, required when type is object>],
        "item": <single field object describing elements, required when type is array>
      }
    ],
    "sampleRecords": [<5 to 8 records matching the fields, with realistic and varied values>],
    "behavior": { "latencyMs": 0, "errorRate": 0 }
  }
}

Rules:
- Field names are camelCase. Dates are ISO 8601 strings.
- Every record in sampleRecords must contain every field, with realistic values (real-looking names, plausible prices, consistent relationships).
- Include an "id" field of type "uuid" unless the description says otherwise.`;

export function buildDescribePrompt(input: DescribeMockInput): string {
  return `You design mock REST APIs. A developer describes the endpoint they need; you produce the resource schema and sample data.

Developer's description:
"""
${input.description}
"""

${OUTPUT_CONTRACT}`;
}

export function buildInferPrompt(input: ExampleResponseInput): string {
  const context = input.description ? `Additional context: "${input.description}"\n` : '';
  return `You reverse-engineer mock REST APIs. Given one example JSON response, infer the resource schema (field names, types, semantics) and produce additional realistic sample records in the same shape.

Example response:
"""
${input.exampleJson}
"""
${context}
${OUTPUT_CONTRACT}`;
}
