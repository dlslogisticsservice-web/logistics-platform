import { NextResponse } from 'next/server';
import { SettlementService } from '@/lib/finance/SettlementService';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const driverId = typeof body?.driverId === 'string' ? body.driverId.trim() : '';

    if (!driverId) {
      return NextResponse.json(
        { success: false, message: 'driverId is required' },
        { status: 400 }
      );
    }

    const result = await SettlementService.settleDriver(driverId);

    return NextResponse.json({
      success: true,
      totalSettledMinor: Number(result.settledAmountMinor),
      transactionCount: result.transactionCount,
    }, { status: 200 });
  } catch (error) {
    console.error('Driver settlement API error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
