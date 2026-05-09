import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

function toDateKey(value: Date) {
  return value.toISOString().slice(0, 10);
}

export async function GET(request: Request) {
  try {
    const organizationId = request.headers.get('x-organization-id');

    const transactions = await prisma.transaction.findMany({
      where: {
        status: 'COMPLETED',
        ...(organizationId
          ? {
              wallet: {
                is: {
                  organizationId,
                },
              },
            }
          : {}),
      },
      select: {
        amountMinor: true,
        referenceType: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const byDay = new Map<
      string,
      {
        date: string;
        totalCOD: bigint;
        totalCommission: bigint;
        totalDriverEarnings: bigint;
      }
    >();

    for (const transaction of transactions) {
      const date = toDateKey(transaction.createdAt);
      const bucket = byDay.get(date) || {
        date,
        totalCOD: 0n,
        totalCommission: 0n,
        totalDriverEarnings: 0n,
      };

      if (transaction.referenceType === 'COD') {
        bucket.totalCOD += transaction.amountMinor;
      } else if (transaction.referenceType === 'COMMISSION') {
        bucket.totalCommission += transaction.amountMinor;
      } else if (transaction.referenceType === 'DRIVER_EARNING') {
        bucket.totalDriverEarnings += transaction.amountMinor;
      }

      byDay.set(date, bucket);
    }

    const data = Array.from(byDay.values())
      .map((item) => ({
        date: item.date,
        totalCOD: Number(item.totalCOD),
        totalCommission: Number(item.totalCommission),
        totalDriverEarnings: Number(item.totalDriverEarnings),
      }))
      .sort((left, right) => left.date.localeCompare(right.date));

    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error('Fetch finance chart error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
