import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    await prisma.integrationEvent.update({
      where: { id: params.id },
      data: { 
        status: 'PENDING', 
        retryCount: 0, 
        nextRetryAt: new Date(),
        errorMessage: null 
      }
    });
    
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
