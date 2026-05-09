import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { emailField, safeString } from '@/lib/api/validation';

const registerSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128),
  name: safeString('Name'),
  organizationName: safeString('Organization name'),
  plan: z.string().trim().optional(),
});

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: 'Invalid JSON body' }, { status: 400 });
    }

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues.map((i) => i.message).join('; ') },
        { status: 400 }
      );
    }

    const { email, password, name, organizationName, plan } = parsed.data;

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ success: false, message: 'User already exists' }, { status: 400 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const organization = await prisma.organization.create({
      data: {
        name: organizationName,
        subscriptionPlan: plan || 'FREE',
        status: 'ACTIVE',
      },
    });

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        name,
        role: 'MERCHANT_ADMIN',
        organizationId: organization.id,
      },
    });

    await prisma.branch.create({
      data: {
        name: `${organizationName} Main Branch`,
        organizationId: organization.id,
      },
    });

    const sessionPayload = {
      userId: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
      organizationId: organization.id,
      orgId: organization.id,
    };
    const sessionToken = btoa(JSON.stringify(sessionPayload));

    const response = NextResponse.json({
      success: true,
      redirect: '/admin',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        organizationId: organization.id,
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
    console.error('Registration error:', error);
    return NextResponse.json({ success: false, message: 'Internal server error' }, { status: 500 });
  }
}
