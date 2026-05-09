import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * GET /api/metrics
 * High-performance aggregation for logistics KPIs.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || '24h';
  
  const startTime = period === '7d' 
    ? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) 
    : new Date(Date.now() - 24 * 60 * 60 * 1000);

  try {
    // 1. Reliability Metrics (Outbox)
    const eventStats = await prisma.integrationEvent.groupBy({
      by: ['status'],
      where: { createdAt: { gte: startTime } },
      _count: true
    });

    // 2. Fleet Metrics (Routes)
    const activeRoutes = await prisma.route.count({
      where: { status: 'IN_PROGRESS', updatedAt: { gte: startTime } }
    });

    const routeStops = await prisma.routeStop.groupBy({
      by: ['status'],
      where: { createdAt: { gte: startTime } },
      _count: true
    });

    // 3. Operational Velocity (DLQ Resolutions)
    const auditStats = await prisma.adminAuditLog.count({
      where: { createdAt: { gte: startTime }, action: 'RESOLVE_EVENT' }
    });

    // 4. SLA Violation Rate
    const slaViolations = await prisma.integrationEvent.count({
      where: { eventType: 'SLA_VIOLATION', createdAt: { gte: startTime } }
    });

    // 5. Build Aggregated Payload
    const reliabilityMap = Object.fromEntries(eventStats.map(s => [s.status, s._count]));
    const totalEvents = eventStats.reduce((acc, s) => acc + s._count, 0);
    const successRate = totalEvents > 0 ? ((reliabilityMap['COMPLETED'] || 0) / totalEvents) * 100 : 0;

    return NextResponse.json({
      reliability: {
        total: totalEvents,
        successRate: successRate.toFixed(1),
        failed: reliabilityMap['FAILED_PERMANENT'] || 0,
        pending: reliabilityMap['PENDING'] || 0
      },
      fleet: {
        activeRoutes,
        totalStops: routeStops.reduce((acc, s) => acc + s._count, 0),
        completedStops: routeStops.find(s => s.status === 'COMPLETED')?._count || 0
      },
      operations: {
        slaViolations,
        dlqResolutions: auditStats
      },
      timestamp: new Date().toISOString()
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
