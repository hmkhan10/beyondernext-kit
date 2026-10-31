import 'server-only';
import { sha256Hex } from './signatures';

/** Small readers shared by the adapters. Every provider nests differently. */

export type JsonObject = Record<string, unknown>;

export function asObject(value: unknown): JsonObject | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

export function str(value: unknown): string | null {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

/** Follow a dotted path through objects, returning the first defined value. */
export function at(source: unknown, path: string): unknown {
  let current: unknown = source;
  for (const key of path.split('.')) {
    const record = asObject(current);
    if (!record) return undefined;
    current = record[key];
  }
  return current;
}

/** First dotted path that resolves to a non-empty string. */
export function firstStr(source: unknown, paths: string[]): string | null {
  for (const path of paths) {
    const value = str(at(source, path));
    if (value) return value;
  }
  return null;
}

/**
 * Amounts arrive as whole minor units from most providers (1999 = $19.99) and
 * as decimal strings from PayPal. The two helpers below keep that decision in
 * the adapter instead of guessing from the magnitude.
 */
export function centsFromMinor(value: unknown): number | null {
  const text = str(value);
  if (!text) return null;
  const raw = Number(text);
  return Number.isFinite(raw) ? Math.round(raw) : null;
}

export function centsFromDecimal(value: unknown): number | null {
  const text = str(value);
  if (!text) return null;
  const parsed = Number(text);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : null;
}

/** Accepts an ISO string, epoch seconds, or epoch milliseconds. */
export function isoDate(value: unknown): string | null {
  const text = str(value);
  if (!text) return null;

  if (/^\d+$/.test(text)) {
    const numeric = Number(text);
    const millis = numeric > 1e12 ? numeric : numeric * 1000;
    const date = new Date(millis);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Booleans arrive as booleans, "true", or 1 depending on the provider. */
export function asBool(value: unknown): boolean {
  return value === true || value === 'true' || value === 1;
}

/** A body hash, used as the event id when the provider sends none. */
export function fallbackEventId(rawBody: string): string {
  return sha256Hex(rawBody);
}
