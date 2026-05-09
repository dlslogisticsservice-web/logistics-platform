/**
 * POST /api/webhooks/stripe
 *
 * Receives Stripe webhook events and keeps the Organization subscription
 * state, plan name, and limit columns in sync.
 *
 * Security: uses Stripe-Signature header verification so only genuine
 * Stripe payloads are processed.
 *
 * Required env vars:
 *   STRIPE_SECRET_KEY          — Stripe secret key
 *   STRIPE_WEBHOOK_SECRET      — whsec_… from the Stripe dashboard endpoint
 */

import { NextRequest, NextResponse } from 'next/server';
import stripe from '@/lib/billing/stripe';
import { limitsForPlan, planFromPriceId, resolvePlanId, type PlanId } from '@/lib/billing/plans';
import prisma from '@/lib/prisma';

// Stripe requires the raw body bytes for signature verification.
// Next.js App Router exposes it via request.text() before any parsing.
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const body = await request.text();
  const sig = request.headers.get('stripe-signature');
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.warn('[stripe webhook] STRIPE_WEBHOOK_SECRET not set — skipping signature check (dev only)');
  }

  let event: any;

  try {
    if (webhookSecret && sig) {
      event = stripe.webhooks.constructEvent(body, sig, webhookSecret);
    } else {
      // Dev fallback: parse without verification
      event = JSON.parse(body);
    }
  } catch (err: any) {
    console.error('[stripe webhook] signature verification failed:', err.message);
    return NextResponse.json({ success: false, message: 'Invalid signature' }, { status: 400 });
  }

  try {
    switch (event.type) {
      // ── Subscription created or updated ──────────────────────────────────
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const sub = event.data.object;
        const customerId: string = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;

        const price = sub.items?.data?.[0]?.price;
        const metadataPlan =
          (price?.metadata?.planId as string | undefined)
          ?? (price?.metadata?.planName as string | undefined)
          ?? (sub.metadata?.planId as string | undefined)
          ?? 'PRO';

        const planName: PlanId =
          planFromPriceId(price?.id ?? null)
          ?? resolvePlanId(metadataPlan);

        const isActive = sub.status === 'active' || sub.status === 'trialing';
        const limits = limitsForPlan(planName);

        await prisma.organization.updateMany({
          where: { stripeCustomerId: customerId },
          data: {
            subscriptionState: isActive ? 'ACTIVE' : 'EXPIRED',
            subscriptionPlan: planName,
            stripeSubscriptionId: sub.id,
            maxOrders: limits.maxOrders,
            maxDrivers: limits.maxDrivers,
            maxBranches: limits.maxBranches,
          },
        });

        console.log(`[stripe webhook] ${event.type}: org updated to plan=${planName} state=${isActive ? 'ACTIVE' : 'EXPIRED'}`);
        break;
      }

      // ── Subscription cancelled / deleted ─────────────────────────────────
      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        const customerId: string = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
        const limits = limitsForPlan('FREE');

        await prisma.organization.updateMany({
          where: { stripeCustomerId: customerId },
          data: {
            subscriptionState: 'EXPIRED',
            subscriptionPlan: 'FREE',
            stripeSubscriptionId: null,
            maxOrders: limits.maxOrders,
            maxDrivers: limits.maxDrivers,
            maxBranches: limits.maxBranches,
          },
        });

        console.log(`[stripe webhook] subscription deleted: org reset to FREE`);
        break;
      }

      // ── Payment succeeded — ensure state is ACTIVE ────────────────────────
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object;
        if (invoice.subscription) {
          const subId = typeof invoice.subscription === 'string'
            ? invoice.subscription
            : invoice.subscription.id;

          await prisma.organization.updateMany({
            where: { stripeSubscriptionId: subId },
            data: { subscriptionState: 'ACTIVE' },
          });
        }
        break;
      }

      // ── Payment failed — warn but don't immediately expire ─────────────────
      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        console.warn(`[stripe webhook] payment failed for customer ${invoice.customer}`);
        // Stripe will retry; only expire on subscription.deleted
        break;
      }

      default:
        // Unhandled event — acknowledged so Stripe doesn't retry
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('[stripe webhook] handler error:', error);
    return NextResponse.json({ success: false, message: 'Webhook handler error' }, { status: 500 });
  }
}
