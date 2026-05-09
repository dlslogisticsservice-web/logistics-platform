import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;

    await prisma.$transaction(async (tx) => {
       await tx.wallet.deleteMany({ where: { ownerId: id, ownerType: 'MERCHANT' } });
       await tx.merchant.delete({ where: { id } });
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const data = await request.json();

    const existing = await prisma.merchant.findUnique({
      where: { id },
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
      where: { id },
      data: updateData
    });

    if ((existing as any).shippingStatus !== 'ACTIVE' && nextStatus === 'ACTIVE') {
      await prisma.wallet.upsert({
        where: { ownerId: id },
        update: {},
        create: {
          organizationId: merchant.organizationId || null,
          ownerId: id,
          ownerType: 'MERCHANT',
        },
      });
    }

    return NextResponse.json({ success: true, data: merchant });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}
