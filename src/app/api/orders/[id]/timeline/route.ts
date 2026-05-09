import { NextResponse } from "next/server";
import { OrderService } from '@/services/order.service';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  void request;

  try {
    const { id } = await context.params;

    if (!id) {
      return NextResponse.json([], { status: 200 });
    }

    const timeline = await OrderService.getTimeline(id);
    return NextResponse.json(
      timeline.map((entry: any) => ({
        status: entry.status,
        time: entry.time || entry.createdAt || entry.timestamp,
        note: entry.note || null,
      })),
      { status: 200 }
    );
  } catch (error) {
    console.error("Timeline error:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch timeline" }, { status: 500 });
  }
}
