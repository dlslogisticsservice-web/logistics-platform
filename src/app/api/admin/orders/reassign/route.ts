import { NextResponse } from 'next/server';
import { apiError, apiSuccess } from '@/lib/apiResponse';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { OrderService, OrderServiceError } from '@/services/order.service';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : '';
    const driverId = typeof body?.driverId === 'string' ? body.driverId.trim() : '';

    if (!orderId || !driverId) {
      return NextResponse.json(apiError('orderId and driverId are required.', 400), { status: 400 });
    }

    const updatedOrder = await OrderService.adminReassignOrder({
      orderId,
      driverId,
      organizationId: request.headers.get('x-organization-id'),
    });

    return NextResponse.json(apiSuccess(updatedOrder), { status: 200 });
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(apiError(error.message, error.statusCode), { status: error.statusCode });
    }

    console.error('Admin reassign driver error:', error);
    return NextResponse.json(apiError(getErrorMessage(error), 500), { status: 500 });
  }
}
