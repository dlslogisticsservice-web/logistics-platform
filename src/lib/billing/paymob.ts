import crypto from 'node:crypto';

import { PLANS, resolvePlanId, type PlanId } from '@/lib/billing/plans';

type PaymobBillingData = {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  apartment: string;
  floor: string;
  street: string;
  building: string;
  city: string;
  state: string;
  country: string;
  postal_code: string;
};

type PaymobIntentionInput = {
  amount: number;
  currency: string;
  paymentMethods: number[];
  billingData: PaymobBillingData;
  specialReference: string;
  notificationUrl: string;
  redirectionUrl: string;
  items: Array<{ name: string; amount: number; description: string; quantity: number }>;
};

type PaymobIntentionResponse = {
  client_secret?: string;
  clientSecret?: string;
  intention_order_id?: number | string;
  intentionOrderId?: number | string;
  id?: number | string;
};

const PAYMOB_HMAC_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order.id',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
] as const;

export function getPaymobBaseUrl() {
  return (process.env.PAYMOB_BASE_URL ?? 'https://accept.paymob.com').replace(/\/$/, '');
}

export function getPaymobCurrency(fallbackCurrency?: string | null) {
  return (process.env.PAYMOB_CURRENCY ?? fallbackCurrency ?? 'EGP').toUpperCase();
}

export function getPaymobPlanAmountCents(input: string): number {
  const planId = resolvePlanId(input);
  const envKey = planId === 'PRO' ? 'PAYMOB_PLAN_PRO_AMOUNT_CENTS' : 'PAYMOB_PLAN_BASIC_AMOUNT_CENTS';
  const envValue = Number(process.env[envKey]);
  if (Number.isFinite(envValue) && envValue > 0) {
    return Math.round(envValue);
  }

  const fallbackPlan = PLANS[planId as PlanId] ?? PLANS.FREE;
  return Math.round(fallbackPlan.priceUsd * 100);
}

export function getPaymobIntegrationId() {
  const integrationId = Number(process.env.PAYMOB_INTEGRATION_ID);
  if (!Number.isInteger(integrationId) || integrationId <= 0) {
    throw new Error('PAYMOB_INTEGRATION_ID is not configured.');
  }
  return integrationId;
}

export function getPaymobPublicKey() {
  const publicKey = process.env.PAYMOB_PUBLIC_KEY?.trim();
  if (!publicKey) {
    throw new Error('PAYMOB_PUBLIC_KEY is not configured.');
  }
  return publicKey;
}

export function buildPaymobBillingData(input: {
  organizationName: string;
  email?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
}): PaymobBillingData {
  const nameParts = input.organizationName.trim().split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] ?? 'Billing';
  const lastName = nameParts.slice(1).join(' ') || 'Team';

  return {
    first_name: firstName,
    last_name: lastName,
    email: input.email?.trim() || 'billing@logistics.local',
    phone_number: input.phone?.trim() || '+201000000000',
    apartment: 'NA',
    floor: 'NA',
    street: 'NA',
    building: 'NA',
    city: input.city?.trim() || 'Cairo',
    state: input.state?.trim() || 'Cairo',
    country: input.country?.trim() || 'EG',
    postal_code: '00000',
  };
}

export async function createPaymobIntention(input: PaymobIntentionInput) {
  const secretKey = process.env.PAYMOB_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('PAYMOB_SECRET_KEY is not configured.');
  }

  const response = await fetch(`${getPaymobBaseUrl()}/v1/intention/`, {
    method: 'POST',
    headers: {
      Authorization: `Token ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency,
      payment_methods: input.paymentMethods,
      billing_data: input.billingData,
      special_reference: input.specialReference,
      notification_url: input.notificationUrl,
      redirection_url: input.redirectionUrl,
      items: input.items,
      expiration: 3600,
    }),
  });

  const payload = await response.json().catch(() => null) as PaymobIntentionResponse | null;
  if (!response.ok || !payload) {
    throw new Error(`Paymob intention failed with status ${response.status}.`);
  }

  const clientSecret = payload.client_secret ?? payload.clientSecret;
  if (!clientSecret) {
    throw new Error('Paymob did not return a client secret.');
  }

  const orderId = payload.intention_order_id ?? payload.intentionOrderId ?? payload.id;
  if (orderId == null) {
    throw new Error('Paymob did not return an order identifier.');
  }

  return {
    clientSecret,
    orderId: String(orderId),
    checkoutUrl: `${getPaymobBaseUrl()}/unifiedcheckout/?publicKey=${encodeURIComponent(getPaymobPublicKey())}&clientSecret=${encodeURIComponent(clientSecret)}`,
  };
}

function readNestedValue(source: Record<string, unknown>, path: string): string {
  const value = path.split('.').reduce<unknown>((current, key) => {
    if (current && typeof current === 'object') {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, source);

  if (value == null) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

export function verifyPaymobHmac(payload: Record<string, unknown>, providedHmac: string | null | undefined) {
  const secret = process.env.PAYMOB_HMAC_SECRET?.trim();
  if (!secret) {
    return true;
  }

  if (!providedHmac) {
    return false;
  }

  const transaction = (payload.obj && typeof payload.obj === 'object')
    ? payload.obj as Record<string, unknown>
    : payload;

  if (transaction.error_occured == null && transaction.error_occurred != null) {
    transaction.error_occured = transaction.error_occurred;
  }

  const content = PAYMOB_HMAC_FIELDS
    .map((field) => readNestedValue(transaction, field))
    .join('');

  const calculated = crypto.createHmac('sha512', secret).update(content).digest('hex');
  const provided = String(providedHmac).trim().toLowerCase();
  if (provided.length !== calculated.length) {
    return false;
  }

  return crypto.timingSafeEqual(Buffer.from(calculated), Buffer.from(provided));
}