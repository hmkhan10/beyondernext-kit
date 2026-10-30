/**
 * Environment helpers.
 *
 * Presence is not configuration. The kit ships `.env.example` with obvious
 * placeholders, and a fresh clone that never edited it would otherwise pass
 * every `Boolean(process.env.X)` check and fail much later with an opaque
 * error from an external service. Treat a value as configured only when it is
 * present and is not one of the shipped placeholders.
 */

// Values that are a placeholder from the very first character.
const PLACEHOLDER_PREFIX = /^(change-me|your[_-]|pk_test_|sk_test_)/i;

// Placeholders that only show up inside an otherwise valid looking value,
// for example https://YOUR-PROJECT.supabase.co.
const PLACEHOLDER_INLINE = /(your[-_]project|whsec_\.\.\.)/i;

export function isSettled(value: string | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (PLACEHOLDER_PREFIX.test(trimmed)) return false;
  if (PLACEHOLDER_INLINE.test(trimmed)) return false;
  return true;
}
