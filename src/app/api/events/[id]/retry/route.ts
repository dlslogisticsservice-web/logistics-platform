import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function retryEvent(id: string) {
  await prisma.integrationEvent.update({
    where: { id },
    data: {
      status: 'PENDING',
      retryCount: 0,
      nextRetryAt: new Date(),
      errorMessage: null,
    },
  });
}

export async function PATCH(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await retryEvent(id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await retryEvent(id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
