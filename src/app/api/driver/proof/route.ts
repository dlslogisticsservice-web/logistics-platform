import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getTenantContext } from '@/lib/tenant/context';
import { appendShipmentLog } from '@/lib/shipping/workflow';

export async function POST(request: Request) {
  try {
    const { orderId, driverId, photoBase64, note } = await request.json();

    if (!orderId || !photoBase64) {
      return NextResponse.json({ error: 'orderId and photoBase64 are required' }, { status: 400 });
    }

    // Validate order belongs to driver and get org context
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, driverId: true, status: true, trackingId: true, organizationId: true, tenantId: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (driverId && order.driverId !== driverId) {
      return NextResponse.json({ error: 'Not authorized' }, { status: 403 });
    }

    const tenantContext = await getTenantContext(request);
    if (tenantContext.organizationId && order.organizationId && tenantContext.organizationId !== order.organizationId) {
      return NextResponse.json({ error: 'Order is outside current organization scope' }, { status: 403 });
    }

    // Store proof as JSON in notes field (preserve existing storage mechanism)
    const proofData = JSON.stringify({
      type: 'PROOF_OF_DELIVERY',
      photo: photoBase64,
      note: note || '',
      timestamp: new Date().toISOString(),
      driverId,
    });

    await prisma.order.update({
      where: { id: orderId },
      data: { notes: proofData },
    });

    // Write timeline entry so POD submission appears in the order history
    await appendShipmentLog({
      orderId,
      status: order.status,
      updatedBy: 'DRIVER_APP',
      note: `Proof of delivery submitted${note ? `: ${String(note).trim()}` : ''}`,
      actorId: driverId || order.driverId || null,
      actorType: 'DRIVER',
      metadata: {
        podType: 'PROOF_OF_DELIVERY',
        hasPhoto: true,
        note: note || null,
        driverId: driverId || order.driverId || null,
        submittedAt: new Date().toISOString(),
      },
      organizationId: order.organizationId ?? tenantContext.organizationId ?? null,
      tenantId: order.tenantId ?? tenantContext.tenantId ?? null,
    });

    return NextResponse.json({ success: true, trackingId: order.trackingId });
  } catch (error: any) {
    console.error('[Proof of Delivery]', error);
    return NextResponse.json({ error: 'Failed to save proof' }, { status: 500 });
  }
}
