import type { Json } from '@/lib/supabase/types';

/**
 * Email templates are plain functions, not a template engine. Every one of
 * them returns subject, text and html so the mail is readable even when the
 * client strips HTML, and so nothing has to escape user input twice.
 */

export type TemplateName = 'welcome' | 'receipt' | 'payment_failed';

export type RenderedEmail = {
  subject: string;
  text: string;
  html: string;
};

type WelcomePayload = { name?: string; appUrl?: string };
type ReceiptPayload = { name?: string; amountLabel?: string; planName?: string; appUrl?: string };
type PaymentFailedPayload = { name?: string; appUrl?: string };

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || 'Your App';
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(
  /\/$/,
  ''
);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shell(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#0c0a09;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="max-width:520px;margin:0 auto;background:#1c1917;border:1px solid rgba(255,255,255,0.08);border-radius:12px;padding:28px;">
      <p style="margin:0 0 20px;color:#f5f5f4;font-size:16px;font-weight:600;">${escapeHtml(SITE_NAME)}</p>
      <h1 style="margin:0 0 12px;color:#fafaf9;font-size:20px;line-height:1.3;font-weight:600;">${escapeHtml(title)}</h1>
      ${bodyHtml}
      <p style="margin:24px 0 0;color:#78716c;font-size:12px;line-height:1.5;">
        ${escapeHtml(SITE_NAME)} &middot; <a href="${escapeHtml(APP_URL)}" style="color:#a8a29e;">${escapeHtml(APP_URL)}</a>
      </p>
    </div>
  </body>
</html>`;
}

function paragraph(text: string): string {
  return `<p style="margin:0 0 12px;color:#d6d3d1;font-size:14px;line-height:1.6;">${escapeHtml(text)}</p>`;
}

function button(label: string, href: string): string {
  return `<p style="margin:20px 0 0;"><a href="${escapeHtml(href)}" style="display:inline-block;background:#f5f5f4;color:#1c1917;padding:10px 18px;border-radius:8px;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(label)}</a></p>`;
}

export function renderTemplate(
  template: TemplateName,
  payload: Json | undefined
): RenderedEmail {
  const data = (payload ?? {}) as WelcomePayload & ReceiptPayload & PaymentFailedPayload;
  const name = (data.name ?? '').trim();
  const greeting = name ? `Hi ${name},` : 'Hi,';

  if (template === 'welcome') {
    return {
      subject: `Welcome to ${SITE_NAME}`,
      text: `${greeting}\n\nYour account is ready. Sign in to finish setting things up.\n\n${APP_URL}/dashboard\n`,
      html: shell(
        'Your account is ready',
        paragraph(greeting) +
          paragraph('You can sign in and finish setting things up whenever you are ready.') +
          button('Open your dashboard', `${APP_URL}/dashboard`)
      ),
    };
  }

  if (template === 'receipt') {
    const amount = data.amountLabel ?? '';
    const planName = data.planName ?? 'Pro';
    return {
      subject: `Receipt for your ${SITE_NAME} ${planName} plan`,
      text: `${greeting}\n\nWe received your payment${amount ? ` of ${amount}` : ''} for the ${planName} plan.\n\n${APP_URL}/billing\n`,
      html: shell(
        'Payment received',
        paragraph(greeting) +
          paragraph(
            `We received your payment${amount ? ` of ${amount}` : ''} for the ${planName} plan.`
          ) +
          button('Manage billing', `${APP_URL}/billing`)
      ),
    };
  }

  return {
    subject: `Action needed: payment for your ${SITE_NAME} subscription`,
    text: `${greeting}\n\nYour latest payment did not go through. Update your card to keep your plan active.\n\n${APP_URL}/billing\n`,
    html: shell(
      'Your payment did not go through',
      paragraph(greeting) +
        paragraph('Your latest payment did not go through. Update your card to keep your plan active.') +
        button('Update payment method', `${APP_URL}/billing`)
    ),
  };
}

export const EMAIL_TEMPLATES: TemplateName[] = ['welcome', 'receipt', 'payment_failed'];

export function isTemplateName(value: string): value is TemplateName {
  return (EMAIL_TEMPLATES as string[]).includes(value);
}
