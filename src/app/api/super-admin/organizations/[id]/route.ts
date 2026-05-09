import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { cookies } from 'next/headers';
import * as jose from 'jose';

async function verifySuperAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return false;
  
  try {
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'fallback_secret_123');
    const { payload } = await jose.jwtVerify(token, secret);
    return payload.role === 'SUPER_ADMIN';
  } catch (e) {
    return false;
  }
}

export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
   // DEV MODE OVERRIDE: 
   // Bypass auth intentionally as requested
   // const isSuperAdmin = await verifySuperAdmin();
   // if (!isSuperAdmin) return NextResponse.json({ success: false, message: 'Unauthorized Request' }, { status: 401 });

   try {
      const params = await props.params;
      const { id } = params;
      const body = await request.json();
      const { status } = body;

      const updated = await prisma.organization.update({
         where: { id },
         data: { status }
      });

      return NextResponse.json({ success: true, data: updated });
   } catch (error: any) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
   }
}
