import { NextResponse } from 'next/server';
import { apiError, apiSuccess } from '@/lib/apiResponse';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { OrderService, OrderServiceError } from '@/services/order.service';
import { getTenantContext } from '@/lib/tenant/context';
import { getServerSession } from '@/lib/auth';
import { extractAuditContext, extractSystemAuditContext } from '@/lib/orders/audit-context';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { driverId, status, note } = await request.json();
    const resolvedParams = await params;
    const orderId = resolvedParams.id;
    const tenantContext = await getTenantContext(request);
    const session = await getServerSession();

    const auditContext = session?.user
      ? extractAuditContext({
          session: session as any,
          tenantId: tenantContext.tenantId,
          organizationId: tenantContext.organizationId,
          source: 'API',
        })
      : extractSystemAuditContext({
          organizationId: tenantContext.organizationId,
          tenantId: tenantContext.tenantId,
          source: 'API',
        });

    const updatedOrder = await OrderService.adminUpdateOrder({ orderId, driverId, status, note, auditContext });

    return NextResponse.json(apiSuccess(updatedOrder));
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(apiError(error.message, error.statusCode), { status: error.statusCode });
    }

    console.error("Update admin order error:", error);
    return NextResponse.json(apiError(getErrorMessage(error), 500), { status: 500 });
  }
}
