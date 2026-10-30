import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/supabase/types';
import { renderTemplate, isTemplateName, type TemplateName } from './templates';

/**
 * Transactional email goes through an outbox table rather than a direct API
 * call.
 *
 * The decision to send and the write happen in the same request, so a Resend
 * outage or a cold function cannot drop a receipt. /api/cron/emails drains the
 * queue, retries with backoff, and gives up after MAX_ATTEMPTS.
 */

const MAX_ATTEMPTS = 5;

type Db = SupabaseClient<Database>;

export function emailConfigured(): boolean {
  const key = process.env.RESEND_API_KEY;
  // Real keys start with `re_` too, so only the shipped placeholder is
  // rejected, not every valid key.
  return Boolean(key && key.trim() && !key.includes('re_...'));
}

/**
 * Append a message to the outbox. Never throws: an email that cannot be queued
 * must not roll back the business action that triggered it.
 */
export async function queueEmail(
  db: Db,
  to: string,
  template: TemplateName,
  payload: Record<string, unknown> = {}
): Promise<void> {
  if (!to || !to.includes('@')) return;

  const { error } = await db.from('email_outbox').insert({
    to_email: to.toLowerCase(),
    template,
    payload: payload as Database['public']['Tables']['email_outbox']['Insert']['payload'],
  });

  if (error) {
    console.error('[email] Failed to queue message:', error.message);
  }
}

type OutboxRow = Database['public']['Tables']['email_outbox']['Row'];

async function sendWithResend(row: OutboxRow, apiKey: string): Promise<void> {
  if (!isTemplateName(row.template)) {
    // A row with a template no longer in the code should not retry forever.
    throw new Error(`Unknown email template "${row.template}"`);
  }

  const from = process.env.EMAIL_FROM || 'Your App <onboarding@resend.dev>';
  const rendered = renderTemplate(row.template, row.payload);

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [row.to_email],
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Resend ${response.status}: ${detail.slice(0, 200)}`);
  }
}

/**
 * Send every pending message. Claimed rows are moved to `sending` first, so two
 * overlapping cron runs cannot send the same mail twice.
 */
export async function drainOutbox(db: Db, limit = 25): Promise<{ sent: number; failed: number }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey || apiKey.includes('re_...')) return { sent: 0, failed: 0 };

  const { data: pending, error } = await db
    .from('email_outbox')
    .select('*')
    .in('status', ['queued', 'sending'])
    .lt('attempts', MAX_ATTEMPTS)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error || !pending || pending.length === 0) {
    if (error) console.error('[email] Failed to read outbox:', error.message);
    return { sent: 0, failed: 0 };
  }

  let sent = 0;
  let failed = 0;

  for (const row of pending as OutboxRow[]) {
    const claimed = await db
      .from('email_outbox')
      .update({ status: 'sending', attempts: row.attempts + 1 })
      .eq('id', row.id)
      .eq('status', row.status)
      .select('id');

    // Someone else took it between the read and the write.
    if (!claimed.data || claimed.data.length === 0) continue;

    try {
      await sendWithResend(row, apiKey);
      await db
        .from('email_outbox')
        .update({ status: 'sent', sent_at: new Date().toISOString(), last_error: null })
        .eq('id', row.id);
      sent += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db
        .from('email_outbox')
        .update({
          status: row.attempts + 1 >= MAX_ATTEMPTS ? 'failed' : 'queued',
          last_error: message,
        })
        .eq('id', row.id);
      failed += 1;
      console.error(`[email] Send failed for ${row.template}:`, message);
    }
  }

  return { sent, failed };
}
