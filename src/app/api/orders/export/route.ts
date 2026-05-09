import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';

export async function GET() {
  try {
    const csvContent = await OrderService.exportOrders();
    return new NextResponse(csvContent, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': 'attachment; filename=orders_export.csv',
      },
    });
  } catch (error: any) {
    console.error('[Export Error]', error);
    return NextResponse.json(
      { error: 'Failed to export orders', details: error?.message },
      { status: 500 }
    );
  }
}
