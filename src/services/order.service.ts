import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { serializePayload } from '@/lib/events/payload-helper';
import { isValidTransition } from '@/modules/orders/shipment_status/validator';
import { normalizeShipmentStatus } from '@/modules/orders/shipment_status/constants';
import { appendShipmentLog } from '@/lib/shipping/workflow';
import {
  canTransitionWarehouseStatus,
  normalizeWarehouseStatus,
  type WarehouseLifecycleStatus,
} from '@/lib/warehouse/lifecycle';
import {
  recordWarehouseLifecycle,
  type WarehouseLifecycleAction,
} from '@/lib/events/OrderEventBus';
import { getTenantContext, tenantScopeWhere } from '@/lib/tenant/context';

import { emitShipmentEvent } from '@/modules/events/dispatcher';

export class OrderServiceError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

// Universal order lookup: by internal id OR trackingId
type OrderScopeInput = {
  organizationId?: string | null;
  tenantId?: string | null;
  auditContext?: {
    organizationId?: string | null;
    tenantId?: string | null;
  } | null;
};

async function resolveOrderScope(input?: OrderScopeInput) {
  const organizationId = input?.organizationId ?? input?.auditContext?.organizationId ?? null;
  const tenantId = input?.tenantId ?? input?.auditContext?.tenantId ?? null;

  if (organizationId) {
    return { organizationId, tenantId };
  }

  const tenantContext = await getTenantContext();
  if (tenantContext.organizationId) {
    return tenantContext;
  }

  return null;
}

async function findOrder(
  orderId: string,
  organizationId: string,
  tenantId?: string | null,
  args?: any
) {
  const id = String(orderId ?? '').trim();
  if (!id) return null;

  const scopedWhere = {
    AND: [
      { OR: [{ id }, { trackingId: id }] },
      tenantScopeWhere({ organizationId, tenantId: tenantId ?? null }),
      ...(args?.where ? [args.where] : []),
    ],
  };

  return prisma.order.findFirst({
    ...args,
    where: scopedWhere,
  });
}

const ORDER_EVENT_STATUSES = new Set([
  'CREATED',
  'PICKUP_REQUESTED',
  'HANDED_TO_DRIVER',
  'PICKUP_CONFIRMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'FAILED_DELIVERY',
  'DELIVERY_REJECTED',
  'RETURNED',
] as const);

const TERMINAL_ORDER_STATUSES = new Set([
  'DELIVERED',
  'FAILED',
  'FAILED_DELIVERY',
  'DELIVERY_REJECTED',
  'RETURNED',
  'RETURNED_TO_MERCHANT',
] as const);

export const MAX_ACTIVE_ORDERS_PER_DRIVER = 25;

type AssignmentSource = 'AUTO' | 'MANUAL';
type AssignmentReason = 'ALREADY_ASSIGNED' | 'MANUAL_OVERRIDE' | 'UNCHANGED';
type AssignedOrderRecord = Prisma.OrderGetPayload<{ include: { driver: true } }>;

export type DriverAssignmentResult = {
  order: AssignedOrderRecord | Prisma.OrderGetPayload<{}>;
  applied: boolean;
  source: AssignmentSource;
  previousDriverId: string | null;
  nextDriverId: string | null;
  manualOverrideActive: boolean;
  capacityWarning: string | null;
  reason?: AssignmentReason;
};

const DEFAULT_LAT = 30.0444;
const DEFAULT_LNG = 31.2357;
const geocodeCache = new Map<string, { lat: number; lng: number }>();
let previousGeocodeResult: { lat: number; lng: number } | null = null;
const serviceWarnedKeys = new Set<string>();

function isTransactionTimeoutError(error: any) {
  const code = String(error?.code || '');
  const message = String(error?.message || '').toLowerCase();
  return code === 'P2028' || (message.includes('transaction') && message.includes('timed out'));
}

function warnServiceOnce(key: string, message: string, details: Record<string, unknown>) {
  if (serviceWarnedKeys.has(key)) return;
  serviceWarnedKeys.add(key);
  console.warn(message, details);
}

async function geocodeAddress(params: {
  address?: string;
  district?: string;
  city?: string;
  zone?: string;
  phone?: string;
}): Promise<{ lat: number; lng: number }> {
  const address = String(params.address || '').trim();
  const district = String(params.district || '').trim();
  const city = String(params.city || '').trim();
  const zone = String(params.zone || '').trim();
  const phone = String(params.phone || '').trim();

  if (!address && !district && !city && !zone) {
    return { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
  }

  // Prefer street + district + city before broader fallbacks.
  const normalizedAddress = `${address}, Cairo, Egypt`;
  const preferred = [address, district || zone, city || 'Cairo'].filter(Boolean).join(', ') + ', Egypt';
  const zoneFallback = [zone || district, city || 'Cairo', 'Egypt'].filter(Boolean).join(', ');
  const phoneHintFallback = [address, zone || district, city || 'Cairo', phone].filter(Boolean).join(', ') + ', Egypt';

  const candidateQueries = Array.from(new Set([
    preferred,
    normalizedAddress,
    zoneFallback,
    phoneHintFallback,
  ].map((q) => q.trim()).filter(Boolean)));

  const cacheKey = candidateQueries.join(' | ').toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  try {
    for (const queryText of candidateQueries) {
      const query = encodeURIComponent(queryText);
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`, {
        signal: AbortSignal.timeout(3500),
        headers: {
          // Nominatim usage policy requires a descriptive User-Agent.
          'User-Agent': 'logistics-platform/1.0 (order-geocoding)',
        },
      });

      if (!res.ok) {
        continue;
      }

      const data = await res.json();
      const first = Array.isArray(data) ? data[0] : null;
      const lat = Number(first?.lat);
      const lng = Number(first?.lon);

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        continue;
      }

      if (
        previousGeocodeResult &&
        Math.abs(lat - previousGeocodeResult.lat) < 0.01 &&
        Math.abs(lng - previousGeocodeResult.lng) < 0.01
      ) {
        console.warn('LOW PRECISION ADDRESS:', address || queryText);
      }

      const result = { lat, lng };
      previousGeocodeResult = result;
      geocodeCache.set(cacheKey, result);
      return result;
    }

    throw new Error('No geocoding result');
  } catch {
    return { lat: DEFAULT_LAT, lng: DEFAULT_LNG };
  }
}

async function appendLifecycleLogs(params: {
  tx: Prisma.TransactionClient;
  orderId: string;
  status: string;
  note?: string;
  createdAt?: Date;
}) {
  const eventStatus = normalizeShipmentStatus(params.status);
  const note = params.note || 'Status updated';
  const at = params.createdAt ?? new Date();

  await params.tx.orderTimeline.create({
    data: {
      orderId: params.orderId,
      status: eventStatus,
      fromStatus: null,
      note,
      actorId: null,
      actorType: 'SYSTEM',
      source: 'SYSTEM',
      metadata: null,
      organizationId: null,
      tenantId: null,
      createdAt: at,
      description: note,
      timestamp: at,
    },
  });

  if (ORDER_EVENT_STATUSES.has(eventStatus)) {
    try {
      await (params.tx as any).orderEvent.create({
        data: {
          orderId: params.orderId,
          status: eventStatus,
          note,
          createdAt: at,
        },
      });
    } catch (error: any) {
      const code = String(error?.code || '');
      if (code === 'P2021' || code === 'P2022') {
        warnServiceOnce(
          'order-event-schema-missing',
          '[OrderService] orderEvent unavailable; timeline writes remain active',
          { code }
        );
        return;
      }
      throw error;
    }
  }
}

async function countActiveOrdersForDriver(tx: Prisma.TransactionClient, driverId: string) {
  return tx.order.count({
    where: {
      driverId,
      NOT: {
        status: {
          in: Array.from(TERMINAL_ORDER_STATUSES),
        },
      },
    },
  });
}

async function syncDriverLoadStatus(tx: Prisma.TransactionClient, driverId: string | null | undefined) {
  if (!driverId) {
    return;
  }

  const activeOrders = await countActiveOrdersForDriver(tx, driverId);
  await tx.driver.update({
    where: { id: driverId },
    data: { status: activeOrders > 0 ? 'BUSY' : 'AVAILABLE' },
  });
}

async function hasManualAssignmentOverride(tx: Prisma.TransactionClient, orderId: string) {
  try {
    const count = await (tx as any).shipmentLog.count({
      where: {
        orderId,
        updatedBy: 'MANUAL_OVERRIDE',
      },
    });

    return count > 0;
  } catch {
    return false;
  }
}

function getAssignmentActor(source: AssignmentSource) {
  return source === 'MANUAL' ? 'MANUAL_OVERRIDE' : 'AUTO_DISPATCH';
}

function formatDriverLabel(driverId: string | null | undefined) {
  return driverId || 'UNASSIGNED';
}

function buildAssignmentNote(params: {
  source: AssignmentSource;
  previousDriverId: string | null;
  nextDriverId: string | null;
  capacityWarning?: string | null;
}) {
  const changeLabel = `${formatDriverLabel(params.previousDriverId)} -> ${formatDriverLabel(params.nextDriverId)}`;
  const sourceLabel = params.source === 'MANUAL' ? 'Manual override' : 'Auto assignment';
  return [sourceLabel, changeLabel, params.capacityWarning].filter(Boolean).join(' | ');
}

const WAREHOUSE_ACTION_STATES: Record<WarehouseLifecycleAction, WarehouseLifecycleStatus> = {
  ASSIGN: 'PENDING_RECEIPT',
  RECEIVE: 'RECEIVED_AT_WAREHOUSE',
  SORT: 'SORTING',
  READY_FOR_DISPATCH: 'READY_FOR_DISPATCH',
  RETURN_TO_WAREHOUSE: 'RETURNED_TO_WAREHOUSE',
};

function buildWarehouseLifecycleNote(params: {
  action: WarehouseLifecycleAction;
  warehouseName?: string | null;
  previousStatus?: string | null;
  nextStatus: WarehouseLifecycleStatus;
}) {
  const actionLabel =
    params.action === 'ASSIGN'
      ? 'Warehouse assigned'
      : params.action === 'RECEIVE'
        ? 'Received at warehouse'
        : params.action === 'SORT'
          ? 'Sorting'
          : params.action === 'READY_FOR_DISPATCH'
            ? 'Ready for dispatch'
            : 'Returned to warehouse';

  const warehouseLabel = params.warehouseName ? `: ${params.warehouseName}` : '';
  const previousLabel = params.previousStatus ? ` from ${normalizeWarehouseStatus(params.previousStatus)}` : '';
  return `${actionLabel}${warehouseLabel}${previousLabel} -> ${params.nextStatus}`;
}

function buildWarehouseCounterSeed() {
  return {
    PENDING_RECEIPT: 0,
    RECEIVED_AT_WAREHOUSE: 0,
    SORTING: 0,
    READY_FOR_DISPATCH: 0,
    RETURNED_TO_WAREHOUSE: 0,
  } satisfies Record<WarehouseLifecycleStatus, number>;
}

export class OrderService {
  static async updateStatus(
    orderId: string,
    status: string,
    auditContext?: { organizationId?: string | null; tenantId?: string | null } | null
  ) {
    const id = String(orderId ?? '').trim();

    if (!id) {
      return { error: 'orderId is required', status: 400 };
    }

    if (!status) {
      return { error: 'status is required', status: 400 };
    }

    const nextStatus = normalizeShipmentStatus(status);
    const scope = await resolveOrderScope({ auditContext });

    if (!scope?.organizationId) {
      return { error: 'Order not found', status: 404 };
    }

    const result = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: {
          AND: [
            { OR: [{ id }, { trackingId: id }] },
            tenantScopeWhere({
              organizationId: scope.organizationId,
              tenantId: scope.tenantId ?? null,
            }),
          ],
        },
      });

      if (!order) {
        return { error: 'Order not found', status: 404 };
      }

      // ── Strict status validation ──────────────────────────────────
      const currentStatus = normalizeShipmentStatus(order.status);

      if (!isValidTransition(currentStatus, nextStatus)) {
        return {
          error: `Invalid transition: cannot move from ${currentStatus} to ${nextStatus}`,
          status: 422,
        };
      }
      // ────────────────────────────────────────────────────────────────

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
        },
      });

      // 1. Create IntegrationEvent (Outbox Pattern)
      const idempotencyKey = `ORDER_STATUS_${order.id}_${nextStatus}`;
      try {
        await tx.integrationEvent.create({
          data: {
            eventType: "ORDER_STATUS_CHANGED",
            idempotencyKey,
            payload: serializePayload({
              orderId: order.id,
              oldStatus: currentStatus,
              newStatus: nextStatus,
              timestamp: new Date().toISOString()
            }),
            status: "PENDING"
          }
        });
      } catch (err: any) {
        if (err.code !== 'P2002') throw err;
        console.warn(`[OrderService] Deduplicated Status Event: ${idempotencyKey}`);
      }

      await appendLifecycleLogs({
        tx,
        orderId: order.id,
        status: nextStatus,
        note: `Changed from ${currentStatus}`,
      });

      return { data: updated, status: 200 };
    });

    // 3. Legacy Bridge (Optional)
    if (process.env.LEGACY_EVENTS === "true") {
      void emitShipmentEvent("ORDER_STATUS_UPDATED" as any, { orderId: id, status: nextStatus } as any);
    }

    return result;
  }

  static async updateWarehouseLifecycle(input: {
    orderId: string;
    action: WarehouseLifecycleAction;
    warehouseId?: string | null;
    note?: string | null;
    organizationId?: string | null;
    tenantId?: string | null;
    auditContext?: {
      organizationId?: string | null;
      tenantId?: string | null;
    } | null;
    actorId?: string | null;
    actorType?: string | null;
  }) {
    const id = String(input.orderId ?? '').trim();
    if (!id) throw new OrderServiceError(400, 'orderId is required');

    const scope = await resolveOrderScope(input);
    if (!scope?.organizationId) throw new OrderServiceError(404, 'Order not found');

    const action = input.action;
    if (!Object.prototype.hasOwnProperty.call(WAREHOUSE_ACTION_STATES, action)) {
      throw new OrderServiceError(400, 'Invalid warehouse action');
    }

    const nextWarehouseStatus = WAREHOUSE_ACTION_STATES[action];
    const order = await findOrder(id, scope.organizationId, scope.tenantId, {
      include: { warehouse: true },
    });

    if (!order) throw new OrderServiceError(404, 'Order not found');

    const resolvedWarehouseId = String(input.warehouseId || order.warehouseId || '').trim() || null;
    const needsWarehouse = action === 'ASSIGN' || action === 'RECEIVE' || action === 'SORT' || action === 'READY_FOR_DISPATCH' || action === 'RETURN_TO_WAREHOUSE';
    let targetWarehouse = null as null | { id: string; name: string; branchId: string | null };

    if (needsWarehouse) {
      if (!resolvedWarehouseId) {
        throw new OrderServiceError(400, 'warehouseId is required for warehouse lifecycle actions');
      }

      targetWarehouse = await prisma.warehouse.findFirst({
        where: {
          id: resolvedWarehouseId,
          organizationId: scope.organizationId,
        },
        select: { id: true, name: true, branchId: true },
      });

      if (!targetWarehouse) {
        throw new OrderServiceError(404, 'Warehouse not found');
      }

      if (order.branchId && targetWarehouse.branchId && order.branchId !== targetWarehouse.branchId) {
        throw new OrderServiceError(422, 'Warehouse must belong to the same branch as the order');
      }
    }

    const currentWarehouseStatus = normalizeWarehouseStatus(order.warehouseStatus || 'PENDING_RECEIPT');
    if (
      action !== 'ASSIGN' &&
      !canTransitionWarehouseStatus(currentWarehouseStatus, nextWarehouseStatus) &&
      currentWarehouseStatus !== nextWarehouseStatus
    ) {
      throw new OrderServiceError(
        422,
        `Invalid warehouse transition: cannot move from ${currentWarehouseStatus} to ${nextWarehouseStatus}`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const data: Prisma.OrderUpdateInput = {
        warehouseStatus: nextWarehouseStatus,
      };

      if (targetWarehouse) {
        data.warehouse = { connect: { id: targetWarehouse.id } };
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data,
        include: { warehouse: true },
      });

      await recordWarehouseLifecycle({
        db: tx,
        orderId: order.id,
        action,
        warehouseId: targetWarehouse?.id ?? order.warehouseId ?? null,
        warehouseName: targetWarehouse?.name ?? order.warehouse?.name ?? null,
        previousStatus: currentWarehouseStatus,
        nextStatus: nextWarehouseStatus,
        note:
          input.note ||
          buildWarehouseLifecycleNote({
            action,
            warehouseName: targetWarehouse?.name ?? order.warehouse?.name ?? null,
            previousStatus: currentWarehouseStatus,
            nextStatus: nextWarehouseStatus,
          }),
        organizationId: scope.organizationId,
        tenantId: scope.tenantId ?? null,
        actorId: input.actorId ?? null,
        actorType: input.actorType ?? 'ADMIN',
        updatedBy: input.actorType ?? 'ADMIN',
      });

      return updatedOrder;
    });

    return { data: updated, status: 200 };
  }

  static async listWarehouseShipments(params: {
    warehouseId?: string | null;
    branchId?: string | null;
    status?: string | null;
    deliveryStatusIn?: string[] | null;
    deliveryStatusNotIn?: string[] | null;
    search?: string | null;
    cursor?: string | null;
    page?: number;
    pageSize?: number;
    organizationId?: string | null;
    tenantId?: string | null;
    auditContext?: {
      organizationId?: string | null;
      tenantId?: string | null;
    } | null;
  }) {
    const scope = await resolveOrderScope(params);
    if (!scope?.organizationId) {
      return {
        data: [],
        meta: {
          total: 0,
          page: params.page ?? 1,
          pageSize: Math.min(50, params.pageSize ?? 20),
          totalPages: 0,
          counters: buildWarehouseCounterSeed(),
        },
      };
    }

    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(50, params.pageSize ?? 20);
    const search = String(params.search ?? '').trim();
    const deliveryStatusIn = Array.from(
      new Set(
        (params.deliveryStatusIn ?? []).flatMap((value) => {
          const raw = String(value || '').trim();
          if (!raw) return [];
          return [raw, normalizeShipmentStatus(raw)];
        })
      )
    );
    const deliveryStatusNotIn = Array.from(
      new Set(
        (params.deliveryStatusNotIn ?? []).flatMap((value) => {
          const raw = String(value || '').trim();
          if (!raw) return [];
          return [raw, normalizeShipmentStatus(raw)];
        })
      )
    );
    const baseWhere: Prisma.OrderWhereInput = {
      ...tenantScopeWhere(scope),
      ...(params.branchId && params.branchId !== 'global' ? { branchId: params.branchId } : {}),
      ...(params.warehouseId ? { warehouseId: params.warehouseId } : {}),
    };

    const listWhere: Prisma.OrderWhereInput = {
      ...baseWhere,
      ...(params.status ? { warehouseStatus: normalizeWarehouseStatus(params.status) } : {}),
      ...(deliveryStatusIn.length
        ? {
            status: {
              in: deliveryStatusIn,
            },
          }
        : {}),
      ...(deliveryStatusNotIn.length
        ? {
            NOT: {
              status: {
                in: deliveryStatusNotIn,
              },
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { trackingId: { contains: search } },
              { customerName: { contains: search } },
              { customerPhone: { contains: search } },
            ],
          }
        : {}),
    };

    const [total, counterRows, orders] = await Promise.all([
      prisma.order.count({ where: listWhere }),
      prisma.order.findMany({
        where: listWhere,
        select: { warehouseStatus: true },
      }),
      prisma.order.findMany({
        where: listWhere,
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          warehouse: { select: { id: true, name: true, location: true } },
          driver: { select: { id: true, name: true, phone: true } },
          merchant: { select: { id: true, name: true, companyName: true } },
        },
      }),
    ]);

    const counters = counterRows.reduce((acc, row) => {
      const key = normalizeWarehouseStatus(row.warehouseStatus || 'PENDING_RECEIPT');
      acc[key] += 1;
      return acc;
    }, buildWarehouseCounterSeed());

    return {
      data: orders,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
        counters,
      },
    };
  }

  static async adminUpdateOrder(input: {
    orderId: string;
    status?: string;
    driverId?: string;
    note?: string;
    organizationId?: string | null;
    tenantId?: string | null;
    auditContext?: {
      organizationId?: string | null;
      tenantId?: string | null;
    } | null;
  }) {
    const { orderId, status, driverId, note } = input;
    const id = String(orderId ?? '').trim();
    if (!id) throw new OrderServiceError(400, 'orderId is required');

    const scope = await resolveOrderScope(input);
    if (!scope?.organizationId) throw new OrderServiceError(404, 'Order not found');

    const order = await findOrder(id, scope.organizationId, scope.tenantId);
    if (!order) throw new OrderServiceError(404, 'Order not found');

    const updated = await prisma.$transaction(async (tx) => {
      const data: Prisma.OrderUpdateInput = {};
      const oldStatus = normalizeShipmentStatus(order.status);

      if (status) {
        const normalizedStatus = normalizeShipmentStatus(status);
        if (!isValidTransition(oldStatus, normalizedStatus)) {
          throw new OrderServiceError(422, `Invalid transition: cannot move from ${oldStatus} to ${normalizedStatus}`);
        }
        data.status = normalizedStatus;
      }

      if (driverId) {
        const driver = await tx.driver.findUnique({ where: { id: driverId } });
        if (!driver) throw new OrderServiceError(404, 'Driver not found');
        data.driver = { connect: { id: driverId } };
      }

      if (note) {
        data.notes = note;
      }

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data,
        include: { driver: true },
      });

      if (driverId && driverId !== order.driverId) {
        await tx.driver.update({ where: { id: driverId }, data: { status: 'BUSY' } });
        if (order.driverId) {
          await tx.driver.update({ where: { id: order.driverId }, data: { status: 'AVAILABLE' } });
        }

        // Outbox event for assignment change
        await tx.integrationEvent.create({
          data: {
            eventType: "ORDER_ASSIGNED",
            payload: JSON.stringify({
              orderId: order.id,
              driverId,
              timestamp: new Date().toISOString()
            }),
            status: "PENDING"
          }
        });
      }

      if (status && normalizeShipmentStatus(status) !== oldStatus) {
        const normalizedStatus = normalizeShipmentStatus(status);
        const idempotencyKey = `ORDER_STATUS_${order.id}_${normalizedStatus}`;
        try {
          await tx.integrationEvent.create({
            data: {
              eventType: "ORDER_STATUS_CHANGED",
              idempotencyKey,
              payload: serializePayload({
                orderId: order.id,
                oldStatus,
                newStatus: normalizedStatus,
                timestamp: new Date().toISOString()
              }),
              status: "PENDING"
            }
          });
        } catch (err: any) {
          if (err.code !== 'P2002') throw err;
        }

        await appendLifecycleLogs({
          tx,
          orderId: order.id,
          status: normalizedStatus,
          note: note || `Changed from ${oldStatus}`,
        });
      }

      return updatedOrder;
    });

    if (process.env.LEGACY_EVENTS === "true" && status) {
      void emitShipmentEvent("ORDER_STATUS_UPDATED" as any, { orderId: order.id, status } as any);
    }

    return updated;
  }

  static async adminReassignOrder(input: {
    orderId: string;
    driverId: string;
    organizationId?: string | null;
    tenantId?: string | null;
    auditContext?: {
      organizationId?: string | null;
      tenantId?: string | null;
    } | null;
  }) {
    return OrderService.adminUpdateOrder(input);
  }

  static async getTimeline(
    orderId: string,
    scopeInput?: {
      organizationId?: string | null;
      tenantId?: string | null;
      auditContext?: {
        organizationId?: string | null;
        tenantId?: string | null;
      } | null;
    }
  ) {
    const id = String(orderId ?? '').trim();
    if (!id) return [];

    const scope = await resolveOrderScope(scopeInput);
    if (!scope?.organizationId) return [];

    const order = await findOrder(id, scope.organizationId, scope.tenantId);
    if (!order) return [];

    let legacyEvents: Array<{ status: string; note?: string | null; createdAt: Date }> = [];
    try {
      const events = await (prisma as any).orderEvent.findMany({
        where: { orderId: order.id },
        orderBy: { createdAt: 'asc' },
        select: { status: true, note: true, createdAt: true },
      });
      if (Array.isArray(events)) {
        legacyEvents = events;
      }
    } catch {
      // Fallback for environments that do not have OrderEvent migrated yet.
    }

    const timeline = await prisma.orderTimeline.findMany({
      where: { orderId: order.id },
      orderBy: { createdAt: 'asc' },
      select: { status: true, note: true, createdAt: true, timestamp: true },
    });

    const normalizedTimeline = timeline.map((item) => ({
      status: item.status,
      time: item.timestamp || item.createdAt,
      note: item.note || null,
    }));

    if (!legacyEvents.length) {
      return normalizedTimeline;
    }

    const merged = new Map<string, { status: string; time: Date; note: string | null }>();

    for (const item of normalizedTimeline) {
      const timeValue = new Date(item.time);
      const key = `${String(item.status).toUpperCase()}|${timeValue.toISOString()}|${String(item.note || '')}`;
      merged.set(key, { status: String(item.status), time: timeValue, note: item.note || null });
    }

    for (const event of legacyEvents) {
      const eventTime = new Date(event.createdAt);
      const key = `${String(event.status).toUpperCase()}|${eventTime.toISOString()}|${String(event.note || '')}`;
      if (!merged.has(key)) {
        merged.set(key, { status: String(event.status), time: eventTime, note: event.note || null });
      }
    }

    return Array.from(merged.values()).sort((a, b) => a.time.getTime() - b.time.getTime());
  }

  static async assignDriver(input: {
    orderId: string;
    driverId: string;
    source?: AssignmentSource;
    organizationId?: string | null;
    tenantId?: string | null;
    auditContext?: {
      organizationId?: string | null;
      tenantId?: string | null;
    } | null;
  }): Promise<DriverAssignmentResult> {
    const { orderId, driverId } = input;
    const normalizedDriverId = driverId.trim();
    const source: AssignmentSource = input.source === 'AUTO' ? 'AUTO' : 'MANUAL';
    const scope = await resolveOrderScope(input);

    if (!scope?.organizationId) {
      throw new OrderServiceError(404, 'Order not found');
    }

    const order = await findOrder(orderId, scope.organizationId, scope.tenantId, { include: { driver: true } });
    if (!order) {
      throw new OrderServiceError(404, 'Order not found');
    }

    const manualOverrideActive = await prisma.$transaction(async (tx) => hasManualAssignmentOverride(tx, order.id));

    if (source === 'AUTO' && manualOverrideActive) {
      return {
        order,
        applied: false,
        source,
        previousDriverId: order.driverId,
        nextDriverId: order.driverId,
        manualOverrideActive: true,
        capacityWarning: null,
        reason: 'MANUAL_OVERRIDE',
      };
    }

    if (source === 'AUTO' && order.driverId) {
      return {
        order,
        applied: false,
        source,
        previousDriverId: order.driverId,
        nextDriverId: order.driverId,
        manualOverrideActive,
        capacityWarning: null,
        reason: 'ALREADY_ASSIGNED',
      };
    }

    if (normalizedDriverId && order.driverId === normalizedDriverId) {
      return {
        order,
        applied: false,
        source,
        previousDriverId: order.driverId,
        nextDriverId: order.driverId,
        manualOverrideActive: manualOverrideActive || source === 'MANUAL',
        capacityWarning: null,
        reason: 'UNCHANGED',
      };
    }

    if (!normalizedDriverId) {
      try {
        return await prisma.$transaction(async (tx) => {
          const updated = await tx.order.update({
            where: { id: order.id },
            data: {
              driver: { disconnect: true },
            },
            include: { driver: true },
          });

          if (order.driverId) {
            await syncDriverLoadStatus(tx, order.driverId);
          }

          if (source === 'MANUAL') {
            await appendShipmentLog({
              orderId: order.id,
              status: updated.status,
              updatedBy: getAssignmentActor(source),
              note: buildAssignmentNote({
                source,
                previousDriverId: order.driverId,
                nextDriverId: null,
              }),
              db: tx,
            });
          }

          return {
            order: updated,
            applied: true,
            source,
            previousDriverId: order.driverId,
            nextDriverId: null,
            manualOverrideActive: manualOverrideActive || source === 'MANUAL',
            capacityWarning: null,
          };
        });
      } catch (error: any) {
        console.error('[OrderService] assignDriver transaction failed', {
          orderId: order.id,
          nextDriverId: null,
          source,
          timeout: isTransactionTimeoutError(error),
          code: String(error?.code || ''),
          message: String(error?.message || 'Unknown error'),
        });
        throw error;
      }
    }

    const driver = await prisma.driver.findUnique({
      where: { id: normalizedDriverId },
    });

    if (!driver) {
      throw new OrderServiceError(404, 'Driver not found');
    }

    try {
      return await prisma.$transaction(async (tx) => {
        const currentOrder = await tx.order.findUnique({
          where: { id: order.id },
          select: { id: true, status: true, driverId: true },
        });

        if (!currentOrder) {
          throw new OrderServiceError(404, 'Order not found');
        }

        const previousStatus = normalizeShipmentStatus(currentOrder.status);
        if (TERMINAL_ORDER_STATUSES.has(previousStatus as (typeof TERMINAL_ORDER_STATUSES extends Set<infer T> ? T : never))) {
          throw new OrderServiceError(422, 'Cannot assign driver to a terminal order state');
        }

        const nextStatus = isValidTransition(previousStatus, 'PICKUP_REQUESTED')
          ? 'PICKUP_REQUESTED'
          : previousStatus;

        const isOrderActive = !TERMINAL_ORDER_STATUSES.has(previousStatus as (typeof TERMINAL_ORDER_STATUSES extends Set<infer T> ? T : never));
        const existingTargetLoad = await countActiveOrdersForDriver(tx, normalizedDriverId);
        const projectedTargetLoad = existingTargetLoad + (currentOrder.driverId === normalizedDriverId || !isOrderActive ? 0 : 1);
        const capacityWarning =
          projectedTargetLoad > MAX_ACTIVE_ORDERS_PER_DRIVER
            ? `Driver will exceed the recommended limit of ${MAX_ACTIVE_ORDERS_PER_DRIVER} active orders.`
            : null;

        const updated = await tx.order.update({
          where: { id: order.id },
          data: {
            driver: { connect: { id: normalizedDriverId } },
            status: nextStatus,
          },
          include: { driver: true },
        });

        await syncDriverLoadStatus(tx, normalizedDriverId);

        if (currentOrder.driverId && currentOrder.driverId !== normalizedDriverId) {
          await syncDriverLoadStatus(tx, currentOrder.driverId);
        }

        await tx.integrationEvent.create({
          data: {
            eventType: "ORDER_ASSIGNED",
            payload: JSON.stringify({
              orderId: order.id,
              previousDriverId: currentOrder.driverId,
              driverId: normalizedDriverId,
              source,
              manualOverride: source === 'MANUAL',
              status: nextStatus,
              timestamp: new Date().toISOString()
            }),
            status: "PENDING"
          }
        });

        if (nextStatus !== previousStatus) {
          await appendLifecycleLogs({
            tx,
            orderId: order.id,
            status: nextStatus,
            note: `Changed from ${previousStatus}`,
          });
        }

        await appendShipmentLog({
          orderId: order.id,
          status: updated.status,
          updatedBy: getAssignmentActor(source),
          note: buildAssignmentNote({
            source,
            previousDriverId: currentOrder.driverId,
            nextDriverId: normalizedDriverId,
            capacityWarning,
          }),
          db: tx,
        });

        return {
          order: updated,
          applied: true,
          source,
          previousDriverId: currentOrder.driverId,
          nextDriverId: normalizedDriverId,
          manualOverrideActive: manualOverrideActive || source === 'MANUAL',
          capacityWarning,
        };
      });
    } catch (error: any) {
      console.error('[OrderService] assignDriver transaction failed', {
        orderId: order.id,
        nextDriverId: normalizedDriverId,
        source,
        timeout: isTransactionTimeoutError(error),
        code: String(error?.code || ''),
        message: String(error?.message || 'Unknown error'),
      });
      throw error;
    }
  }

  static async getTrackingDetails(
    trackingId: string,
    scopeInput?: {
      organizationId?: string | null;
      tenantId?: string | null;
      auditContext?: {
        organizationId?: string | null;
        tenantId?: string | null;
      } | null;
    }
  ) {
    const id = String(trackingId ?? '').trim();
    if (!id) throw new OrderServiceError(400, 'Tracking ID required');

    const scope = await resolveOrderScope(scopeInput);
    if (!scope?.organizationId) throw new OrderServiceError(404, 'Order not found');

    const order = await findOrder(id, scope.organizationId, scope.tenantId);
    if (!order) throw new OrderServiceError(404, 'Order not found');

    return {
      trackingId: order.trackingId,
      status: order.status,
      customerName: order.customerName,
      address: order.deliveryAddress,
    };
  }

  static async listOrders(params: {
    cursor?: string;
    pageSize?: number;
    status?: string;
  }) {
    const take = Math.min(50, params.pageSize ?? 20);
    const skip = params.cursor ? 1 : 0;
    
    const where: import('@prisma/client').Prisma.OrderWhereInput = {};
    if (params.status) {
      where.status = params.status;
    }

    const orders = await prisma.order.findMany({
      take,
      skip,
      cursor: params.cursor ? { id: params.cursor } : undefined,
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        trackingId: true,
        status: true,
        customerName: true,
        customerPhone: true,
        deliveryAddress: true,
        codAmount: true,
        createdAt: true,
      },
    });

    const nextCursor = orders.length === take ? orders[orders.length - 1].id : null;

    return { data: orders, nextCursor };
  }

  static async createOrder(data: any) {
    // Generate tracking ID with company prefix
    const orgPrefix = await (async () => {
      try {
        const org = await prisma.organization.findUnique({
          where: { id: data.organizationId },
          select: { name: true },
        });
        if (org?.name) {
          const words = org.name.trim().split(/\s+/);
          if (words.length >= 2) {
            return (words[0][0] + words[1][0]).toUpperCase();
          }
          return org.name.slice(0, 2).toUpperCase();
        }
      } catch {}
      return "DL";
    })();
    const trackingId = `${orgPrefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`;
    const codAmount = Number(data.codAmount ?? 0);
    
    if (Number.isNaN(codAmount) || codAmount < 0) {
      throw new OrderServiceError(400, 'Invalid COD amount');
    }

    const productName = String(data.productName || '').trim() || "General Item";

    if (!data.organizationId) {
      throw new Error("Organization is required");
    }

    if (!data.merchantId) {
      const merchantName = String(data.merchantName || 'Default Merchant').trim();
      let merchant = await prisma.merchant.findFirst({
        where: { name: merchantName, organizationId: data.organizationId },
        select: { id: true },
      });
      if (!merchant) {
        merchant = await prisma.merchant.findUnique({
          where: { name: merchantName },
          select: { id: true },
        });
      }
      if (!merchant) {
        merchant = await prisma.merchant.create({
          data: {
            name: merchantName,
            companyName: merchantName,
            contactName: merchantName,
            phone: '0000000000',
            organizationId: data.organizationId,
            shippingStatus: 'ACTIVE',
          },
          select: { id: true },
        });
      }
      data.merchantId = merchant.id;
    }

    const customerPhone = String(data.customerPhone || '').replace(/\D/g, '');
    if (!customerPhone) {
      throw new OrderServiceError(400, 'customerPhone is required');
    }

    const parsedLat = Number(data.lat);
    const parsedLng = Number(data.lng);
    const coordinates = Number.isFinite(parsedLat) && Number.isFinite(parsedLng)
      ? { lat: parsedLat, lng: parsedLng }
      : await geocodeAddress({
          address: String(data.deliveryAddress || ''),
          district: String(data.area || ''),
          city: String(data.city || ''),
          zone: String(data.zone || data.area || ''),
          phone: customerPhone,
        });

    // 1. Resolve Customer (Strict Relational Integrity - Phone + Name)
    console.log("[OrderService] Resolving customer for:", customerPhone);
    const customer = await prisma.customer.upsert({
      where: {
        phone_name_unique: {
          phone: customerPhone,
          name: String(data.customerName || '').trim(),
        },
      },
      update: {
        address: data.deliveryAddress,
      },
      create: {
        name: String(data.customerName || '').trim(),
        phone: customerPhone,
        organizationId: data.organizationId,
        address: data.deliveryAddress,
      },
    });

    console.log("[OrderService] Attempting to create order in database...");
    const order = await prisma.$transaction(async (tx) => {
      const createData: any = {
        trackingId,
        orderCode: data.orderCode || crypto.randomUUID(),
        customerName: String(data.customerName || '').trim(),
        customerPhone,
        codAmount,
        phone2: data.phone2 || null,
        deliveryAddress: data.deliveryAddress,
        pickupAddress: null,
        governorate: data.city || null,
        area: data.area || null,
        landmark: data.landmark || null,
        productName: productName,
        quantity: Number(data.quantity) || 1,
        pickupBranch: data.pickupBranch || null,
        deliveryType: data.deliveryType || 'DELIVERY',
        notes: data.notes || null,
        lat: coordinates.lat,
        lng: coordinates.lng,
        // Backward compatibility for modules still reading these fields.
        driverLat: coordinates.lat,
        driverLng: coordinates.lng,
        status: 'CREATED',
        merchant: { connect: { id: data.merchantId } },
        customer: { connect: { id: customer.id } },
        organization: { connect: { id: data.organizationId } },
      };

      if (data.tenantId) {
        createData.tenant = { connect: { id: String(data.tenantId) } };
      }

      let newOrder: any;
      try {
        newOrder = await (tx.order as any).create({ data: createData });
      } catch {
        delete createData.tenant;
        newOrder = await tx.order.create({ data: createData });
      }

      await appendLifecycleLogs({
        tx,
        orderId: newOrder.id,
        status: 'CREATED',
        note: 'Status updated',
      });

      // 2. Outbox Event (ORDER_CREATED)
      const idempotencyKey = `ORDER_CREATED_${newOrder.trackingId}`;
      try {
        await tx.integrationEvent.create({
          data: {
            eventType: "ORDER_CREATED",
            idempotencyKey,
            payload: serializePayload({
              orderId: newOrder.id,
              trackingId: newOrder.trackingId,
              merchantId: newOrder.merchantId,
              timestamp: new Date().toISOString()
            }),
            status: "PENDING"
          }
        });
      } catch (err: any) {
        if (err.code !== 'P2002') throw err;
      }

      return newOrder;
    });

    console.log("[OrderService] DB Order created successfully:", order.id);

    let finalizedOrder = order;
    if (data.driverId) {
      const assignment = await this.assignDriver({
        orderId: order.id,
        driverId: String(data.driverId),
        source: 'MANUAL',
      });
      finalizedOrder = assignment.order;
    }

    // Legacy Bridge
    if (process.env.LEGACY_EVENTS === "true") {
      void emitShipmentEvent("ORDER_CREATED", { orderId: order.id });
    }

    return finalizedOrder;
  }

  static async importBulkOrders(rows: any[], defaultOrganizationId?: string | null, defaultTenantId?: string | null) {
    const validOrders: any[] = [];
    const errors: Array<{ row: number; reason: string; data?: any; rawData?: any; parsedData?: any }> = [];
    let failedCount = 0;
    let nonMeaningfulRows = 0;
    let skippedExistingOrders = 0;
    let dedupedByCreateConflict = 0;

    // Cache for organizations and merchants to avoid excessive DB calls
    const orgCache = new Map<string, string>();
    const merchantCache = new Map<string, string>();
    const seenTrackingIds = new Set<string>();
    const seenOrderCodes = new Set<string>();
    const seenBusinessKeys = new Set<string>();

    const isPlaceholderValue = (value: string) => {
      const normalized = String(value || '').trim().toLowerCase();
      return !normalized || normalized === 'nan' || normalized === 'null' || normalized === 'undefined';
    };

    const normalizeMerchantName = (value: string) => String(value || '').trim().replace(/\s+/g, ' ');

    const normalizeBusinessValue = (value: string | number | null | undefined) =>
      String(value ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');

    const sanitizeImportError = (err: any, fallback = 'Row import failed') => {
      const code = String(err?.code || '');

      if (code === 'P2002') {
        return 'Duplicate value detected for a unique field (tracking ID, order code, or merchant name).';
      }
      if (code === 'P2003') {
        return 'Invalid related reference (organization, merchant, or customer).';
      }
      if (code === 'P2025') {
        return 'A required related record was not found.';
      }

      const raw = String(err?.message || '').trim();
      if (!raw) return fallback;

      if (raw.includes('Invalid `prisma.') || raw.includes('PrismaClientValidationError')) {
        return 'Invalid row data for database operation.';
      }

      return raw.length > 240 ? `${raw.slice(0, 237)}...` : raw;
    };

    const resolveMerchantId = async (merchantNameInput: string, organizationId: string) => {
      const merchantName = normalizeMerchantName(merchantNameInput);
      if (isPlaceholderValue(merchantName)) {
        throw new Error('merchantName is required');
      }

      const merchantCacheKey = merchantName.toLowerCase();
      const cachedMerchantId = merchantCache.get(merchantCacheKey);
      if (cachedMerchantId) {
        return cachedMerchantId;
      }

      const existingByName = await prisma.merchant.findUnique({ where: { name: merchantName } });
      if (existingByName) {
        merchantCache.set(merchantCacheKey, existingByName.id);
        return existingByName.id;
      }

      try {
        const createdMerchant = await prisma.merchant.create({
          data: {
            name: merchantName,
            companyName: merchantName,
            contactName: merchantName,
            phone: '0000000000',
            organizationId,
            shippingStatus: 'ACTIVE',
          },
        });

        merchantCache.set(merchantCacheKey, createdMerchant.id);
        return createdMerchant.id;
      } catch (merchantCreateError: any) {
        // Race-safe fallback for concurrent inserts with same unique merchant name.
        if (String(merchantCreateError?.code || '') === 'P2002') {
          const raceWinner = await prisma.merchant.findUnique({ where: { name: merchantName } });
          if (raceWinner) {
            merchantCache.set(merchantCacheKey, raceWinner.id);
            return raceWinner.id;
          }
        }
        throw merchantCreateError;
      }
    };

    for (const [index, row] of rows.entries()) {
      const rowNum = index + 2;
      
      // Helper to pick values regardless of case/spacing
      const pick = (r: any, keys: string[]) => {
        const rowKeys = Object.keys(r);
        const found = rowKeys.find(k => keys.includes(k.trim().toLowerCase()));
        return found ? String(r[found] || '').trim() : '';
      };

      const rawPhone = pick(row, ['phone', 'customerphone', 'customer phone', 'phone number', 'phonenumber', 'customer_phone']);
      const rawName = pick(row, ['customername', 'customer name', 'name', 'customer_name', 'client name']);
      const rawAddress = pick(row, ['deliveryaddress', 'delivery address', 'address', 'delivery_address', 'location']);

      // 0. Skip non-meaningful rows (CRITICAL FIX)
      // A row is only meaningful if it has at least a Name, Phone, or Address.
      // This skips rows that only have default values (like 'status') but no actual order data.
      const isMeaningful = !!(rawName || rawPhone || rawAddress);
      
      if (!isMeaningful) {
        nonMeaningfulRows += 1;
        continue;
      }

      try {
        const normalizePhone = (p: any) => {
          if (!p) return null;
          const clean = String(p).replace(/\D/g, '');
          if (clean.length < 8) return null;
          return clean.startsWith('0') ? clean : '0' + clean;
        };

        const phone = normalizePhone(rawPhone);

        const cleanRow = {
          trackingId: pick(row, ['trackingid', 'tracking id', 'tracking_id', 'orderid', 'order id', 'order_id']),
          orderCode: pick(row, ['ordercode', 'order code', 'order_code', 'id']),
          customerName: rawName || "Unknown Customer",
          customerPhone: phone,
          phone2: normalizePhone(pick(row, ['phone2', 'secondary phone', 'mobile2'])),
          city: pick(row, ['city', 'zone', 'governorate', 'area']),
          area: pick(row, ['area', 'district', 'region']),
          deliveryAddress: pick(row, ['deliveryaddress', 'delivery address', 'address', 'delivery_address', 'location']),
          landmark: pick(row, ['landmark', 'near by', 'famous place']),
          productName: pick(row, ['productname', 'product name', 'item', 'product_name']),
          quantity: parseInt(pick(row, ['quantity', 'qty', 'count'])) || 1,
          codAmount: Number(pick(row, ['codamount', 'cod amount', 'amount', 'price', 'total', 'cod_amount', 'cod'])),
          merchantId: pick(row, ['merchantid', 'merchant id', 'merchant_id']),
          merchantName: normalizeMerchantName(pick(row, ['merchantname', 'merchant name', 'merchant_name', 'merchant'])) || 'Default Merchant',
          organizationId: pick(row, ['organizationid', 'organization id', 'orgid', 'org id', 'organization_id']),
          organizationName: pick(row, ['organizationname', 'organization name', 'orgname', 'org name', 'organization_name']),
          pickupBranch: pick(row, ['pickupbranch', 'pickup branch', 'branch']),
          deliveryType: pick(row, ['deliverytype', 'delivery type', 'type']).toUpperCase() || 'DELIVERY',
          notes: pick(row, ['notes', 'note', 'comment', 'instruction']),
          status: pick(row, ['status', 'state', 'current status']).toUpperCase() || 'CREATED',
          lat: Number(pick(row, ['lat', 'latitude', 'coord_lat'])),
          lng: Number(pick(row, ['lng', 'lon', 'longitude', 'coord_lng'])),
        };

        // 2. Resolve Organization (CRITICAL: Strict Session Enforcement)
        // We prioritize the organizationId passed from the session/headers to ensure data isolation.
        let organizationId = defaultOrganizationId;

        // If no session organizationId, try to resolve from row (only as fallback)
        if (!organizationId) {
          const rowOrgId = pick(row, ['organizationid', 'organization id', 'orgid', 'org id', 'organization_id']);
          const rowOrgName = pick(row, ['organizationname', 'organization name', 'orgname', 'org name', 'organization_name']);

          if (rowOrgId && rowOrgId !== 'NaN') {
            const org = await prisma.organization.findUnique({ where: { id: rowOrgId } });
            if (org) organizationId = org.id;
          }

          if (!organizationId && rowOrgName && rowOrgName !== 'NaN') {
            const org = await prisma.organization.findFirst({
              where: { name: { equals: rowOrgName, mode: 'insensitive' } }
            });
            if (org) organizationId = org.id;
          }
        }

        // Final safety check: if still no organization, we MUST reject to prevent "invisible" orders
        if (!organizationId) {
          throw new Error('No organization context. Please ensure you are logged in.');
        }

        // 3. Validation Before Prisma
        if (!cleanRow.customerName) throw new Error('customerName is required');
        if (!cleanRow.customerPhone) {
          throw new Error('Valid customerPhone is required');
        }
        if (!cleanRow.deliveryAddress) throw new Error('deliveryAddress (address) is required');
        if (Number.isNaN(cleanRow.codAmount) || cleanRow.codAmount < 0) {
          throw new Error('codAmount must be a non-negative number');
        }
        if (isPlaceholderValue(cleanRow.merchantName)) {
          throw new Error('merchantName is required');
        }

        // 4. Idempotency Check (Check for existing trackingId)
        if (cleanRow.trackingId && cleanRow.trackingId !== 'NaN') {
          if (seenTrackingIds.has(cleanRow.trackingId)) {
            throw new Error(`Duplicate trackingId in import file: ${cleanRow.trackingId}`);
          }

          const existing = await prisma.order.findUnique({ where: { trackingId: cleanRow.trackingId } });
          if (existing) {
            skippedExistingOrders += 1;
            validOrders.push(existing);
            continue;
          }

          seenTrackingIds.add(cleanRow.trackingId);
        }

        if (cleanRow.orderCode && cleanRow.orderCode !== 'NaN') {
          if (seenOrderCodes.has(cleanRow.orderCode)) {
            throw new Error(`Duplicate orderCode in import file: ${cleanRow.orderCode}`);
          }

          const existingByOrderCode = await prisma.order.findFirst({ where: { orderCode: cleanRow.orderCode } });
          if (existingByOrderCode) {
            throw new Error(`orderCode already exists: ${cleanRow.orderCode}`);
          }

          seenOrderCodes.add(cleanRow.orderCode);
        }

        const hasTrackingId = !!(cleanRow.trackingId && cleanRow.trackingId !== 'NaN');
        const hasOrderCode = !!(cleanRow.orderCode && cleanRow.orderCode !== 'NaN');

        // Deterministic fallback idempotency for rows missing external identifiers.
        if (!hasTrackingId && !hasOrderCode) {
          const businessKey = [
            normalizeBusinessValue(organizationId),
            normalizeBusinessValue(cleanRow.customerPhone),
            normalizeBusinessValue(cleanRow.customerName),
            normalizeBusinessValue(cleanRow.deliveryAddress),
            normalizeBusinessValue(cleanRow.codAmount),
            normalizeBusinessValue(cleanRow.productName),
            normalizeBusinessValue(cleanRow.quantity),
          ].join('|');

          if (seenBusinessKeys.has(businessKey)) {
            throw new Error('Duplicate business row in import file (missing trackingId/orderCode).');
          }

          const existingByBusinessKey = await prisma.order.findFirst({
            where: {
              organizationId,
              customerPhone: cleanRow.customerPhone,
              customerName: cleanRow.customerName,
              deliveryAddress: cleanRow.deliveryAddress,
              codAmount: cleanRow.codAmount,
              productName: cleanRow.productName,
              quantity: cleanRow.quantity,
            },
          });

          if (existingByBusinessKey) {
            skippedExistingOrders += 1;
            validOrders.push(existingByBusinessKey);
            seenBusinessKeys.add(businessKey);
            continue;
          }

          seenBusinessKeys.add(businessKey);
        }

        // 5. Resolve Merchant safely (find/create with race-safe duplicate handling).
        const resolvedMerchantId = await resolveMerchantId(cleanRow.merchantName, organizationId);

        // 6. Resolve/Upsert Customer
        const customer = await prisma.customer.upsert({
          where: {
            phone_name_unique: {
              phone: cleanRow.customerPhone,
              name: cleanRow.customerName,
            },
          },
          update: {
            address: cleanRow.deliveryAddress,
            organizationId
          },
          create: {
            name: cleanRow.customerName,
            phone: cleanRow.customerPhone,
            organizationId,
            address: cleanRow.deliveryAddress,
          },
        });

        // 7. Safe Create Wrapper
        const finalTrackingId = (cleanRow.trackingId && cleanRow.trackingId !== 'NaN') 
          ? cleanRow.trackingId 
          : `TRK-${crypto.randomUUID()}`;
        const finalOrderCode = (cleanRow.orderCode && cleanRow.orderCode !== 'NaN') 
          ? cleanRow.orderCode 
          : crypto.randomUUID();

        const parsedLat = Number((cleanRow as any).lat);
        const parsedLng = Number((cleanRow as any).lng);
        const coordinates = Number.isFinite(parsedLat) && Number.isFinite(parsedLng)
          ? { lat: parsedLat, lng: parsedLng }
          : await geocodeAddress({
              address: cleanRow.deliveryAddress || '',
              district: cleanRow.area || '',
              city: cleanRow.city || '',
              zone: cleanRow.city || cleanRow.area || '',
              phone: cleanRow.customerPhone || '',
            });

        if (!hasTrackingId && !hasOrderCode) {
          const lastChanceDuplicate = await prisma.order.findFirst({
            where: {
              organizationId,
              customerPhone: cleanRow.customerPhone,
              customerName: cleanRow.customerName,
              deliveryAddress: cleanRow.deliveryAddress,
              codAmount: cleanRow.codAmount,
              productName: cleanRow.productName,
              quantity: cleanRow.quantity,
            },
          });

          if (lastChanceDuplicate) {
            skippedExistingOrders += 1;
            validOrders.push(lastChanceDuplicate);
            continue;
          }
        }

        let order;
        try {
          order = await prisma.order.create({
            data: {
              trackingId: finalTrackingId,
              orderCode: finalOrderCode,
              customerName: cleanRow.customerName,
              customerPhone: cleanRow.customerPhone,
              phone2: cleanRow.phone2 || null,
              governorate: cleanRow.city,
              area: cleanRow.area || null,
              deliveryAddress: cleanRow.deliveryAddress,
              landmark: cleanRow.landmark || null,
              productName: cleanRow.productName,
              quantity: cleanRow.quantity,
              codAmount: cleanRow.codAmount,
              notes: cleanRow.notes || null,
              status: cleanRow.status || 'CREATED',
              merchant: { connect: { id: resolvedMerchantId } },
              customer: { connect: { id: customer.id } },
              organization: { connect: { id: organizationId } },
              ...(defaultTenantId ? { tenant: { connect: { id: defaultTenantId } } } : {}),
              pickupBranch: cleanRow.pickupBranch || null,
              deliveryType: cleanRow.deliveryType || 'DELIVERY',
              pickupAddress: null,
              lat: coordinates.lat,
              lng: coordinates.lng,
              // Keep old coordinate fields in sync while legacy modules still reference them.
              driverLat: coordinates.lat,
              driverLng: coordinates.lng,
            }
          });
        } catch (createErr: any) {
          const code = String(createErr?.code || '');
          if (code === 'P2002') {
            const existingByUnique = await prisma.order.findFirst({
              where: {
                OR: [
                  { trackingId: finalTrackingId },
                  { orderCode: finalOrderCode },
                ],
              },
            });

            if (existingByUnique) {
              dedupedByCreateConflict += 1;
              validOrders.push(existingByUnique);
              continue;
            }
          }
          throw createErr;
        }

        // Event Dispatching
        void emitShipmentEvent("ORDER_CREATED", { orderId: order.id });
        validOrders.push(order);

      } catch (err: any) {
        const cleanReason = sanitizeImportError(err, 'Row import failed');
        console.error(`[OrderService] Row ${rowNum} failed:`, cleanReason);
        failedCount++;
        errors.push({ 
          row: rowNum, 
          reason: cleanReason,
          rawData: row,
          parsedData: row.customerName ? { customerName: row.customerName, phone: row.customerPhone || row.phone } : null
        });
      }
    }

    console.info('[OrderService] Bulk import summary', {
      totalRows: rows.length,
      imported: validOrders.length,
      failed: failedCount,
      nonMeaningfulRows,
      skippedExistingOrders,
      dedupedByCreateConflict,
    });

    return {
      successCount: validOrders.length,
      failedCount,
      errors
    };
  }

  static async exportOrders() {
    const orders = await prisma.order.findMany({
      include: {
        organization: true,
        merchant: true
      },
      orderBy: { createdAt: 'desc' },
    });

    if (orders.length > 0) {
      console.log("FIRST ORDER DEBUG:", JSON.stringify(orders[0], null, 2));
    }

    const headers = [
      'trackingId', 
      'customerName', 
      'phone', 
      'address', 
      'zone', 
      'merchantId', 
      'merchantName', 
      'organizationId', 
      'organizationName', 
      'amount', 
      'status',
      'notes'
    ];

    const rows = orders.map(o => {
      // Debug logging per user request
      console.log("Exporting order:", {
        id: o.id,
        organization: o.organization,
      });

      const orgId = o.organization?.id || o.organizationId || '';
      const orgName = o.organization?.name || 'Default Organization';
      const mId = o.merchant?.id || o.merchantId || '';
      const mName = o.merchant?.name || '';

      return [
        o.trackingId,
        o.customerName,
        o.customerPhone,
        o.deliveryAddress,
        o.governorate || o.area || '',
        (mId !== 'NaN') ? mId : '',
        (mName !== 'NaN') ? mName : '',
        (orgId !== 'NaN') ? orgId : '',
        (orgName !== 'NaN') ? orgName : 'Default Organization',
        o.codAmount,
        o.status,
        o.notes || ''
      ];
    });

    const csvContent = [headers, ...rows].map(e => {
      return e.map(val => {
        const s = String(val ?? '').replace(/"/g, '""');
        return s.includes(',') || s.includes('\n') || s.includes('"') ? `"${s}"` : s;
      }).join(",");
    }).join("\n");

    return csvContent;
  }
}

// Compatibility exports
export const OrdersService = OrderService;

