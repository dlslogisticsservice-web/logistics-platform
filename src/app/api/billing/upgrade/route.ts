import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  void request;

  return NextResponse.json(
    {
      success: false,
      message: 'Direct plan upgrades are disabled. Start checkout via /api/billing/checkout.',
    },
    { status: 410 }
  );
}