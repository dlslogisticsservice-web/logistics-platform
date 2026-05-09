/**
 * POST /api/billing/checkout
 *
 * Creates a Paymob checkout intention for the requested plan and returns the
 * hosted checkout URL.
 *
 * Body: { plan: 'basic' | 'pro' } or { planId: 'BASIC' | 'PRO' }
 */

import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { PLANS, resolvePlanId } from '@/lib/billing/plans';
import {
  buildPaymobBillingData,
  createPaymobIntention,
  getPaymobCurrency,
  getPaymobIntegrationId,
  getPaymobPlanAmountCents,
} from '@/lib/billing/paymob';
import { getTenantContext } from '@/lib/tenant/context';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  let billingPaymentId: string | null = null;

  try {
    const body = await request.json() as { plan?: string; planId?: string };
    const planId = resolvePlanId(body.plan ?? body.planId);

    const plan = PLANS[planId];
    if (!plan || plan.id === 'FREE') {
      return NextResponse.json(
        { success: false, message: 'Please select a paid plan.' },
        { status: 400 }
      );
    }

    const ctx = await getTenantContext(request);
    if (!ctx.organizationId) {
      return NextResponse.json({ success: false, message: 'No organization context found.' }, { status: 401 });
    }

    const org = await prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: { id: true, name: true, country: true, currency: true },
    });
    if (!org) {
      return NextResponse.json({ success: false, message: 'Organization not found.' }, { status: 404 });
    }

    const amountCents = getPaymobPlanAmountCents(plan.id);
    const currency = getPaymobCurrency(org.currency);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || request.nextUrl.origin;
    const now = new Date();
    const billingPayment = { id: randomUUID() };

    await prisma.$executeRawUnsafe(
      `INSERT INTO "BillingPayment" ("id", "organizationId", "provider", "plan", "status", "amountCents", "currency", "createdAt", "updatedAt") VALUES (?, ?, 'PAYMOB', ?, 'PENDING', ?, ?, ?, ?)`,
      billingPayment.id,
      org.id,
      plan.id,
      amountCents,
      currency,
      now,
      now,
    );

    billingPaymentId = billingPayment.id;

    const intention = await createPaymobIntention({
      amount: amountCents,
      currency,
      paymentMethods: [getPaymobIntegrationId()],
      billingData: buildPaymobBillingData({
        organizationName: org.name,
        country: org.country,
      }),
      specialReference: billingPayment.id,
      notificationUrl: `${appUrl}/api/billing/webhook`,
      redirectionUrl: `${appUrl}/admin/billing?status=processing`,
      items: [
        {
          name: `${plan.displayName} plan`,
          amount: amountCents,
          description: `${plan.displayName} billing plan upgrade`,
          quantity: 1,
        },
      ],
    });

    await prisma.$executeRawUnsafe(
      `UPDATE "BillingPayment" SET "paymobOrderId" = ?, "checkoutUrl" = ?, "updatedAt" = ? WHERE "id" = ?`,
      intention.orderId,
      intention.checkoutUrl,
      new Date(),
      billingPayment.id,
    );

    return NextResponse.json({
      success: true,
      url: intention.checkoutUrl,
      paymentId: billingPayment.id,
    });
  } catch (error: unknown) {
    if (billingPaymentId) {
      await prisma.$executeRawUnsafe(
        `UPDATE "BillingPayment" SET "status" = 'FAILED', "updatedAt" = ? WHERE "id" = ? AND "status" = 'PENDING'`,
        new Date(),
        billingPaymentId,
      );
    }

    console.error('[billing/checkout] error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}
