import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';

export async function POST(request: Request) {
  try {
    const { branchId } = await request.json();
    const result = await OrderService.autoAssignOrders({ branchId });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Auto assign error:", error);
    return NextResponse.json({ success: false, message: "Internal server error" }, { status: 500 });
  }
}
