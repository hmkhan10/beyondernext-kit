import { NextResponse } from 'next/server';
import { getAuthenticatedUser, unauthorized, badRequest, serverError } from '@/lib/auth/route-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe, stripeEnabled, billingReturnUrl } from '@/lib/billing/stripe';

/**
 * Opens the Stripe customer portal so a user can change their card, download
 * invoices, or cancel without contacting support.
 */
export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return unauthorized();

  if (!stripeEnabled()) {
    return badRequest(
      'Billing is not configured. Set STRIPE_SECRET_KEY and the STRIPE_PRICE_* variables.'
    );
  }

  const supabase = createAdminClient();
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('provider_customer_id')
    .eq('user_id', user.id)
    .maybeSingle();

  const customerId = subscription?.provider_customer_id;
  if (!customerId) {
    return badRequest('No billing account yet. Subscribe to a plan first.');
  }

  const baseUrl = billingReturnUrl(new URL(request.url).origin);
  const stripe = getStripe();

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${baseUrl}/billing`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error('[billing:portal] Failed:', err);
    return serverError('Could not open the billing portal.');
  }
}
