import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { withAuth } from '@/lib/api/withAuth';
import { parseBody, safeString, phoneField, emailField } from '@/lib/api/validation';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { z } from 'zod';

const createMerchantSchema = z.object({
  companyName: safeString('Company name'),
  contactName: safeString('Contact name').optional(),
  phone: phoneField.optional(),
  email: emailField.optional(),
  address: safeString('Address').optional(),
  shippingStatus: z.enum(['PENDING', 'ACTIVE', 'DISABLED']).optional(),
  shippingApiKeyEnabled: z.boolean().optional(),
});

export const GET = withAuth(async (request) => {
  try {
    const tenantContext = await getTenantContext(request);
    // Merchant has no tenantId field — scope by organizationId only
    const merchantWhere = tenantContext.organizationId
      ? { organizationId: tenantContext.organizationId }
      : {};
    const merchants = await prisma.merchant.findMany({
      where: merchantWhere,
      orderBy: { createdAt: 'desc' },
      include: {
        orders: true,
        organization: {
          select: { id: true, name: true },
        },
      },
    });
    return NextResponse.json({ success: true, data: merchants });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
});

export const POST = withAuth(async (request, ctx) => {
  try {
    const data = await parseBody(createMerchantSchema, request);

    // Always use session-derived organizationId — never trust client-supplied value
    const organizationId = ctx.organizationId;
    if (!organizationId) {
      return NextResponse.json({ success: false, message: 'Tenant context not found' }, { status: 403 });
    }

    const normalizedCompanyName = String(data.companyName || '').trim();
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
      select: { id: true, companyName: true },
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

    const resolvedShippingStatus = data.shippingStatus ?? 'PENDING';

    const result = await prisma.$transaction(async (tx) => {
      const merchant = await tx.merchant.create({
        data: {
          companyName: normalizedCompanyName,
          // Required to avoid falling back to schema default "Default" which is globally unique.
          name: normalizedCompanyName,
          contactName: data.contactName ?? null,
          phone: data.phone ?? null,
          email: data.email ?? null,
          address: data.address ?? null,
          organizationId,
          shippingStatus: resolvedShippingStatus,
          shippingApiKeyEnabled: !!data.shippingApiKeyEnabled,
          shippingActivatedAt: resolvedShippingStatus === 'ACTIVE' ? new Date() : null,
          shippingApiKey:
            resolvedShippingStatus === 'ACTIVE' && data.shippingApiKeyEnabled
              ? crypto.randomUUID()
              : null,
        } as never,
      });

      if (resolvedShippingStatus === 'ACTIVE') {
        await tx.wallet.upsert({
          where: { ownerId: merchant.id },
          update: {},
          create: {
            organizationId,
            ownerId: merchant.id,
            ownerType: 'MERCHANT',
          },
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
});
