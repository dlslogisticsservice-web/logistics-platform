/**
 * POST /api/billing/portal
 *
 * Creates a Stripe Customer Portal session so the user can manage their
 * subscription (upgrade, downgrade, cancel, update payment method).
 *
 * Returns: { url: string }
 */

import { NextRequest, NextResponse } from 'next/server';
import stripe from '@/lib/billing/stripe';
import { getTenantContext } from '@/lib/tenant/context';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    if (!process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRET_KEY === 'sk_test_placeholder') {
      return NextResponse.json(
        { success: false, message: 'Stripe is not configured.' },
        { status: 503 }
      );
    }

    const ctx = await getTenantContext(request);
    if (!ctx.organizationId) {
      return NextResponse.json({ success: false, message: 'No organization context.' }, { status: 401 });
    }

    const org = await prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { stripeCustomerId: true },
    });

    if (!org?.stripeCustomerId) {
      return NextResponse.json(
        { success: false, message: 'No Stripe customer found. Start a subscription first.' },
        { status: 404 }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: org.stripeCustomerId,
      return_url: `${appUrl}/admin/billing`,
    });

    return NextResponse.json({ success: true, url: portalSession.url });
  } catch (error: any) {
    console.error('[billing/portal] error:', error);
    return NextResponse.json(
      { success: false, message: error.message ?? 'Internal server error' },
      { status: 500 }
    );
  }
}
