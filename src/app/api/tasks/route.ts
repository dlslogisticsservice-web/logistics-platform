import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * GET /api/tasks
 * Lists engineering backlog tasks with incident context.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');

  try {
    const tasks = await prisma.engineeringTask.findMany({
      where: status ? { status } : {},
      include: { incident: true },
      orderBy: [
        { priority: 'asc' }, // In a real app, you'd map priority to numbers
        { createdAt: 'desc' }
      ]
    });

    // Simple completion stats
    const total = tasks.length;
    const done = tasks.filter(t => t.status === 'DONE').length;

    return NextResponse.json({
      tasks,
      stats: {
        total,
        done,
        completionRate: total > 0 ? ((done / total) * 100).toFixed(1) : 0
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * POST /api/tasks
 * Manually create a task or spawn from RCA.
 */
export async function POST(request: Request) {
  const body = await request.json();
  const { title, description, incidentId, priority, dueDate, assigneeId } = body;

  try {
    const task = await prisma.engineeringTask.create({
      data: {
        title,
        description,
        incidentId,
        priority: priority || 'MEDIUM',
        dueDate: dueDate ? new Date(dueDate) : null,
        assigneeId
      }
    });
    return NextResponse.json(task);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
