import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { drainOutbox } from '@/lib/email';

/**
 * Drains the email outbox.
 *
 * The check is fail closed: `CRON_SECRET` unset means the route answers
 * nothing, because an endpoint that sends mail on demand is an open relay the
 * moment it is reachable. Vercel Cron adds
 * `Authorization: Bearer <CRON_SECRET>` on its own once the variable is set on
 * the project, so a correctly configured deployment needs no extra work. To
 * drain locally, set any value in `.env.local` and send it as the header:
 *
 *   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/emails
 */
async function handle(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();

  if (!secret) {
    console.error('[cron:emails] Refused: CRON_SECRET is not set.');
    return NextResponse.json(
      {
        ok: false,
        error: 'Email drain is disabled until CRON_SECRET is configured.',
      },
      { status: 503 }
    );
  }

  const provided = request.headers.get('authorization');
  if (provided !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = createAdminClient();
    const result = await drainOutbox(supabase);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('[cron:emails] Failed:', err);
    return NextResponse.json({ ok: false, error: 'Drain failed' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
