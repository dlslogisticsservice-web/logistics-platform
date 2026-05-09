import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import { getServerSession, authOptions } from '@/lib/auth';
import { z } from 'zod';
import { idField } from '@/lib/api/validation';

const impersonateSchema = z.object({
  organizationId: idField,
});

export async function POST(request: Request) {
  // ── Auth guard: only SUPER_ADMIN may impersonate ──
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, message: 'Authentication required' }, { status: 401 });
  }
  if (session.user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ success: false, message: 'Insufficient permissions' }, { status: 403 });
  }

  try {
    let body: unknown;
    try { body = await request.json(); } catch {
      return NextResponse.json({ success: false, message: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = impersonateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    const { organizationId } = parsed.data;

    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      include: { users: { where: { role: 'MERCHANT_ADMIN' } } },
    });

    if (!org) {
      return NextResponse.json({ success: false, message: 'Organization not found' }, { status: 404 });
    }

    const admin = org.users[0];
    const userId = admin ? admin.id : 'temp-admin-id';
    const userEmail = admin?.email ?? null;
    const userName = admin?.name ?? 'Impersonated Admin';

    const sessionToken = btoa(JSON.stringify({
      userId,
      role: 'SUPER_ADMIN',
      email: userEmail,
      name: userName,
      organizationId,
      orgId: organizationId,
    }));

    const response = NextResponse.json({ success: true, redirect: '/admin' });
    response.cookies.set('saas_session', sessionToken, {
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return response;
  } catch (error) {
    console.error('Impersonate error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
