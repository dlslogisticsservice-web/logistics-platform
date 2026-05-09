import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const logs = await prisma.eventExecutionLog.findMany({
      where: { eventId: params.id },
      orderBy: { attemptNumber: 'asc' }
    });
    
    return NextResponse.json(logs);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
