import { NextRequest, NextResponse } from 'next/server';

import { limitsForPlan, resolvePlanId } from '@/lib/billing/plans';
import { verifyPaymobHmac } from '@/lib/billing/paymob';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function resolvePaymentStatus(transaction: Record<string, unknown>) {
  const success = transaction.success === true;
  const pending = transaction.pending === true;
  if (success && !pending) return 'PAID';
  if (pending) return 'PENDING';
  return 'FAILED';
}

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ success: false, message: 'Invalid JSON payload.' }, { status: 400 });
  }

  const providedHmac = request.nextUrl.searchParams.get('hmac')
    ?? request.headers.get('x-paymob-hmac')
    ?? (typeof payload.hmac === 'string' ? payload.hmac : null);

  if (!verifyPaymobHmac(payload, providedHmac)) {
    return NextResponse.json({ success: false, message: 'Invalid Paymob signature.' }, { status: 401 });
  }

  try {
    const transaction = (payload.obj && typeof payload.obj === 'object')
      ? payload.obj as Record<string, unknown>
      : payload;

    const order = (transaction.order && typeof transaction.order === 'object')
      ? transaction.order as Record<string, unknown>
      : {};

    const paymobOrderId = order.id != null ? String(order.id) : null;
    const transactionId = transaction.id != null ? String(transaction.id) : null;

    if (!paymobOrderId) {
      return NextResponse.json({ success: false, message: 'Missing Paymob order id.' }, { status: 400 });
    }

    const rows = await prisma.$queryRawUnsafe<Array<{ id: string; organizationId: string; plan: string }>>(
      `SELECT "id", "organizationId", "plan" FROM "BillingPayment" WHERE "paymobOrderId" = ? LIMIT 1`,
      paymobOrderId,
    );

    const payment = rows[0] ?? null;

    if (!payment) {
      return NextResponse.json({ success: false, message: 'Payment record not found.' }, { status: 404 });
    }

    const status = resolvePaymentStatus(transaction);

    await prisma.$executeRawUnsafe(
      `UPDATE "BillingPayment" SET "paymentId" = ?, "status" = ?, "updatedAt" = ? WHERE "id" = ?`,
      transactionId,
      status,
      new Date(),
      payment.id,
    );

    if (status === 'PAID') {
      const planId = resolvePlanId(payment.plan);
      const limits = limitsForPlan(planId);

      await prisma.organization.update({
        where: { id: payment.organizationId },
        data: {
          subscriptionPlan: planId,
          subscriptionState: 'ACTIVE',
          maxOrders: limits.maxOrders,
          maxDrivers: limits.maxDrivers,
          maxBranches: limits.maxBranches,
        },
      });
    }

    return NextResponse.json({ received: true, status });
  } catch (error: unknown) {
    console.error('[billing/webhook] error:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Webhook handler error' },
      { status: 500 }
    );
  }
}