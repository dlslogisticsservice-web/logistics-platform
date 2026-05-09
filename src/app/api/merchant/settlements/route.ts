import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const merchantId = searchParams.get('merchantId');

    if (!merchantId) {
      return NextResponse.json({ error: 'merchantId is required' }, { status: 400 });
    }

    const [merchant, settlements, orderStats] = await Promise.all([
      prisma.merchant.findUnique({
        where: { id: merchantId },
        select: { id: true, name: true, companyName: true, balance: true },
      }),
      (prisma.settlement as any).findMany({
        where: { merchantId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.order.groupBy({
        by: ['status'],
        where: { merchantId },
        _count: { status: true },
        _sum: { codAmount: true },
      }),
    ]);

    if (!merchant) {
      return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });
    }

    const deliveredStats = orderStats.find(s => s.status === 'DELIVERED');
    const totalCollected = deliveredStats?._sum?.codAmount || 0;
    const totalOrders    = orderStats.reduce((s, r) => s + r._count.status, 0);
    const deliveredCount = deliveredStats?._count?.status || 0;

    return NextResponse.json({
      merchant,
      settlements,
      summary: { totalCollected, totalOrders, deliveredCount, balance: merchant.balance },
    });
  } catch (error: any) {
    console.error('[Merchant Settlements]', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
