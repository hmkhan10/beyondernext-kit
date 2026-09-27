'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/billing';
import { getActiveAdapter, getStripe } from '@/lib/payments';

/**
 * We need an absolute URL for the success/cancel redirects. In a Server
 * Action there is no `window`, so read the host off the incoming request,
 * with NEXT_PUBLIC_APP_URL as the override once you're on a real domain.
 */
async function getOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured;

  const h = await headers();
  const host = h.get('host') ?? 'localhost:3000';
  const protocol = h.get('x-forwarded-proto') ?? 'http';
  return `${protocol}://${host}`;
}

/**
 * Starts checkout. Server Action, so no provider secret ever reaches the
 * browser — which is the reason this isn't a client-side fetch.
 *
 * Which provider you get is decided by env vars (PAYMENT_PROVIDER first,
 * then whichever block is complete). Adding a provider to this file is not
 * part of switching providers.
 *
 * Errors are reported by redirecting back with ?error=..., not by returning
 * state: it keeps this a plain <form action>, no client component, no
 * useActionState, no hydration for a button that posts once.
 *
 * Rule for every branch below: redirect() throws, so it is never called
 * from inside a try/catch that would swallow it.
 */
export async function startCheckout(): Promise<void> {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  const adapter = getActiveAdapter();
  if (!adapter || !adapter.canCheckout()) redirect('/dashboard/billing?error=no-provider');

  const origin = await getOrigin();
  const successUrl = `${origin}/dashboard/billing?checkout=success`;
  const cancelUrl = `${origin}/dashboard/billing?checkout=cancelled`;

  let checkoutUrl: string | null = null;
  try {
    checkoutUrl = await adapter.createCheckout({
      userId: profile.id,
      email: profile.email ?? undefined,
      successUrl,
      cancelUrl,
    });
  } catch (err) {
    console.error(`[billing] ${adapter.label} checkout failed:`, err);
    redirect('/dashboard/billing?error=checkout');
  }

  redirect(checkoutUrl ?? '/dashboard/billing?error=checkout');
}

/**
 * Opens Stripe's hosted customer portal so people can change card or cancel
 * without you building any of it.
 *
 * Only Stripe has an API-backed portal worth the name. Lemon Squeezy buyers
 * manage subscriptions on the store's own hosted page; the rest either give
 * their customers a dashboard or handle cancellations themselves.
 *
 * `returnPath` is chosen by which wrapper the form calls — /dashboard/billing
 * from the billing page, /settings from settings — so every exit lands where
 * the form was submitted from.
 */
async function openPortalAt(returnPath: string): Promise<void> {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  if (!process.env.STRIPE_SECRET_KEY || !profile.billing_customer_id) {
    redirect(`${returnPath}?error=no-portal`);
  }

  let portalUrl: string | null = null;
  try {
    const origin = await getOrigin();
    const session = await getStripe().billingPortal.sessions.create({
      customer: profile.billing_customer_id!,
      return_url: `${origin}${returnPath}`,
    });
    portalUrl = session.url;
  } catch (err) {
    console.error('[billing] Portal session failed:', err);
    redirect(`${returnPath}?error=portal`);
  }

  redirect(portalUrl ?? `${returnPath}?error=portal`);
}

export async function openBillingPortal(): Promise<void> {
  await openPortalAt('/dashboard/billing');
}

export async function openCustomerPortal(): Promise<void> {
  await openPortalAt('/settings');
}
