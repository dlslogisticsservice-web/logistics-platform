import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * GET /api/events/dlq
 * Returns all events that have exhausted their retries (FAILED_PERMANENT).
 */
export async function GET() {
  try {
    const events = await prisma.integrationEvent.findMany({
      where: {
        status: { in: ['FAILED_PERMANENT', 'FAILED'] }
      },
      include: {
        logs: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json(events);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
