import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

/**
 * POST /api/incidents/[id]/postmortem
 * Creates a formal RCA for a RESOLVED incident.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const { summary, rootCause, impact, resolution, actionItems, createdBy } = body;

  try {
    const incident = await prisma.incident.findUnique({ where: { id } });

    if (!incident) return NextResponse.json({ error: 'Incident not found' }, { status: 404 });
    if (incident.status !== 'RESOLVED') {
      return NextResponse.json({ error: 'Post-mortems can only be created for RESOLVED incidents' }, { status: 400 });
    }

    if (!summary || !rootCause || !actionItems) {
      return NextResponse.json({ error: 'Summary, Root Cause, and Action Items are mandatory' }, { status: 400 });
    }

    const postMortem = await prisma.incidentPostMortem.create({
      data: {
        incidentId: id,
        summary,
        rootCause,
        impact,
        resolution,
        actionItems,
        createdBy: createdBy || 'ADM-OPS-01',
      },
    });

    return NextResponse.json(postMortem);
  } catch (err: any) {
    if (err.code === 'P2002') return NextResponse.json({ error: 'Post-mortem already exists for this incident' }, { status: 400 });
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

/**
 * GET /api/incidents/[id]/postmortem
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const rca = await prisma.incidentPostMortem.findUnique({
      where: { incidentId: id },
    });
    return NextResponse.json(rca);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
