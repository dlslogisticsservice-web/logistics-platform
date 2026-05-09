import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * GET /api/leaderboard
 * Calculates engineering impact scores based on task priority and completion speed.
 */
export async function GET() {
  try {
    const tasks = await prisma.engineeringTask.findMany({
      where: { status: 'DONE' },
      select: {
        assigneeId: true,
        priority: true,
        dueDate: true,
        updatedAt: true,
        createdAt: true
      }
    });

    const PRIORITY_WEIGHTS: Record<string, number> = {
      CRITICAL: 100,
      HIGH: 50,
      MEDIUM: 20,
      LOW: 5
    };

    const stats: Record<string, any> = {};

    tasks.forEach(task => {
      if (!task.assigneeId) return;

      const assignee = task.assigneeId;
      if (!stats[assignee]) {
        stats[assignee] = {
          assignee,
          totalScore: 0,
          completedCount: 0,
          criticalCount: 0,
          totalDurationMs: 0
        };
      }

      // 1. Base Score from Priority
      let score = PRIORITY_WEIGHTS[task.priority] || 10;

      // 2. Speed Multiplier
      if (task.dueDate) {
        const isEarly = new Date(task.updatedAt) <= new Date(task.dueDate);
        score *= isEarly ? 1.5 : 0.8;
      }

      // 3. Increment Stats
      stats[assignee].totalScore += score;
      stats[assignee].completedCount += 1;
      if (task.priority === 'CRITICAL') stats[assignee].criticalCount += 1;
      
      const duration = new Date(task.updatedAt).getTime() - new Date(task.createdAt).getTime();
      stats[assignee].totalDurationMs += duration;
    });

    const leaderboard = Object.values(stats)
      .map((s: any) => ({
        ...s,
        totalScore: Math.round(s.totalScore),
        avgDurationDays: (s.totalDurationMs / s.completedCount / (1000 * 60 * 60 * 24)).toFixed(1),
        criticalRate: ((s.criticalCount / s.completedCount) * 100).toFixed(1)
      }))
      .sort((a, b) => b.totalScore - a.totalScore);

    return NextResponse.json(leaderboard);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
