import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const organizationId = request.headers.get('x-organization-id');

    const transactions = await prisma.transaction.findMany({
      where: organizationId ? { wallet: { organizationId } } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        wallet: true
      }
    });

    const wallets = await prisma.wallet.findMany({
      where: organizationId ? { organizationId } : {}
    });

    const totalCOD = wallets
        .filter(w => w.ownerType === 'MERCHANT')
        .reduce((sum, w) => sum + w.balance + w.pendingBalance, 0);

    const companyRevenue = await prisma.transaction.aggregate({
        where: { 
           type: 'COMMISSION_FEE', 
           status: 'COMPLETED',
           ...(organizationId ? { wallet: { organizationId } } : {})
        },
        _sum: { amount: true }
    });

    return NextResponse.json({ 
        success: true, 
        data: { 
            transactions,
            kpis: {
                totalCOD: totalCOD || 0,
                companyRevenue: companyRevenue._sum.amount || 0,
                activeWallets: wallets.length
            }
        } 
    });
  } catch (error) {
    console.error("Fetch finance error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'ACCOUNTANT'] });
