import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * POST /api/events/[id]/retry
 * Manual recovery action for DLQ with Audit Logging.
 */
export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  const { id } = params;
  const body = await request.json();
  const { adminId, reason } = body;

  if (!adminId) {
    return NextResponse.json({ error: 'adminId is required for audit trail' }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      // 1. Update the Event
      const updated = await tx.integrationEvent.update({
        where: { id },
        data: {
          status: 'PENDING',
          retryCount: 0,
          nextRetryAt: new Date(),
          errorMessage: null,
          lockedBy: null,
          lockedAt: null
        }
      });

      // 2. Log the Audit Entry
      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: 'RETRY_EVENT',
          entityType: 'IntegrationEvent',
          entityId: id,
          reason: reason || 'Manual retry from dashboard',
          metadata: { previousStatus: 'FAILED_PERMANENT' }
        }
      });

      return updated;
    });

    return NextResponse.json({ success: true, event: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
