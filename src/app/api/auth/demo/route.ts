import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const demoEmail = 'demo@dynamiclogistics.com';
    let demoUser = await prisma.user.findUnique({ where: { email: demoEmail } });

    if (!demoUser) {
        // Provision Demo Tenant
        const org = await prisma.organization.create({
            data: {
               name: 'Demo Enterprise Operations',
               subscriptionPlan: 'ENTERPRISE',
               subscriptionState: 'ACTIVE',
               maxOrders: 10000
            }
        });

        // Provision Branch
        const branch = await prisma.branch.create({
            data: { name: 'New York HQ', organizationId: org.id }
        });

        // Provision Driver
        await prisma.driver.create({
            data: { name: 'Demo Captain 1', phone: '555-0101', vehicleType: 'VAN', status: 'AVAILABLE', branchId: branch.id, organizationId: org.id }
        });

        // Provision sample Customer
        await prisma.customer.create({
            data: { name: 'John Doe', phone: '1234567890', address: '123 Fake Street, NY', organizationId: org.id }
        });

        // Provision User
        demoUser = await prisma.user.create({
            data: {
               name: 'Demo Admin',
               email: demoEmail,
               password: 'demo_password_not_real_hashed', // Just for Demo
               role: 'MERCHANT_ADMIN',
               organizationId: org.id
            }
        });
    }

    const payload = JSON.stringify({
      userId: demoUser.id,
      role: demoUser.role,
      email: demoUser.email,
      name: demoUser.name,
      organizationId: demoUser.organizationId,
      orgId: demoUser.organizationId
    });
    const sessionToken = Buffer.from(payload).toString('base64');

    const response = NextResponse.json({ success: true, redirect: '/admin' });
    
    response.cookies.set({
      name: 'saas_session',
      value: sessionToken,
      httpOnly: true,
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 // 1 day limit for demo
    });

    return response;
  } catch (error) {
    console.error("Demo login error:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
