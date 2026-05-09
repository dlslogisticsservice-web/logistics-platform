import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * GET /api/audit-logs
 * Retrieves manual intervention history.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const entityId = searchParams.get('entityId');

  try {
    const logs = await prisma.adminAuditLog.findMany({
      where: entityId ? { entityId } : {},
      orderBy: { createdAt: 'desc' },
      take: 50
    });

    return NextResponse.json(logs);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
