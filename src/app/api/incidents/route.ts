import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * GET /api/incidents
 * Retrieves all system incidents with their linked alerts.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');

  try {
    const incidents = await prisma.incident.findMany({
      where: status ? { status } : {},
      include: {
        alerts: {
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { startedAt: 'desc' },
      take: 20
    });

    // Calculate MTTR (Mean Time To Resolve)
    const resolvedIncidents = incidents.filter(i => i.status === 'RESOLVED' && i.resolvedAt);
    const avgDuration = resolvedIncidents.length > 0 
      ? resolvedIncidents.reduce((acc, i) => acc + (new Date(i.resolvedAt!).getTime() - new Date(i.startedAt).getTime()), 0) / resolvedIncidents.length / 60000
      : 0;

    return NextResponse.json({
      incidents,
      stats: {
        avgMttrMins: avgDuration.toFixed(1),
        activeCount: incidents.filter(i => i.status === 'INVESTIGATING').length
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
