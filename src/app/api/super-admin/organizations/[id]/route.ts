import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';
import { z } from 'zod';

const patchSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
});

export const PATCH = withAuth(
  async (request: Request, _routeCtx: unknown, ctx: import('@/lib/api/withAuth').AuthContext) => {
    // Parse route param from URL
    const url = new URL(request.url);
    const segments = url.pathname.split('/');
    const id = segments[segments.length - 1];

    if (!id) {
      return NextResponse.json({ success: false, message: 'Missing organization id' }, { status: 400 });
    }

    try {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json({ success: false, message: 'Invalid JSON body' }, { status: 400 });
      }

      const parsed = patchSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ success: false, message: parsed.error.issues[0]?.message || 'Validation error' }, { status: 400 });
      }

      const updated = await prisma.organization.update({
        where: { id },
        data: { status: parsed.data.status },
      });

      return NextResponse.json({ success: true, data: updated });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return NextResponse.json({ success: false, message: err?.message || 'Internal server error' }, { status: 500 });
    }
  },
  { requireRole: 'SUPER_ADMIN' }
);
