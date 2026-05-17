import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (_request: Request, context: { params: Promise<{ id: string }> }, authCtx) => {
  try {
    const organizationId = authCtx.organizationId;
    if (!organizationId) return NextResponse.json({ success: false }, { status: 401 });
    
    const { id } = await context.params;

    const merchant = await prisma.merchant.findUnique({
      where: { id, organizationId },
      include: {
         orders: {
            orderBy: { createdAt: 'desc' }
         }
      }
    });

    if (!merchant) {
       return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });
    }

    const wallet = await prisma.wallet.findFirst({
        where: { ownerId: merchant.id, ownerType: 'MERCHANT' }
    });

    return NextResponse.json({ success: true, data: { ...merchant, wallet } });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'ACCOUNTANT'], allowDevFallback: true });
