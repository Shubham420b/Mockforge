import type { MockField } from '@mockforge/shared';

import { createRng } from './rng';
import type { Rng } from './rng';

export type GeneratedRecord = Record<string, unknown>;

/** The protocol-agnostic slice of a mock config the generator needs. */
export interface SeedableMockConfig {
  resource: string;
  fields: MockField[];
  sampleRecords: Record<string, unknown>[];
  recordCount?: number;
}

const DEFAULT_SEED_COUNT = 5;
const DEFAULT_NUMBER_MIN = 1;
const DEFAULT_NUMBER_MAX = 1000;
const DEFAULT_PRICE_MAX = 500;
// Fixed base keeps generated dates deterministic for a given seed.
const BASE_DATE_MS = Date.UTC(2026, 0, 1);
const DATE_SPREAD_MS = 365 * 24 * 60 * 60 * 1000;

const FIRST_NAMES = [
  'Aarav',
  'Maya',
  'Liam',
  'Sofia',
  'Noah',
  'Priya',
  'Ethan',
  'Zara',
  'Lucas',
  'Ananya',
  'Mia',
  'Kabir',
  'Emma',
  'Ravi',
  'Olivia',
  'Dev',
] as const;
const LAST_NAMES = [
  'Sharma',
  'Garcia',
  'Chen',
  'Patel',
  'Smith',
  'Kim',
  'Mueller',
  'Singh',
  'Brown',
  'Tanaka',
  'Ali',
  'Novak',
  'Costa',
  'Verma',
  'Dubois',
  'Khan',
] as const;
const CITIES = [
  'Bengaluru',
  'Berlin',
  'Austin',
  'Tokyo',
  'Lisbon',
  'Toronto',
  'Singapore',
  'Amsterdam',
  'Pune',
  'Seoul',
  'Dublin',
  'Melbourne',
] as const;
const COUNTRIES = [
  'India',
  'Germany',
  'United States',
  'Japan',
  'Portugal',
  'Canada',
  'Singapore',
  'Netherlands',
  'Ireland',
  'Australia',
] as const;
const COMPANIES = [
  'Northwind',
  'Acme Corp',
  'Globex',
  'Initech',
  'Umbrella Labs',
  'Stark Industries',
  'Wayne Tech',
  'Hooli',
  'Vandelay',
  'Pied Piper',
] as const;
const PRODUCTS = [
  'Wireless Mouse',
  'Mechanical Keyboard',
  'USB-C Hub',
  'Laptop Stand',
  'Noise-Cancelling Headphones',
  'Webcam',
  'Desk Lamp',
  'Monitor Arm',
  'Ergonomic Chair',
  'Portable SSD',
  'Smart Speaker',
  'Fitness Tracker',
] as const;
const STREETS = [
  'Maple Street',
  'Oak Avenue',
  'Cedar Lane',
  'Elm Road',
  'Pine Boulevard',
  'Birch Way',
] as const;
const WORDS = [
  'swift',
  'bright',
  'quiet',
  'bold',
  'calm',
  'keen',
  'vivid',
  'prime',
  'solid',
  'rapid',
  'clear',
  'fresh',
] as const;
const EMAIL_DOMAINS = ['example.com', 'mail.test', 'inbox.dev'] as const;

function pick<T>(rng: Rng, values: readonly T[]): T {
  const index = Math.floor(rng() * values.length);
  return values[Math.min(index, values.length - 1)] as T;
}

function randomInt(rng: Rng, min: number, max: number): number {
  return Math.floor(min + rng() * (max - min + 1));
}

function uuid(rng: Rng): string {
  const hex = () => Math.floor(rng() * 16).toString(16);
  const section = (length: number) => Array.from({ length }, hex).join('');
  return `${section(8)}-${section(4)}-4${section(3)}-${pick(rng, ['8', '9', 'a', 'b'])}${section(3)}-${section(12)}`;
}

function isoDate(rng: Rng): string {
  return new Date(BASE_DATE_MS + Math.floor(rng() * DATE_SPREAD_MS)).toISOString();
}

function personName(rng: Rng): string {
  return `${pick(rng, FIRST_NAMES)} ${pick(rng, LAST_NAMES)}`;
}

function words(rng: Rng, count: number): string {
  return Array.from({ length: count }, () => pick(rng, WORDS)).join(' ');
}

/** Realistic value from a semantic hint (or the field name as a fallback hint). */
function valueForSemantic(rng: Rng, hint: string): unknown {
  const semantic = hint.toLowerCase().replace(/[^a-z]/g, '');
  if (semantic.includes('firstname')) return pick(rng, FIRST_NAMES);
  if (semantic.includes('lastname')) return pick(rng, LAST_NAMES);
  if (semantic.includes('fullname') || semantic.includes('personname') || semantic === 'name')
    return personName(rng);
  if (semantic.includes('email')) return emailAddress(rng);
  if (semantic.includes('city')) return pick(rng, CITIES);
  if (semantic.includes('country')) return pick(rng, COUNTRIES);
  if (semantic.includes('company')) return pick(rng, COMPANIES);
  if (semantic.includes('product') || semantic.includes('title')) return pick(rng, PRODUCTS);
  if (semantic.includes('street') || semantic.includes('address'))
    return `${randomInt(rng, 1, 999)} ${pick(rng, STREETS)}`;
  if (semantic.includes('phone')) return `+1-555-0${randomInt(rng, 100, 199)}`;
  if (semantic.includes('description')) return `A ${words(rng, 3)} option for everyday use`;
  if (semantic.includes('sku') || semantic.includes('code'))
    return `${pick(rng, ['SKU', 'PRD', 'ITM'])}-${randomInt(rng, 10_000, 99_999)}`;
  return undefined;
}

function emailAddress(rng: Rng): string {
  const first = pick(rng, FIRST_NAMES).toLowerCase();
  const last = pick(rng, LAST_NAMES).toLowerCase();
  return `${first}.${last}@${pick(rng, EMAIL_DOMAINS)}`;
}

function isPriceLike(hint: string): boolean {
  const semantic = hint.toLowerCase();
  return ['price', 'amount', 'total', 'cost', 'salary'].some((word) => semantic.includes(word));
}

function valueForField(rng: Rng, field: MockField): unknown {
  const hint = field.semantic ?? field.name;
  switch (field.type) {
    case 'uuid':
      return uuid(rng);
    case 'email':
      return emailAddress(rng);
    case 'url':
      return `https://www.${pick(rng, COMPANIES).toLowerCase().replace(/\s+/g, '')}.example/${words(rng, 1)}`;
    case 'date':
      return isoDate(rng);
    case 'boolean':
      return rng() < 0.5;
    case 'enum':
      return field.enumValues ? pick(rng, field.enumValues) : null;
    case 'number': {
      const min = field.min ?? DEFAULT_NUMBER_MIN;
      if (isPriceLike(hint)) {
        const max = field.max ?? DEFAULT_PRICE_MAX;
        return Math.round((min + rng() * (max - min)) * 100) / 100;
      }
      return randomInt(rng, min, field.max ?? DEFAULT_NUMBER_MAX);
    }
    case 'string': {
      const semanticValue = valueForSemantic(rng, hint);
      if (semanticValue !== undefined) return semanticValue;
      const phrase = words(rng, 2);
      return phrase.charAt(0).toUpperCase() + phrase.slice(1);
    }
    case 'object':
      return recordFromFields(rng, field.fields ?? []);
    case 'array': {
      if (!field.item) return [];
      const item = field.item;
      return Array.from({ length: randomInt(rng, 1, 3) }, () => valueForField(rng, item));
    }
  }
}

function recordFromFields(rng: Rng, fields: readonly MockField[]): GeneratedRecord {
  const record: GeneratedRecord = {};
  for (const field of fields) {
    record[field.name] = valueForField(rng, field);
  }
  return record;
}

export function generateRecords(
  config: SeedableMockConfig,
  count: number,
  rng: Rng,
): GeneratedRecord[] {
  return Array.from({ length: count }, () => recordFromFields(rng, config.fields));
}

function withId(record: GeneratedRecord, rng: Rng): GeneratedRecord {
  return record.id === undefined || record.id === null ? { ...record, id: uuid(rng) } : record;
}

/**
 * The dataset a mock starts with: sample records first (they're the ones the
 * user reviewed), expanded locally up to recordCount — never via the LLM.
 */
export function buildSeedRecords(
  config: SeedableMockConfig,
  rng: Rng = createRng(config.resource),
): GeneratedRecord[] {
  const samples = config.sampleRecords.map((record) => withId(record, rng));
  const target = config.recordCount ?? (samples.length > 0 ? samples.length : DEFAULT_SEED_COUNT);
  if (samples.length >= target) {
    return samples.slice(0, target);
  }
  const generated = generateRecords(config, target - samples.length, rng).map((record) =>
    withId(record, rng),
  );
  return [...samples, ...generated];
}
