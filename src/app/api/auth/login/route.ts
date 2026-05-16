import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { emailField } from '@/lib/api/validation';
import { signSession } from '@/lib/session';
import { loginRateLimiter, getRateLimitId, applyRateLimitHeaders } from '@/lib/rate-limit';

const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, 'Password is required').max(128),
});

export async function POST(request: Request) {
  // Rate-limit by IP
  const limitId = getRateLimitId(request, 'login');
  const limitResult = loginRateLimiter.check(limitId);
  if (!limitResult.allowed) {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    applyRateLimitHeaders(headers, limitResult, 10);
    return new NextResponse(
      JSON.stringify({ success: false, message: 'Too many login attempts. Please try again later.' }),
      { status: 429, headers }
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });

    // Use constant-time comparison; fall back to a dummy hash so timing is
    // identical whether or not the user exists (prevents user-enumeration).
    const dummyHash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
    const storedHash = user?.password ?? dummyHash;
    const passwordMatch = await bcrypt.compare(password, storedHash);

    if (!user || !passwordMatch) {
      return NextResponse.json({ success: false, message: 'Invalid credentials' }, { status: 401 });
    }

    const sessionPayload = {
      userId: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      organizationId: user.organizationId,
      orgId: user.organizationId,
    };
    const sessionToken = await signSession(sessionPayload);

    const response = NextResponse.json({
      success: true,
      redirect: '/admin',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        organizationId: user.organizationId,
      },
    });
    response.cookies.set('saas_session', sessionToken, {
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
