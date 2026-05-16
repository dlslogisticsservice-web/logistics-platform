import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const role = request.headers.get('x-user-role');
    const organizationId = request.headers.get('x-organization-id');

    const isGlobal = role === 'SUPER_ADMIN';

    // Parallel aggregate queries for max scaling speed
    const [ordersCount, activeUsers, revenueMetrics, activeMerchants] = await Promise.all([
       prisma.order.count({
          where: isGlobal ? {} : { organizationId: organizationId as string }
       }),
       prisma.user.count({
          where: isGlobal ? {} : { organizationId: organizationId as string }
       }),
       prisma.transaction.aggregate({
          _sum: { amount: true },
          where: {
             type: 'CREDIT',
             ...(isGlobal ? {} : { wallet: { organizationId: organizationId as string } })
          }
       }),
       prisma.merchant.count({
          where: isGlobal ? {} : { organizationId: organizationId as string }
       })
    ]);

    return NextResponse.json({
        success: true,
        data: {
           totalOrders: ordersCount,
           activeUsers,
           totalRevenue: revenueMetrics._sum.amount || 0,
           activeMerchants
        }
    });

  } catch (error) {
    console.error("Stats aggregation failed", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'ACCOUNTANT'] });
