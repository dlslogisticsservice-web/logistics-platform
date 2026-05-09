import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { logger } from '@/lib/logger';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    const events = await prisma.integrationEvent.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return NextResponse.json(events ?? []);
  } catch (error) {
    logger.warn('GET /api/events failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json([], { status: 200 });
  }
}
