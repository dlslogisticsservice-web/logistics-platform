import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (request: Request) => {
  try {
    const organizationId = request.headers.get('x-organization-id');
    if (!organizationId) return NextResponse.json({ success: false }, { status: 401 });

    const users = await prisma.user.findMany({
      where: { organizationId },
      select: { id: true, name: true, email: true, role: true, createdAt: true }
    });

    return NextResponse.json({ success: true, data: users });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN'] });

export const POST = withAuth(async (request: Request) => {
  try {
    const organizationId = request.headers.get('x-organization-id');
    if (!organizationId) return NextResponse.json({ success: false }, { status: 401 });

    const { name, email, password, role } = await request.json();

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json({ success: false, message: 'Email already exists.' }, { status: 400 });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        role,
        organizationId
      }
    });

    return NextResponse.json({ success: true, data: user });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN'] });
