import 'server-only';

/**
 * Provider status to the five the schema allows.
 *
 * Every provider invents its own words for the same lifecycle. The database
 * check constraint only accepts Stripe's vocabulary, so mapping happens here,
 * once, before anything is written.
 */

const DB_STATUSES = new Set([
  'active',
  'trialing',
  'past_due',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'unpaid',
  'paused',
  'inactive',
]);

const ACTIVE_WORDS = new Set(['active', 'activated', 'paid', 'succeeded', 'renewed', 'completed']);
const TRIAL_WORDS = new Set(['trialing', 'trial', 'on_trial']);
const PAST_DUE_WORDS = new Set([
  'past_due',
  'overdue',
  'on_hold',
  'held',
  'suspended',
  'payment_failed',
  'failed',
]);
const CANCELED_WORDS = new Set(['canceled', 'cancelled']);
const EXPIRED_WORDS = new Set(['expired', 'revoked']);

export function normalizeStatus(raw: string | null | undefined): string {
  const value = (raw ?? '').trim().toLowerCase();
  if (!value) return 'inactive';
  if (ACTIVE_WORDS.has(value)) return 'active';
  if (TRIAL_WORDS.has(value)) return 'trialing';
  if (PAST_DUE_WORDS.has(value)) return 'past_due';
  if (CANCELED_WORDS.has(value)) return 'canceled';
  if (EXPIRED_WORDS.has(value)) return 'inactive';
  if (value === 'unpaid') return 'unpaid';
  if (value === 'paused') return 'paused';
  if (value === 'pending' || value === 'incomplete') return 'incomplete';
  if (value === 'incomplete_expired') return 'incomplete_expired';
  if (value === 'inactive') return 'inactive';
  return DB_STATUSES.has(value) ? value : 'inactive';
}

/**
 * Statuses that keep the paid plan. `past_due` is included on purpose: the
 * provider is still retrying the card, and taking access away the moment a
 * charge bounces turns a recoverable failure into a support ticket.
 */
export function isEntitled(status: string): boolean {
  return status === 'active' || status === 'trialing' || status === 'past_due';
}
