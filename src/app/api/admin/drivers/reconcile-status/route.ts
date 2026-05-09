import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

const TERMINAL_STATUSES = ['DELIVERED', 'FAILED'];

export async function POST() {
  try {
    const drivers = await prisma.driver.findMany({
      select: {
        id: true,
        name: true,
        status: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    let updatedCount = 0;
    const results: Array<{ id: string; name: string; from: string; to: string; activeOrders: number }> = [];

    for (const driver of drivers) {
      const activeOrders = await prisma.order.count({
        where: {
          driverId: driver.id,
          status: {
            notIn: TERMINAL_STATUSES,
          },
        },
      });

      const nextStatus = activeOrders === 0 ? 'AVAILABLE' : 'BUSY';
      if (driver.status !== nextStatus) {
        await prisma.driver.update({
          where: { id: driver.id },
          data: { status: nextStatus },
        });

        updatedCount += 1;
        results.push({
          id: driver.id,
          name: driver.name,
          from: driver.status,
          to: nextStatus,
          activeOrders,
        });

        if (nextStatus === 'AVAILABLE') {
          console.log(`Driver ${driver.name} reset to AVAILABLE`);
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        scannedDrivers: drivers.length,
        updatedDrivers: updatedCount,
        updates: results,
      },
    });
  } catch (error) {
    console.error('Driver status reconciliation error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
