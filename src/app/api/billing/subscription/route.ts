/**
 * GET /api/billing/subscription
 *
 * Returns the current organization's subscription status, plan limits,
 * and live usage counts — used by the billing admin page.
 */

import { NextRequest, NextResponse } from 'next/server';
import { getTenantContext } from '@/lib/tenant/context';
import { getLimitStatus } from '@/lib/billing/limits';
import { PLANS } from '@/lib/billing/plans';
import prisma from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const ctx = await getTenantContext(request);
    if (!ctx.organizationId) {
      return NextResponse.json({ success: false, message: 'No organization context.' }, { status: 401 });
    }

    const org = await prisma.organization.findUnique({
      where: { id: ctx.organizationId },
      select: {
        id: true,
        name: true,
        subscriptionPlan: true,
        subscriptionState: true,
        maxOrders: true,
        maxDrivers: true,
        maxBranches: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        tenant: { select: { id: true } },
        _count: { select: { orders: true, drivers: true, branches: true } },
      },
    });

    if (!org) {
      return NextResponse.json({ success: false, message: 'Organization not found.' }, { status: 404 });
    }

    const planDef = PLANS[org.subscriptionPlan as keyof typeof PLANS] ?? PLANS.FREE;

    return NextResponse.json({
      success: true,
      data: {
        tenantId: org.tenant?.id ?? ctx.tenantId,
        plan: org.subscriptionPlan,
        state: org.subscriptionState,
        hasStripeCustomer: !!org.stripeCustomerId,
        hasActiveSubscription: !!org.stripeSubscriptionId,
        limits: {
          maxOrders: org.maxOrders,
          maxDrivers: org.maxDrivers,
          maxBranches: org.maxBranches,
        },
        usage: {
          orders: org._count.orders,
          drivers: org._count.drivers,
          branches: org._count.branches,
        },
        planMeta: {
          displayName: planDef.displayName,
          priceUsd: planDef.priceUsd,
          features: planDef.features,
        },
        availablePlans: Object.values(PLANS).map((p) => ({
          id: p.id,
          displayName: p.displayName,
          priceUsd: p.priceUsd,
          maxOrders: p.maxOrders,
          maxDrivers: p.maxDrivers,
          maxBranches: p.maxBranches,
          features: p.features,
          available: !!p.stripePriceId || p.id === 'FREE',
        })),
      },
    });
  } catch (error: any) {
    console.error('[billing/subscription] error:', error);
    return NextResponse.json(
      { success: false, message: error.message ?? 'Internal server error' },
      { status: 500 }
    );
  }
}
