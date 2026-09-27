import crypto from 'crypto';

/**
 * Verifier for the "Standard Webhooks" spec (standardwebhooks.com), which
 * Whop, DodoPay, Polar and most newer processors have converged on.
 *
 * Contract:
 *   webhook-id       unique id of this delivery
 *   webhook-timestamp  unix seconds, used as a replay window
 *   webhook-signature  space-separated `v1,<base64 hmac>` entries (plural so
 *                      you can rotate secrets without downtime)
 *
 * The signed string is `${id}.${timestamp}.${rawBody}` — note the body is
 * included raw, so this must be called with the unparsed request text.
 *
 * Secret handling is where every implementation differs slightly:
 *   - Standard Webhooks says `whsec_<base64 key>` and base64-decodes the key.
 *   - Whop hands you a `ws_...` string and expects it used as-is.
 * We try the decoded form first, then the raw string. Accepting either is
 * safe: an attacker still needs a valid HMAC under one of the two keys, and
 * both are the value the provider gave us.
 */
export function verifyStandardWebhook(args: {
  rawBody: string;
  secret: string;
  webhookId: string | null;
  timestamp: string | null;
  signature: string | null;
  /** Seconds of clock skew to tolerate on `webhook-timestamp`. */
  toleranceSeconds?: number;
}): boolean {
  const { rawBody, secret, webhookId, timestamp, signature } = args;

  if (!webhookId || !timestamp || !signature || !secret) return false;

  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > (args.toleranceSeconds ?? 300)) return false;

  const signed = `${webhookId}.${timestamp}.${rawBody}`;

  const keys: crypto.BinaryLike[] = [];
  if (secret.startsWith('whsec_')) keys.push(Buffer.from(secret.slice(6), 'base64'));
  keys.push(secret);

  const candidates = signature
    .split(/\s+/)
    .map((entry) => entry.trim())
    .filter(Boolean)
    .flatMap((entry) => (entry.startsWith('v1,') ? [entry.slice(3)] : [entry]));

  for (const candidate of candidates) {
    const provided = Buffer.from(candidate, 'base64');
    for (const key of keys) {
      const expected = crypto.createHmac('sha256', key).update(signed).digest();
      if (
        provided.length === expected.length &&
        crypto.timingSafeEqual(provided, expected)
      ) {
        return true;
      }
    }
  }

  return false;
}

/** Read a field out of a loosely-shaped webhook body without crashing. */
export function pick(
  source: Record<string, any> | null | undefined,
  ...keys: string[]
): any {
  if (!source) return undefined;
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
}

/** ISO-8601 from whatever date-ish shape a provider sends (unix, ISO, date-only). */
export function toIso(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;

  if (typeof value === 'number') {
    // Seconds, not milliseconds. Nobody sends ms and it would be year 50k.
    const ms = value > 1e12 ? value : value * 1000;
    const date = new Date(ms);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  if (typeof value === 'string') {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  return null;
}
