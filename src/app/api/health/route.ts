/**
 * GET /api/health
 *
 * Operational health check endpoint for load balancers, uptime monitors,
 * and deployment pipelines.
 *
 * Returns:
 *   200 — all critical checks passed
 *   503 — one or more critical checks failed
 *
 * Checks performed:
 *   - database connectivity (critical)
 *   - pending/stuck integration events visibility
 *   - environment configuration status
 *
 * This endpoint is intentionally unauthenticated so monitoring systems
 * can call it without credentials.
 * It does NOT expose sensitive data.
 */

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

type CheckResult = {
  ok: boolean;
  latencyMs?: number;
  detail?: string;
};

async function checkDatabase(): Promise<CheckResult> {
  const t0 = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, latencyMs: Date.now() - t0 };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - t0,
      detail: err instanceof Error ? err.message : 'Unknown DB error',
    };
  }
}

async function checkPendingEvents(): Promise<CheckResult> {
  try {
    const stuckThresholdMs = 30 * 60 * 1000; // 30 minutes
    const stuckSince = new Date(Date.now() - stuckThresholdMs);

    const stuckCount = await prisma.integrationEvent.count({
      where: {
        status: 'PENDING',
        createdAt: { lt: stuckSince },
      },
    });

    const failedCount = await prisma.integrationEvent.count({
      where: { status: 'FAILED' },
    });

    return {
      ok: true,
      detail: JSON.stringify({ stuckPending: stuckCount, failed: failedCount }),
    };
  } catch {
    return { ok: true, detail: 'event-check-unavailable' };
  }
}

function checkEnvironment(): CheckResult {
  const required = ['DATABASE_URL'];
  const prodRequired =
    process.env.NODE_ENV === 'production'
      ? ['SESSION_SECRET', 'NEXTAUTH_URL']
      : [];

  const missing = [...required, ...prodRequired].filter((k) => !process.env[k]);
  if (missing.length > 0) {
    return { ok: false, detail: `Missing env vars: ${missing.join(', ')}` };
  }

  const warnings: string[] = [];
  if (process.env.NODE_ENV === 'production') {
    if (process.env.DEV_FALLBACK_ORG_ID) {
      warnings.push('DEV_FALLBACK_ORG_ID is set in production');
    }
    if (process.env.DATABASE_URL?.includes('dev.db')) {
      warnings.push('DATABASE_URL points to dev.db in production');
    }
  }

  return {
    ok: true,
    detail: warnings.length ? `warnings: ${warnings.join('; ')}` : 'ok',
  };
}

export async function GET() {
  const startMs = Date.now();

  const [db, events, env] = await Promise.all([
    checkDatabase(),
    checkPendingEvents(),
    Promise.resolve(checkEnvironment()),
  ]);

  const allCriticalOk = db.ok && env.ok;
  const status = allCriticalOk ? 200 : 503;

  return NextResponse.json(
    {
      status: allCriticalOk ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV ?? 'unknown',
      uptimeMs: process.uptime ? Math.floor(process.uptime() * 1000) : null,
      totalLatencyMs: Date.now() - startMs,
      checks: {
        database: { ok: db.ok, latencyMs: db.latencyMs, ...(db.detail ? { detail: db.detail } : {}) },
        events: { ok: events.ok, ...(events.detail ? { detail: events.detail } : {}) },
        environment: { ok: env.ok, ...(env.detail ? { detail: env.detail } : {}) },
      },
    },
    { status }
  );
}
