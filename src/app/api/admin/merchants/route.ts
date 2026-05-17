import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';

export const GET = withAuth(async (_request: Request, ctx) => {
  try {
    const organizationId = ctx.organizationId;
    if (!organizationId) return NextResponse.json({ success: false }, { status: 401 });

    const merchants = await prisma.merchant.findMany({
      where: { organizationId },
      include: {
        orders: {
          select: { id: true, status: true, codAmount: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return NextResponse.json({ success: true, data: merchants });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err.message }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'ACCOUNTANT'], allowDevFallback: true });

export const POST = withAuth(async (request: Request, ctx) => {
  try {
    const organizationId = ctx.organizationId;
    if (!organizationId) return NextResponse.json({ success: false }, { status: 401 });

    const data = await request.json();
    const { companyName, contactName, phone, email, address, country, shippingStatus, shippingApiKeyEnabled } = data;
    const normalizedCompanyName = String(companyName || '').trim();
    if (!normalizedCompanyName) {
      return NextResponse.json({ success: false, message: 'Company name is required' }, { status: 400 });
    }

    const sameOrgExisting = await prisma.merchant.findFirst({
      where: {
        organizationId,
        OR: [
          { companyName: normalizedCompanyName },
          { name: normalizedCompanyName },
        ],
      },
      select: { id: true },
    });

    if (sameOrgExisting) {
      return NextResponse.json(
        {
          success: false,
          code: 'MERCHANT_ALREADY_EXISTS',
          message: 'A merchant with this name already exists in your organization.',
        },
        { status: 409 }
      );
    }

    const resolvedShippingStatus = shippingStatus || 'PENDING';

    const result = await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: {
          companyName: normalizedCompanyName,
          // Keep schema-required unique field aligned with companyName.
          name: normalizedCompanyName,
          contactName,
          phone,
          email,
          address,
          country,
          organizationId,
          shippingStatus: resolvedShippingStatus,
          shippingApiKeyEnabled: !!shippingApiKeyEnabled,
          shippingActivatedAt: resolvedShippingStatus === 'ACTIVE' ? new Date() : null,
          shippingApiKey: resolvedShippingStatus === 'ACTIVE' && shippingApiKeyEnabled ? crypto.randomUUID() : null,
        } as any
      });

      if (resolvedShippingStatus === 'ACTIVE') {
        await tx.wallet.upsert({
          where: { ownerId: merchant.id },
          update: {},
          create: {
            organizationId,
            ownerId: merchant.id,
            ownerType: 'MERCHANT'
          }
        });
      }

      return merchant;
    });

    return NextResponse.json({ success: true, data: result });
  } catch (err: any) {
    const code = String(err?.code || '');
    const target = Array.isArray(err?.meta?.target)
      ? err.meta.target.map((item: unknown) => String(item)).join(',')
      : String(err?.meta?.target || '');

    if (code === 'P2002') {
      const isNameCollision = target.includes('name') || target.includes('companyName');
      return NextResponse.json(
        {
          success: false,
          code: 'MERCHANT_ALREADY_EXISTS',
          message: isNameCollision
            ? 'A merchant with this name already exists. Please use a different name.'
            : 'A merchant with these details already exists.',
        },
        { status: 409 }
      );
    }

    return NextResponse.json({ success: false, message: 'Failed to create merchant' }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN'], allowDevFallback: true });
