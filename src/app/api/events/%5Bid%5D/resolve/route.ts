import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * POST /api/events/[id]/resolve
 * Manual resolution with mandatory auditing.
 */
export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const body = await request.json();
  const { adminId, reason } = body;

  if (!adminId || !reason) {
    return NextResponse.json({ error: 'adminId and reason are required for resolution' }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // 1. Update the Event
      const updated = await tx.integrationEvent.update({
        where: { id },
        data: {
          status: 'RESOLVED',
          lockedBy: null,
          lockedAt: null,
          errorMessage: `Resolved: ${reason}`
        }
      });

      // 2. Log Audit
      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: 'RESOLVE_EVENT',
          entityType: 'IntegrationEvent',
          entityId: id,
          reason,
          metadata: { finalStatus: 'RESOLVED' }
        }
      });

      return updated;
    });

    return NextResponse.json({ success: true, event: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
