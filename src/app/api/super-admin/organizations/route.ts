import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { getServerSession, authOptions } from '@/lib/auth';
import { z } from 'zod';
import { emailField, safeString } from '@/lib/api/validation';

async function requireSuperAdmin(): Promise<NextResponse | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, message: 'Authentication required' }, { status: 401 });
  }
  if (session.user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ success: false, message: 'Insufficient permissions' }, { status: 403 });
  }
  return null;
}

export async function GET() {
   const authError = await requireSuperAdmin();
   if (authError) return authError;

   try {
     const organizations = await prisma.organization.findMany({
       orderBy: { createdAt: 'desc' },
       include: {
         users: {
            where: { role: 'MERCHANT_ADMIN' },
            take: 1
         },
         _count: {
            select: { orders: true, drivers: true }
         }
       }
     });

     const activeCount = organizations.filter(o => o.status === 'ACTIVE').length;
     const totalOrders = organizations.reduce((acc, org) => acc + org._count.orders, 0);
     const totalDrivers = organizations.reduce((acc, org) => acc + org._count.drivers, 0);

     return NextResponse.json({
        success: true,
        data: organizations,
        stats: {
           activeTenants: activeCount,
           totalOrders,
           totalDrivers
        }
     });
   } catch (error: any) {
     return NextResponse.json({ success: false, message: error.message }, { status: 500 });
   }
}

export async function POST(request: Request) {
   const authError = await requireSuperAdmin();
   if (authError) return authError;

   const createOrgSchema = z.object({
     name: safeString('Name'),
     email: emailField,
     password: z.string().min(8, 'Password must be at least 8 characters').max(128),
     logo: z.string().trim().optional(),
     subscriptionPlan: z.string().trim().optional(),
     country: z.string().trim().optional(),
     currency: z.string().trim().optional(),
   });

   try {
      let body: unknown;
      try { body = await request.json(); } catch {
        return NextResponse.json({ success: false, message: 'Invalid JSON body' }, { status: 400 });
      }

      const parsed = createOrgSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, message: parsed.error.issues.map((i) => i.message).join('; ') },
          { status: 400 }
        );
      }

      const { name, email, password, logo, subscriptionPlan, country, currency } = parsed.data;

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
         return NextResponse.json({ success: false, message: 'Email already assigned to a system node.' }, { status: 400 });
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      // Perform transaction to ensure both Organization and User Admin are created identically
      const result = await prisma.$transaction(async (tx) => {
          const organization = await tx.organization.create({
              data: {
                  name,
                  logo,
                  country: country || 'Egypt',
                  currency: currency || 'EGP',
                  subscriptionPlan: subscriptionPlan || 'FREE',
                  status: 'ACTIVE'
              }
          });

          const user = await tx.user.create({
              data: {
                  email,
                  password: hashedPassword,
                  name: `Admin (${name})`,
                  role: 'MERCHANT_ADMIN',
                  organizationId: organization.id
              }
          });

          // Pre-allocate a global Branch automatically for the new organization
          await tx.branch.create({
             data: {
                name: 'Global HQ',
                location: 'Headquarters',
                organizationId: organization.id
             }
          });

          return organization;
      });

      return NextResponse.json({ success: true, data: result });
   } catch (error: any) {
      console.error(error);
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
   }
}
