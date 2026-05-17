import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';

export const DELETE = withAuth(async (_request: Request, context: { params: Promise<{ id: string }> }, authCtx) => {
  try {
    const organizationId = authCtx.organizationId;
    if (!organizationId) return NextResponse.json({ success: false }, { status: 401 });
    
    // We must await context.params in Next.js 15
    const { id } = await context.params;

    await prisma.$transaction(async (tx) => {
       await tx.wallet.deleteMany({ where: { ownerId: id, ownerType: 'MERCHANT' } });
       await tx.merchant.delete({ where: { id, organizationId } });
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN'], allowDevFallback: true });

export const PATCH = withAuth(async (request: Request, context: { params: Promise<{ id: string }> }, authCtx) => {
  try {
    const organizationId = authCtx.organizationId;
    if (!organizationId) return NextResponse.json({ success: false }, { status: 401 });

    const { id } = await context.params;
    const data = await request.json();

    const existing = await prisma.merchant.findUnique({
      where: { id, organizationId },
      select: { id: true, shippingStatus: true, shippingApiKeyEnabled: true } as any,
    });

    if (!existing) {
      return NextResponse.json({ success: false, message: 'Merchant not found' }, { status: 404 });
    }

    const nextStatus = data.shippingStatus || (existing as any).shippingStatus;
    const nextApiKeyEnabled =
      data.shippingApiKeyEnabled !== undefined
        ? !!data.shippingApiKeyEnabled
        : !!(existing as any).shippingApiKeyEnabled;

    const updateData: any = {
      ...data,
      shippingActivatedAt:
        nextStatus === 'ACTIVE'
          ? (data.shippingActivatedAt || new Date())
          : data.shippingActivatedAt,
    };

    if (nextStatus === 'ACTIVE' && nextApiKeyEnabled && !data.shippingApiKey) {
      updateData.shippingApiKey = crypto.randomUUID();
    }

    const merchant = await prisma.merchant.update({
      where: { id, organizationId },
      data: updateData
    });

    if ((existing as any).shippingStatus !== 'ACTIVE' && nextStatus === 'ACTIVE') {
      await prisma.wallet.upsert({
        where: { ownerId: id },
        update: {},
        create: {
          organizationId,
          ownerId: id,
          ownerType: 'MERCHANT',
        },
      });
    }

    return NextResponse.json({ success: true, data: merchant });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'ACCOUNTANT'], allowDevFallback: true });
