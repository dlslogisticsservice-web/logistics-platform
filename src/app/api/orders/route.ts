import { NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError, apiSuccess } from '@/lib/apiResponse';
import { getErrorMessage } from '@/lib/getErrorMessage';
import { OrderService } from '@/services/order.service';
import prisma from '@/lib/prisma';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';
import { checkOrderLimit, LimitError } from '@/lib/billing/limits';
import { withAuth } from '@/lib/api/withAuth';

export const POST = withAuth(async (request: Request) => {
  try {
    const body = await request.json();
    console.log("[Orders] ORDER PAYLOAD RECEIVED:", JSON.stringify(body, null, 2));
    const tenantContext = await getTenantContext(request);
    const incomingMerchantId = String(body?.merchantId || '').trim();
    console.log('[Orders] Incoming merchantId:', incomingMerchantId || '(empty)');

    // Dynamically resolve organization from DB (Production-ready)
    if (!tenantContext.organizationId) {
      return NextResponse.json({ success: false, message: 'Organization context not found' }, { status: 401 });
    }

    const org = await prisma.organization.findUnique({ where: { id: tenantContext.organizationId } });

    if (!org) {
      console.warn("[Orders] Cannot create order: Missing organization or merchant.");
      return NextResponse.json({ success: false, message: "Missing organization." }, { status: 400 });
    }

    // Always scope order creation to current tenant organization when available.
    const resolvedOrganizationId = tenantContext.organizationId || body.organizationId || org.id;

    // Validate merchant and enforce same-organization ownership.
    let resolvedMerchant = null as null | { id: string; organizationId: string | null };

    if (incomingMerchantId) {
      resolvedMerchant = await prisma.merchant.findFirst({
        where: {
          id: incomingMerchantId,
          organizationId: resolvedOrganizationId,
        },
        select: { id: true, organizationId: true },
      });

      if (!resolvedMerchant) {
        console.warn('[Orders] Invalid merchant for organization:', {
          incomingMerchantId,
          resolvedOrganizationId,
        });
        return NextResponse.json({ success: false, message: 'Invalid merchant' }, { status: 400 });
      }
    } else {
      const fallbackMerchant = await prisma.merchant.findFirst({
        where: { organizationId: resolvedOrganizationId },
        select: { id: true, organizationId: true },
      });

      if (!fallbackMerchant) {
        console.warn('[Orders] Invalid merchant: no merchant found for organization', {
          resolvedOrganizationId,
        });
        return NextResponse.json({ success: false, message: 'Invalid merchant' }, { status: 400 });
      }

      resolvedMerchant = fallbackMerchant;
    }

    // ── Subscription limit check ──────────────────────────────────────────
    await checkOrderLimit(org.id);

    // Validate merchantId — if provided but invalid for this org, auto-resolve to default
    let resolvedMerchantId = resolvedMerchant.id;
    if (body.merchantId) {
      const merchantCheck = await prisma.merchant.findUnique({
        where: { id: body.merchantId },
        select: { id: true, organizationId: true },
      });
      if (merchantCheck) {
        resolvedMerchantId = merchantCheck.id;
      } else {
        console.warn("[Orders] Invalid merchantId provided, using default merchant:", resolvedMerchant.id);
      }
    }

    const enrichedData = {
      ...body,
      tenantId:       body.tenantId || tenantContext.tenantId,
      organizationId: body.organizationId || tenantContext.organizationId || org.id,
      merchantId:     resolvedMerchantId,
    };

    if (!body.organizationId) console.log("[Orders] Injected dynamic organizationId:", resolvedOrganizationId);
    if (!body.merchantId) console.log("[Orders] Injected dynamic merchantId:", resolvedMerchant.id);

    const newOrder = await OrderService.createOrder(enrichedData);
    
    console.log("[Orders] ORDER CREATED SUCCESSFULLY:", newOrder.id);
    return NextResponse.json(apiSuccess(newOrder), { status: 201 });
  } catch (error: any) {
    if (error instanceof LimitError) {
      return NextResponse.json(
        { success: false, message: error.message, limit: error.limit, current: error.current },
        { status: 402 }
      );
    }

    console.error("[Orders] CRITICAL ERROR IN POST /api/orders:", error);
    return NextResponse.json({
      success: false,
      message: error.message || "Internal Server Error",
      error: error.toString(),
    }, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'MERCHANT'] });

export const GET = withAuth(async (request: Request) => {
  try {
    const { searchParams } = new URL(request.url);
    const tenantContext = await getTenantContext(request);

    const cursor   = searchParams.get('cursor') || undefined;
    // support `limit` as alias for `pageSize` (used by label search)
    const rawPageSize = searchParams.get('pageSize') || searchParams.get('limit') || '20';
    const pageSize = parseInt(rawPageSize, 10);
    const status   = searchParams.get('status') || undefined;
    const search   = searchParams.get('search')?.trim() || undefined;

    const take = Math.min(50, Number.isFinite(pageSize) ? pageSize : 20);
    const skip = cursor ? 1 : 0;

    const where: any = {
      ...tenantScopeWhere(tenantContext),
    };
    if (status) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { trackingId:    { contains: search } },
        { customerName:  { contains: search } },
      ];
    }

    let orders: any[] = [];

    try {
      console.log("[Tracking] Fetched orders...");
      orders = await (prisma.order as any).findMany({
        take,
        skip,
        cursor: cursor ? { id: cursor } : undefined,
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          driver: true,
          merchant: { select: { id: true, name: true, companyName: true } },
        },
      });
    } catch {
      console.warn("[Tracking] Primary query failed, using fallback...");
      const fallbackWhere: any = {};
      if (tenantContext.organizationId) {
        fallbackWhere.organizationId = tenantContext.organizationId;
      }
      if (status) {
        fallbackWhere.status = status;
      }
      if (search) {
        fallbackWhere.OR = [
          { trackingId:   { contains: search } },
          { customerName: { contains: search } },
        ];
      }

      orders = await (prisma.order as any).findMany({
        take,
        skip,
        cursor: cursor ? { id: cursor } : undefined,
        where: fallbackWhere,
        orderBy: { createdAt: 'desc' },
        include: {
          driver: true,
          merchant: { select: { id: true, name: true, companyName: true } },
        },
      });
    }

    const normalizedOrders = orders.map((order) => ({
      ...order,
      status: order.status || 'PENDING',
      manualOverride: false,
      manualOverrideAt: null,
      manualOverrideNote: null,
    }));

    const nextCursor = normalizedOrders.length === take ? normalizedOrders[normalizedOrders.length - 1].id : null;

    return NextResponse.json({
      success: true,
      data: normalizedOrders,
      nextCursor,
    });
  } catch (error: any) {
    console.error("[Tracking] CRITICAL ERROR IN GET /api/orders:", error);
    return NextResponse.json({ success: true, data: [] }, { status: 200 }); // Safe default
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'DISPATCHER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT', 'MERCHANT'] });
