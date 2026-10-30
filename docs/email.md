# Email

Transactional mail goes through an `email_outbox` table rather than a direct
API call. The decision to send and the write happen in the same request, so a
provider outage or a cold function cannot lose a receipt.

## Flow

```
event or auth trigger
        |
        v
queueEmail()  ->  email_outbox  ->  drainOutbox()  ->  Resend API
                     (queued)          (sent)
```

The queue is written with the same client that performed the business action,
so it commits with it. Sending happens afterwards, in a separate step that can
be retried as many times as needed.

## Configuration

```bash
RESEND_API_KEY=re_...
EMAIL_FROM=Your App <onboarding@resend.dev>
CRON_SECRET=some-long-random-string
```

`emailConfigured()` checks for a non-empty key that is not the shipped
placeholder. When it returns false, `drainOutbox()` does nothing at all, so an
unconfigured project sends no mail and makes no network calls.

Get a key at https://resend.com. In development `onboarding@resend.dev` works
for any address on your own account. In production, verify your sending domain
first or the mail lands in spam.

## Two drain paths

**After the response, for the common cases.** Two call sites drain the queue
immediately after the queue write, using `after()` or a try/catch so the
drain never delays or fails the request that queued the message:

- The dashboard page drains after its response is sent, which is where the
  welcome mail queued by the sign-up trigger goes out.
- The payment webhook drains after queuing a receipt or a failed-payment
  notice.

**Cron, as the backstop.** `/api/cron/emails` runs from `vercel.json` and
picks up anything the first paths missed: a mail queued during an outage, a
send that failed and returned to `queued`, or a welcome mail for a user who
never opened the dashboard.

Set `CRON_SECRET` in your deployment. Vercel sends it as
`Authorization: Bearer <CRON_SECRET>` on cron requests, and the route rejects
any other value. The route is fail closed: with `CRON_SECRET` unset it answers
`503` and sends nothing, so nobody can hit an unguarded URL that mails your
users. Locally, put any value in `.env.local` and pass it as the header.

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://your-domain.com/api/cron/emails
```

## Retry behaviour

| Attempt | Result |
| --- | --- |
| 1 to 4 | Failure writes `queued` again with `last_error` set, retried on the next drain |
| 5 | Failure writes `failed`, no further attempts |

`attempts` is incremented when a row is claimed, not when it succeeds, so a
crash mid-send still counts against the limit. Rows move to `sending` before
the network call, guarded by an update that checks the previous status, so two
overlapping drains cannot send the same message twice.

Reading `last_error` from `email_outbox` is the first thing to check when mail
is not arriving:

```sql
select to_email, template, attempts, last_error, created_at
from public.email_outbox
where status <> 'sent'
order by created_at desc
limit 20;
```

## Templates

Three ship in `src/lib/email/templates.ts`: `welcome`, `receipt` and
`payment_failed`. Each returns `subject`, `text` and `html`, so the message is
readable when a client strips HTML. User-supplied values go through
`escapeHtml()` before they reach the HTML body.

The dark palette matches the kit theme and falls back to system fonts.

### Adding a template

1. Add the name to `TemplateName` and `EMAIL_TEMPLATES` in `templates.ts`.
2. Add a branch to `renderTemplate()` with a subject, a text body and an HTML
   body.
3. Queue it with `queueEmail(db, recipient, 'your_template', { name })`.

`isTemplateName()` guards the drain, so a row written with a template that no
longer exists fails with a clear message instead of rendering as an empty
mail.

### Rendering outside the drain

```ts
import { renderTemplate } from '@/lib/email/templates';

const { subject, text, html } = renderTemplate('receipt', {
  amountLabel: '$19.00',
  planName: 'Pro',
});
```

## Deliverability notes

- Verify your domain in Resend and set `EMAIL_FROM` to an address on it.
- Keep the queue small. A large backlog drained in one cron run is what makes
  a provider start rate limiting you.
- `email_outbox` has RLS enabled with no policies, so neither `anon` nor
  `authenticated` can read it. Only the service role sees the queue, which
  matters because it contains every address your app has ever mailed.
