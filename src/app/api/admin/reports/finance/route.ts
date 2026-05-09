import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const organizationId = request.headers.get('x-organization-id');
    const walletScope = organizationId
      ? {
          wallet: {
            is: {
              organizationId,
            },
          },
        }
      : {};

    const [totalCODResult, totalCommissionResult, totalDriverEarningsResult, totalPendingResult, totalAvailableResult] =
      await Promise.all([
        prisma.transaction.aggregate({
          where: {
            referenceType: 'COD',
            ...walletScope,
          },
          _sum: {
            amountMinor: true,
          },
        }),
        prisma.transaction.aggregate({
          where: {
            referenceType: 'COMMISSION',
            ...walletScope,
          },
          _sum: {
            amountMinor: true,
          },
        }),
        prisma.transaction.aggregate({
          where: {
            referenceType: 'DRIVER_EARNING',
            ...walletScope,
          },
          _sum: {
            amountMinor: true,
          },
        }),
        prisma.transaction.aggregate({
          where: {
            phase: 'PENDING',
            ...walletScope,
          },
          _sum: {
            amountMinor: true,
          },
        }),
        prisma.transaction.aggregate({
          where: {
            phase: 'AVAILABLE',
            ...walletScope,
          },
          _sum: {
            amountMinor: true,
          },
        }),
      ]);

    return NextResponse.json(
      {
        totalCOD: Number(totalCODResult._sum.amountMinor ?? 0n),
        totalCommission: Number(totalCommissionResult._sum.amountMinor ?? 0n),
        totalDriverEarnings: Number(totalDriverEarningsResult._sum.amountMinor ?? 0n),
        totalPending: Number(totalPendingResult._sum.amountMinor ?? 0n),
        totalAvailable: Number(totalAvailableResult._sum.amountMinor ?? 0n),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Fetch finance reports error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
