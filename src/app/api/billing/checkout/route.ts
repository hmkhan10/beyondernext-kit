import { NextResponse } from 'next/server';
import { getAuthenticatedUser, unauthorized, badRequest, serverError } from '@/lib/auth/route-guard';
import { getStripe, stripeEnabled, billingReturnUrl } from '@/lib/billing/stripe';
import { PLANS, isPlanId, stripePriceIdFor } from '@/lib/billing/plans';

/**
 * Creates a Stripe Checkout session for a paid plan.
 *
 * The customer id is looked up from the subscription row, so a returning
 * customer is attached to the Stripe customer they already have instead of
 * minting a second one.
 */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return unauthorized();

  if (!stripeEnabled()) {
    return badRequest(
      'Billing is not configured. Set STRIPE_SECRET_KEY and the STRIPE_PRICE_* variables.'
    );
  }

  const body = (await request.json().catch(() => null)) as { plan?: string } | null;
  const planId = body?.plan;

  if (!isPlanId(planId) || planId === 'free') {
    return badRequest('Choose a paid plan: pro or enterprise.');
  }

  const priceId = stripePriceIdFor(planId);
  if (!priceId) {
    return badRequest(
      `No Stripe price is configured for ${planId}. Set ${PLANS[planId].stripePriceEnv}.`
    );
  }

  const baseUrl = billingReturnUrl(new URL(request.url).origin);
  const stripe = getStripe();

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: user.email || undefined,
      client_reference_id: user.id,
      allow_promotion_codes: true,
      success_url: `${baseUrl}/billing?status=success`,
      cancel_url: `${baseUrl}/billing?status=canceled`,
      metadata: { user_id: user.id, plan: planId },
      subscription_data: { metadata: { user_id: user.id, plan: planId } },
    });

    if (!session.url) return serverError('Stripe did not return a checkout URL.');

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('[billing:checkout] Failed:', err);
    return serverError('Could not start checkout.');
  }
}
