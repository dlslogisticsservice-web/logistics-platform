/**
 * Limit enforcement helpers.
 *
 * Call `checkOrderLimit` / `checkDriverLimit` before creating records.
 * Both throw a structured LimitError that API routes can catch and return as 402/403.
 */

import prisma from '@/lib/prisma';
import { hasFeature, resolvePlanId, type PlanFeature } from '@/lib/billing/plans';

export class LimitError extends Error {
  readonly statusCode = 402;
  constructor(
    message: string,
    public readonly limit: number,
    public readonly current: number,
    public readonly resource: 'orders' | 'drivers'
  ) {
    super(message);
    this.name = 'LimitError';
  }
}

export class FeatureAccessError extends Error {
  readonly statusCode = 403;
  constructor(
    message: string,
    public readonly feature: PlanFeature,
    public readonly plan: string
  ) {
    super(message);
    this.name = 'FeatureAccessError';
  }
}

interface LimitCheckResult {
  allowed: boolean;
  current: number;
  limit: number;
  /** null means unlimited */
  remaining: number | null;
}

/** Fetch the org row needed for limit checks (small select) */
async function getOrgLimits(organizationId: string) {
  return prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      status: true,
      subscriptionState: true,
      subscriptionPlan: true,
      maxOrders: true,
      maxDrivers: true,
      _count: { select: { orders: true, drivers: true } },
    },
  });
}

/**
 * Guard: ensure the org is active and not past its order limit.
 * Throws `LimitError` if the limit would be exceeded.
 */
export async function checkOrderLimit(organizationId: string | null | undefined): Promise<void> {
  if (!organizationId) return; // no org context — skip (dev/test)

  const org = await getOrgLimits(organizationId);
  if (!org) return;

  if (org.status !== 'ACTIVE' || org.subscriptionState === 'EXPIRED') {
    throw new LimitError(
      'Your subscription has expired. Please renew to create new orders.',
      org.maxOrders,
      org._count.orders,
      'orders'
    );
  }

  if (org._count.orders >= org.maxOrders) {
    throw new LimitError(
      `Order limit reached (${org._count.orders} / ${org.maxOrders}). Upgrade your plan to continue.`,
      org.maxOrders,
      org._count.orders,
      'orders'
    );
  }
}

/**
 * Guard: ensure the org has not reached its driver limit.
 * Throws `LimitError` if the limit would be exceeded.
 */
export async function checkDriverLimit(organizationId: string | null | undefined): Promise<void> {
  if (!organizationId) return;

  const org = await getOrgLimits(organizationId);
  if (!org) return;

  if (org.status !== 'ACTIVE' || org.subscriptionState === 'EXPIRED') {
    throw new LimitError(
      'Your subscription has expired. Please renew to add new drivers.',
      org.maxDrivers,
      org._count.drivers,
      'drivers'
    );
  }

  if (org._count.drivers >= org.maxDrivers) {
    throw new LimitError(
      `Driver limit reached (${org._count.drivers} / ${org.maxDrivers}). Upgrade your plan to add more drivers.`,
      org.maxDrivers,
      org._count.drivers,
      'drivers'
    );
  }
}

/** Non-throwing check — useful for UI "remaining capacity" queries */
export async function getLimitStatus(organizationId: string): Promise<{
  orders: LimitCheckResult;
  drivers: LimitCheckResult;
}> {
  const org = await getOrgLimits(organizationId);
  if (!org) {
    const unlimited = { allowed: true, current: 0, limit: 0, remaining: null } as LimitCheckResult;
    return { orders: unlimited, drivers: unlimited };
  }

  const orders: LimitCheckResult = {
    allowed: org._count.orders < org.maxOrders,
    current: org._count.orders,
    limit: org.maxOrders,
    remaining: org.maxOrders - org._count.orders,
  };

  const drivers: LimitCheckResult = {
    allowed: org._count.drivers < org.maxDrivers,
    current: org._count.drivers,
    limit: org.maxDrivers,
    remaining: org.maxDrivers - org._count.drivers,
  };

  return { orders, drivers };
}

/**
 * Feature guard middleware helper.
 * In development mode, feature checks are intentionally bypassed.
 */
export async function checkFeatureAccess(
  organizationId: string | null | undefined,
  feature: PlanFeature
): Promise<void> {
  if (!organizationId) return;
  if (process.env.NODE_ENV !== 'production') return;

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      subscriptionPlan: true,
      subscriptionState: true,
      status: true,
    },
  });

  if (!org) return;

  if (org.status !== 'ACTIVE' || org.subscriptionState === 'EXPIRED') {
    throw new FeatureAccessError(
      'Your subscription is inactive. Please renew to use this feature.',
      feature,
      resolvePlanId(org.subscriptionPlan)
    );
  }

  const plan = resolvePlanId(org.subscriptionPlan);
  if (!hasFeature(plan, feature)) {
    throw new FeatureAccessError(
      `Feature "${feature}" is not available on the ${plan} plan.`,
      feature,
      plan
    );
  }
}
