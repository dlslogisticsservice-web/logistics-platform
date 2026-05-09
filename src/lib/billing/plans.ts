/**
 * Canonical plan definitions for the SaaS billing system.
 *
 * These are the source of truth for:
 *  - Per-plan limits  (maxOrders, maxDrivers, maxBranches)
 *  - Stripe price IDs (read from env so they can differ per environment)
 *  - UI-visible metadata (display name, price, features)
 *
 * Plans: FREE · BASIC · PRO
 */

export type PlanId = 'FREE' | 'BASIC' | 'PRO';

export interface PlanDefinition {
  id: PlanId;
  displayName: string;
  /** USD per month, 0 for free */
  priceUsd: number;
  /** null = unlimited */
  maxOrders: number | null;
  maxDrivers: number | null;
  maxBranches: number | null;
  /** Stripe Price ID — read from env at runtime */
  stripePriceId: string | null;
  features: string[];
  capabilities: {
    realtime: boolean;
    optimization: boolean;
  };
}

export const PLANS: Record<PlanId, PlanDefinition> = {
  FREE: {
    id: 'FREE',
    displayName: 'Free',
    priceUsd: 0,
    maxOrders: 100,
    maxDrivers: 3,
    maxBranches: 1,
    stripePriceId: null,
    features: [
      'Up to 100 orders / month',
      'Up to 3 drivers',
      '1 branch',
      'Basic tracking',
      'Email support',
    ],
    capabilities: {
      realtime: false,
      optimization: false,
    },
  },

  BASIC: {
    id: 'BASIC',
    displayName: 'Basic',
    priceUsd: 29,
    maxOrders: 600,
    maxDrivers: 8,
    maxBranches: 2,
    stripePriceId: process.env.STRIPE_PRICE_BASIC ?? null,
    features: [
      'Up to 600 orders / month',
      'Up to 8 drivers',
      '2 branches',
      'Realtime tracking',
      'Standard support',
    ],
    capabilities: {
      realtime: true,
      optimization: false,
    },
  },

  PRO: {
    id: 'PRO',
    displayName: 'Pro',
    priceUsd: 99,
    maxOrders: 2000,
    maxDrivers: 25,
    maxBranches: 5,
    stripePriceId: process.env.STRIPE_PRICE_PRO ?? null,
    features: [
      'Up to 2,000 orders / month',
      'Up to 25 drivers',
      '5 branches',
      'Realtime tracking',
      'Route optimization',
      'Analytics & reports',
      'Driver settlements',
      'Priority support',
    ],
    capabilities: {
      realtime: true,
      optimization: true,
    },
  },
};

/** Limits to apply when a subscription lapses back to FREE */
export const FREE_LIMITS = {
  maxOrders: PLANS.FREE.maxOrders!,
  maxDrivers: PLANS.FREE.maxDrivers!,
  maxBranches: PLANS.FREE.maxBranches!,
};

/** Limits to apply for BASIC */
export const BASIC_LIMITS = {
  maxOrders: PLANS.BASIC.maxOrders!,
  maxDrivers: PLANS.BASIC.maxDrivers!,
  maxBranches: PLANS.BASIC.maxBranches!,
};

/** Limits to apply for PRO */
export const PRO_LIMITS = {
  maxOrders: PLANS.PRO.maxOrders!,
  maxDrivers: PLANS.PRO.maxDrivers!,
  maxBranches: PLANS.PRO.maxBranches!,
};

/** Return DB-storable limits for a given plan */
export function limitsForPlan(plan: PlanId) {
  if (plan === 'PRO') return PRO_LIMITS;
  if (plan === 'BASIC') return BASIC_LIMITS;
  return FREE_LIMITS;
}

export type PlanFeature = 'realtime' | 'optimization';

export function hasFeature(plan: PlanId, feature: PlanFeature): boolean {
  return PLANS[plan]?.capabilities?.[feature] ?? false;
}

export function resolvePlanId(input: string | null | undefined): PlanId {
  const normalized = String(input || '').trim().toUpperCase();
  if (normalized === 'PRO') return 'PRO';
  if (normalized === 'BASIC') return 'BASIC';
  // Backward compatibility for legacy enterprise records.
  if (normalized === 'ENTERPRISE') return 'PRO';
  return 'FREE';
}

export function planFromPriceId(priceId: string | null | undefined): PlanId | null {
  const normalized = String(priceId || '').trim();
  if (!normalized) return null;
  const plan = Object.values(PLANS).find((p) => p.stripePriceId === normalized);
  return plan ? plan.id : null;
}
