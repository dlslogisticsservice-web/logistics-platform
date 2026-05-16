import { NextResponse } from 'next/server';
import { apiError, apiSuccess } from '@/lib/apiResponse';
import { ValidationError } from '@/lib/errors';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { OrderService, OrderServiceError } from '@/services/order.service';
import { validateAssignDriver } from '@/validators/order.validator';
import { getTenantContext } from '@/lib/tenant/context';
import { extractAuditContext } from '@/lib/orders/audit-context';
import { withAuth } from '@/lib/api/withAuth';

export const POST = withAuth(async (req: Request, _ctx, authCtx) => {
  try {
    const body = await req.json();
    validateAssignDriver(body);
    const { orderId, driverId } = body;

    // Extract context for audit
    const session = authCtx.session;
    const tenantContext = await getTenantContext(req);

    const auditContext = session && session.user
      ? extractAuditContext({
          session: session as any,
          tenantId: tenantContext.tenantId,
          organizationId: tenantContext.organizationId,
          source: 'API',
        })
      : null;

    const updatedOrder = await OrderService.assignDriver({ orderId, driverId, auditContext });

    return NextResponse.json(apiSuccess(updatedOrder));
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(apiError(error.message, 400), { status: 400 });
    }

    if (error instanceof OrderServiceError) {
      return NextResponse.json(apiError(error.message, error.statusCode), { status: error.statusCode });
    }

    console.error('Assign driver error:', error);
    return NextResponse.json(apiError(getErrorMessage(error), 500), { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER'] });
