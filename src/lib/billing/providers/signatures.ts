import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'crypto';

/** Constant-time comparison that never throws on a length mismatch. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function hmacHex(secret: string | Buffer, content: string): string {
  return createHmac('sha256', secret).update(content, 'utf8').digest('hex');
}

export function hmacBase64(secret: string | Buffer, content: string): string {
  return createHmac('sha256', secret).update(content, 'utf8').digest('base64');
}

export function sha256Hex(content: string): string {
  return createHash('sha256').update(content, 'utf8').digest('hex');
}

/**
 * Standard Webhooks key derivation: the secret is `whsec_<base64>`, and the
 * HMAC key is the decoded bytes. A secret without the prefix, or with invalid
 * base64, falls back to its own bytes so a hand-typed test secret still works.
 */
export function standardWebhookKey(secret: string): Buffer {
  const raw = secret.startsWith('whsec_') ? secret.slice('whsec_'.length) : secret;
  const decoded = Buffer.from(raw, 'base64');
  const normalised = decoded.toString('base64').replace(/=+$/, '');
  if (normalised === raw.replace(/=+$/, '') && decoded.length >= 24) {
    return decoded;
  }
  return Buffer.from(secret, 'utf8');
}

function headerList(value: string | null): string[] {
  return (value ?? '').split(/[\s,]+/).filter(Boolean);
}

/**
 * Verify a Standard Webhooks delivery.
 *
 * Signed content is `id.timestamp.body`, the digest is base64, and the header
 * is a list such as `v1,<sig>`. Requests older or newer than the tolerance are
 * rejected so a captured body cannot be replayed later.
 *
 * Polar predates the spec and, for secrets created before September 2026,
 * signs with `base64(secret)` as the key instead. Accepting both derivations
 * costs nothing: the signature still has to be computed from the secret.
 */
export function verifyStandardWebhooks(
  input: { rawBody: string; headers: Headers; secret: string },
  options: { allowLegacyPolar?: boolean; toleranceSeconds?: number } = {}
): boolean {
  const { rawBody, headers, secret } = input;
  const id = headers.get('webhook-id');
  const timestamp = headers.get('webhook-timestamp');
  const signatures = headerList(headers.get('webhook-signature'));

  if (!id || !timestamp || signatures.length === 0) return false;

  const sentAt = Number(timestamp);
  if (!Number.isFinite(sentAt)) return false;

  const tolerance = options.toleranceSeconds ?? 300;
  const age = Math.abs(Date.now() / 1000 - sentAt);
  if (age > tolerance) return false;

  const signed = `${id}.${timestamp}.${rawBody}`;
  const candidates = [hmacBase64(standardWebhookKey(secret), signed)];

  if (options.allowLegacyPolar) {
    const legacyKey = Buffer.from(secret, 'utf8').toString('base64');
    candidates.push(hmacBase64(legacyKey, signed));
    candidates.push(hmacBase64(secret, signed));
  }

  return signatures.some((received) => {
    const value = received.startsWith('v1,') ? received.slice(3) : received;
    return candidates.some((candidate) => safeEqual(value, candidate));
  });
}

/** Lemon Squeezy: `X-Signature` is a hex HMAC-SHA256 of the raw body. */
export function verifyHexBodySignature(
  rawBody: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature) return false;
  return safeEqual(signature.trim().toLowerCase(), hmacHex(secret, rawBody));
}

/**
 * Paddle: `Paddle-Signature` is `ts=<unix>;h1=<hex>`, and the digest covers
 * `ts:body`. Paddle allows a five second clock skew; ten is used here.
 */
export function verifyPaddleSignature(
  rawBody: string,
  header: string | null,
  secret: string
): boolean {
  if (!header) return false;

  const parts = new Map<string, string>();
  for (const pair of header.split(';')) {
    const index = pair.indexOf('=');
    if (index > 0) parts.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
  }

  const ts = parts.get('ts');
  const h1 = parts.get('h1');
  if (!ts || !h1 || !Number.isFinite(Number(ts))) return false;

  if (Math.abs(Date.now() / 1000 - Number(ts)) > 10) return false;

  const expected = hmacHex(secret, `${ts}:${rawBody}`);
  return h1
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .some((value) => safeEqual(value, expected));
}
