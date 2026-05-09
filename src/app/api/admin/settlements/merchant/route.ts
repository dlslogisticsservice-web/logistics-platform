import { NextResponse } from 'next/server';
import { SettlementService } from '@/lib/finance/SettlementService';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const merchantId = typeof body?.merchantId === 'string' ? body.merchantId.trim() : '';

    if (!merchantId) {
      return NextResponse.json(
        { success: false, message: 'merchantId is required' },
        { status: 400 }
      );
    }

    const result = await SettlementService.settleMerchant(merchantId);

    return NextResponse.json({
      success: true,
      totalSettledMinor: Number(result.settledAmountMinor),
      transactionCount: result.transactionCount,
    }, { status: 200 });
  } catch (error) {
    console.error('Merchant settlement API error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
