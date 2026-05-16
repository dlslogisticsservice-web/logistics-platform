import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * PATCH /api/tasks/[id]
 * Updates status, assignee, or priority.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  try {
    const updated = await prisma.engineeringTask.update({
      where: { id },
      data: {
        ...body,
        updatedAt: new Date(),
      },
    });
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
