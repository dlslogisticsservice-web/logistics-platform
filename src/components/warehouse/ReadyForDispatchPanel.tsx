'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from '@/components/I18nContext';
import {
  getAffectedOrderIds,
  isQueueInvalidatingWorkflowStatus,
  publishWorkflowSync,
  subscribeWorkflowSync,
} from '@/lib/runtime-sync';

interface DispatchOrder {
  id: string;
  trackingId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  status: string;
  warehouseStatus: string;
  driverId: string | null;
  driver: { id: string; name: string; phone: string } | null;
  merchant: { id: string; name: string; companyName: string | null } | null;
  createdAt: string;
  updatedAt: string;
}

interface AvailableDriver {
  id: string;
  name: string;
  phone: string;
  status: string;
}

interface ReadyForDispatchPanelProps {
  warehouseId: string;
  warehouseName: string;
  branchId?: string;
  onRefresh?: () => void;
}

export default function ReadyForDispatchPanel({
  warehouseId,
  warehouseName,
  branchId = 'global',
  onRefresh,
}: ReadyForDispatchPanelProps) {
  const { t } = useTranslation();

  const [orders, setOrders] = useState<DispatchOrder[]>([]);
  const [drivers, setDrivers] = useState<AvailableDriver[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [loading, setLoading] = useState(false);
  const [driversLoading, setDriversLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ordersRequestIdRef = useRef(0);
  const driversRequestIdRef = useRef(0);
  const mountedRef = useRef(false);
  const hasQueueDataRef = useRef(false);
  const hasDriversDataRef = useRef(false);
  const ordersAbortRef = useRef<AbortController | null>(null);
  const driversAbortRef = useRef<AbortController | null>(null);
  const activeOrdersScopeRef = useRef('');
  const activeDriversScopeRef = useRef('');

  // Per-row driver selection (orderId → driverId)
  const [selectedDrivers, setSelectedDrivers] = useState<Record<string, string>>({});
  // Multi-select order IDs
  const [selectedOrderIds, setSelectedOrderIds] = useState<Set<string>>(new Set());
  // Batch driver for selected orders
  const [batchDriverId, setBatchDriverId] = useState('');

  // In-flight guards
  const [assigningIds, setAssigningIds] = useState<Set<string>>(new Set());
  const [handingOverIds, setHandingOverIds] = useState<Set<string>>(new Set());
  const [outForDeliveryIds, setOutForDeliveryIds] = useState<Set<string>>(new Set());
  const [batchAssigning, setBatchAssigning] = useState(false);

  const assignableStatuses = new Set(['CREATED', 'PICKUP_REQUESTED', 'ASSIGNED', 'PICKED_UP', 'READY_FOR_DISPATCH', 'RETURNED']);
  const handoverStatuses = new Set(['PICKUP_REQUESTED', 'READY_FOR_DISPATCH', 'RETURNED']);
  const outForDeliveryStatuses = new Set(['HANDED_TO_DRIVER', 'PICKUP_CONFIRMED']);

  // ── Load orders ─────────────────────────────────────────────────────────────

  const loadOrders = useCallback(async () => {
    const scopeKey = `${warehouseId}|${branchId}|${search}|${page}|${pageSize}`;
    activeOrdersScopeRef.current = scopeKey;

    ordersAbortRef.current?.abort();
    const controller = new AbortController();
    ordersAbortRef.current = controller;
    const requestId = ++ordersRequestIdRef.current;

    if (!hasQueueDataRef.current) {
      setLoading(true);
    }

    try {
      const qs = new URLSearchParams({
        warehouseId,
        branchId,
        search,
        page: String(page),
        pageSize: String(pageSize),
      });
      const res = await fetch(`/api/admin/warehouse/${warehouseId}/ready-for-dispatch?${qs}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('Failed to load dispatch queue');

      if (!mountedRef.current || requestId !== ordersRequestIdRef.current || activeOrdersScopeRef.current !== scopeKey) {
        return;
      }

      const data = await res.json();
      hasQueueDataRef.current = true;
      setOrders(data.data ?? []);
      setTotal(data.meta?.total ?? 0);
      setError(null);
    } catch (err: any) {
      if (!mountedRef.current || requestId !== ordersRequestIdRef.current || activeOrdersScopeRef.current !== scopeKey || err?.name === 'AbortError') {
        return;
      }

      if (!hasQueueDataRef.current) {
        setError(t('dispatch.loadQueueError'));
      }
    } finally {
      if (mountedRef.current && requestId === ordersRequestIdRef.current && activeOrdersScopeRef.current === scopeKey) {
        setLoading(false);
      }
    }
  }, [warehouseId, branchId, search, page]);

  // ── Load available drivers ───────────────────────────────────────────────────

  const loadDrivers = useCallback(async () => {
    const scopeKey = `${warehouseId}|${branchId}`;
    activeDriversScopeRef.current = scopeKey;

    driversAbortRef.current?.abort();
    const controller = new AbortController();
    driversAbortRef.current = controller;
    const requestId = ++driversRequestIdRef.current;

    if (!hasDriversDataRef.current) {
      setDriversLoading(true);
    }

    try {
      const qs = new URLSearchParams({ branchId });
      const res = await fetch(`/api/admin/drivers?${qs}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error();

      if (!mountedRef.current || requestId !== driversRequestIdRef.current || activeDriversScopeRef.current !== scopeKey) {
        return;
      }

      const data = await res.json();
      hasDriversDataRef.current = true;
      setDrivers(data.data ?? []);
    } catch (err: any) {
      if (!mountedRef.current || requestId !== driversRequestIdRef.current || activeDriversScopeRef.current !== scopeKey || err?.name === 'AbortError') {
        return;
      }
      // Non-critical: dispatch queue still works without driver list populated
    } finally {
      if (mountedRef.current && requestId === driversRequestIdRef.current && activeDriversScopeRef.current === scopeKey) {
        setDriversLoading(false);
      }
    }
  }, [warehouseId, branchId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
      ordersAbortRef.current?.abort();
      driversAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    ordersAbortRef.current?.abort();
    driversAbortRef.current?.abort();
    ordersRequestIdRef.current += 1;
    driversRequestIdRef.current += 1;
    hasQueueDataRef.current = false;
    hasDriversDataRef.current = false;
    setOrders([]);
    setTotal(0);
    setSelectedOrderIds(new Set());
    setSelectedDrivers({});
    setBatchDriverId('');
    setPage(1);
    setSearch('');
    setDraftSearch('');
    setError(null);
  }, [warehouseId, branchId]);

  useEffect(() => {
    void loadOrders();

    return () => {
      ordersAbortRef.current?.abort();
    };
  }, [warehouseId, branchId, page, search]);

  useEffect(() => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
    }

    pollIntervalRef.current = setInterval(() => {
      void loadOrders();
    }, 15000);

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [loadOrders]);

  useEffect(() => {
    void loadDrivers();

    return () => {
      driversAbortRef.current?.abort();
    };
  }, [loadDrivers]);

  useEffect(() => {
    return subscribeWorkflowSync((event) => {
      if (event.warehouseId && event.warehouseId !== warehouseId) {
        return;
      }

      const affectedOrderIds = getAffectedOrderIds(event);
      if (isQueueInvalidatingWorkflowStatus(event.status) && affectedOrderIds.length > 0) {
        setOrders((prev) => prev.filter((order) => !affectedOrderIds.includes(order.id)));
        setSelectedOrderIds((prev) => {
          const next = new Set(prev);
          affectedOrderIds.forEach((orderId) => next.delete(orderId));
          return next;
        });
      }

      void Promise.all([loadOrders(), loadDrivers()]).then(() => onRefresh?.());
    });
  }, [warehouseId, loadOrders, loadDrivers, onRefresh]);

  // ── Search debounce ──────────────────────────────────────────────────────────

  const handleSearchChange = (value: string) => {
    setDraftSearch(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      setSearch((prev) => {
        if (prev === value) {
          return prev;
        }
        setPage(1);
        return value;
      });
    }, 400);
  };

  // ── Single driver assign ──────────────────────────────────────────────────────

  const handleAssignDriver = async (orderId: string) => {
    const driverId = selectedDrivers[orderId];
    if (!driverId) return;
    setAssigningIds((prev) => new Set(prev).add(orderId));
    try {
      const res = await fetch(`/api/admin/warehouse/${warehouseId}/ready-for-dispatch`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderIds: [orderId], driverId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || t('dispatch.assignFailed'));
      }
      publishWorkflowSync({
        source: 'warehouse-ready-assign',
        warehouseId,
        driverId,
        orderId,
        status: 'ASSIGNED',
        action: 'ASSIGN',
      });
      await loadOrders();
      onRefresh?.();
    } catch (err: any) {
      setError(err.message || t('dispatch.assignFailed'));
    } finally {
      setAssigningIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    }
  };

  // ── Pickup confirmation (hand to driver) ─────────────────────────────────────

  const handleHandToDriver = async (orderId: string) => {
    setHandingOverIds((prev) => new Set(prev).add(orderId));
    try {
      const res = await fetch(`/api/admin/warehouse/${warehouseId}/hand-to-driver`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || t('dispatch.handoverFailed'));
      }
      publishWorkflowSync({
        source: 'warehouse-ready-handoff',
        warehouseId,
        orderId,
        status: 'HANDED_TO_DRIVER',
        action: 'HANDOFF',
      });
      await loadOrders();
      onRefresh?.();
    } catch (err: any) {
      setError(err.message || t('dispatch.handoverFailed'));
    } finally {
      setHandingOverIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    }
  };

  const handleMarkOutForDelivery = async (orderId: string, driverId: string) => {
    setOutForDeliveryIds((prev) => new Set(prev).add(orderId));
    try {
      const res = await fetch('/api/driver/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: 'OUT_FOR_DELIVERY', driverId }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Failed to mark order out for delivery');
      }
      setOrders((prev) => prev.filter((order) => order.id !== orderId));
      setSelectedOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
      setTotal((prev) => Math.max(0, prev - 1));
      publishWorkflowSync({
        source: 'warehouse-ready-out-for-delivery',
        warehouseId,
        driverId,
        orderId,
        status: 'OUT_FOR_DELIVERY',
        action: 'DRIVER_STATUS',
      });
      await loadOrders();
      onRefresh?.();
    } catch (err: any) {
      setError(err.message || 'Failed to mark order out for delivery');
    } finally {
      setOutForDeliveryIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    }
  };

  // ── Batch assign ─────────────────────────────────────────────────────────────

  const handleBatchAssign = async () => {
    if (!batchDriverId || selectedOrderIds.size === 0) return;
    setBatchAssigning(true);
    try {
      const res = await fetch(`/api/admin/warehouse/${warehouseId}/ready-for-dispatch`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderIds: Array.from(selectedOrderIds),
          driverId: batchDriverId,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || t('dispatch.assignFailed'));
      }
      publishWorkflowSync({
        source: 'warehouse-ready-batch-assign',
        warehouseId,
        driverId: batchDriverId,
        orderIds: Array.from(selectedOrderIds),
        status: 'ASSIGNED',
        action: 'BATCH_ASSIGN',
      });
      setSelectedOrderIds(new Set());
      setBatchDriverId('');
      await loadOrders();
      onRefresh?.();
    } catch (err: any) {
      setError(err.message || t('dispatch.assignFailed'));
    } finally {
      setBatchAssigning(false);
    }
  };

  const toggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) next.delete(orderId);
      else next.add(orderId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedOrderIds.size === orders.length) {
      setSelectedOrderIds(new Set());
    } else {
      setSelectedOrderIds(new Set(orders.map((o) => o.id)));
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="ready-for-dispatch-panel ds-card p-6">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-1" style={{ color: 'var(--text)' }}>{t('dispatch.queueTitle')}</h2>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>{warehouseName}</p>
      </div>

      {/* Toolbar */}
      <div className="mb-4 flex flex-wrap gap-3 items-center">
        <input
          type="text"
          value={draftSearch}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder={t('warehouse.searchPlaceholder')}
          className="ds-input flex-1 min-w-[160px] text-sm"
        />
        <button
          onClick={() => { void loadOrders(); void loadDrivers(); }}
          disabled={loading}
          className="ds-btn ds-btn-primary text-sm"
        >
          {loading ? t('warehouse.loading') : t('warehouse.refresh')}
        </button>
        <span className="text-sm" style={{ color: 'var(--muted)' }}>
          {total} {t('dispatch.ordersReady')}
        </span>
      </div>

      {/* Batch assign bar */}
      {selectedOrderIds.size > 0 && (
        <div className="mb-4 p-3 rounded-2xl border flex flex-wrap gap-3 items-center" style={{ background: 'linear-gradient(180deg, rgba(255,106,61,0.10), rgba(255,255,255,0.02))', borderColor: 'rgba(255,106,61,0.18)' }}>
          <span className="font-medium text-sm" style={{ color: 'var(--accent)' }}>
            {selectedOrderIds.size} {t('dispatch.selected')}
          </span>
          <select
            value={batchDriverId}
            onChange={(e) => setBatchDriverId(e.target.value)}
            className="ds-input flex-1 min-w-[160px] text-sm"
          >
            <option value="">{t('dispatch.selectDriver')}</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} — {d.phone} {d.status === 'AVAILABLE' ? '✓' : ''}
              </option>
            ))}
          </select>
          <button
            onClick={handleBatchAssign}
            disabled={!batchDriverId || batchAssigning}
            className="ds-btn ds-btn-primary text-sm font-medium"
          >
            {batchAssigning ? t('warehouse.processing') : t('dispatch.batchAssign')}
          </button>
          <button
            onClick={() => setSelectedOrderIds(new Set())}
            className="px-3 py-2 text-sm"
            style={{ color: 'var(--muted)' }}
          >
            {t('dispatch.clearSelection')}
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="mb-4 p-4 rounded-2xl border text-sm" style={{ background: 'rgba(255,92,92,0.10)', borderColor: 'rgba(255,92,92,0.22)', color: '#FFB5B5' }}>
          {error}
          <button onClick={() => setError(null)} className="ml-4" style={{ color: 'var(--danger)' }}>✕</button>
        </div>
      )}

      {/* Orders table */}
      {orders.length === 0 ? (
        <div className="text-center py-12 rounded-2xl border" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))', borderColor: 'var(--border)' }}>
          <p style={{ color: 'var(--muted)' }}>{loading ? t('warehouse.loading') : t('dispatch.noOrdersReady')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Select-all row */}
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm" style={{ background: 'rgba(255,255,255,0.03)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
            <input
              type="checkbox"
              checked={selectedOrderIds.size === orders.length && orders.length > 0}
              onChange={toggleSelectAll}
              className="rounded"
            />
            <span>{t('dispatch.selectAll')}</span>
          </div>

          {orders.map((order) => (
            (() => {
              const normalizedStatus = (order.status || '').toUpperCase();
              const canAssignDriver = assignableStatuses.has(normalizedStatus);
              const canHandToDriver = Boolean(order.driverId && handoverStatuses.has(normalizedStatus));
              const canMarkOutForDelivery = Boolean(order.driverId && outForDeliveryStatuses.has(normalizedStatus));

              return (
            <div
              key={order.id}
              className={`border rounded-2xl p-4 transition-all ${
                selectedOrderIds.has(order.id)
                  ? 'border-[rgba(255,106,61,0.28)]'
                  : 'border-[var(--border)]'
              }`}
              style={{
                background: selectedOrderIds.has(order.id)
                  ? 'linear-gradient(180deg, rgba(255,106,61,0.10), rgba(255,255,255,0.02))'
                  : 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))',
                boxShadow: selectedOrderIds.has(order.id) ? '0 18px 36px rgba(255,106,61,0.10)' : 'var(--shadow-sm)',
              }}
            >
              <div className="flex flex-wrap gap-4 items-start">
                {/* Checkbox */}
                <input
                  type="checkbox"
                  checked={selectedOrderIds.has(order.id)}
                  onChange={() => toggleSelectOrder(order.id)}
                  className="mt-1 rounded"
                />

                {/* Order info */}
                <div className="flex-1 min-w-[180px]">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono font-bold text-sm" style={{ color: 'var(--accent)' }}>{order.trackingId}</span>
                    <span className="px-2 py-0.5 text-xs rounded-full" style={{ background: 'rgba(255,138,91,0.14)', color: 'var(--accent)', border: '1px solid rgba(255,138,91,0.18)' }}>
                      {t('warehouse.status.readyForDispatch')}
                    </span>
                    <span className="px-2 py-0.5 text-xs rounded-full" style={{ background: 'rgba(255,255,255,0.08)', color: 'var(--text)', border: '1px solid rgba(255,255,255,0.14)' }}>
                      {order.status}
                    </span>
                    {order.driver && (
                      <span className="px-2 py-0.5 text-xs rounded-full" style={{ background: 'rgba(101,212,110,0.14)', color: 'var(--success)', border: '1px solid rgba(101,212,110,0.18)' }}>
                        {t('dispatch.driverAssigned')}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>{order.customerName}</p>
                  <p className="text-xs" style={{ color: 'var(--muted)' }}>{order.customerPhone}</p>
                  <p className="text-xs truncate max-w-xs" style={{ color: 'var(--muted)' }}>{order.deliveryAddress}</p>
                  {order.driver && (
                    <p className="text-xs mt-1" style={{ color: 'var(--success)' }}>
                      🚗 {order.driver.name} · {order.driver.phone}
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2 min-w-[200px]">
                  {/* Driver selector + assign */}
                  <div className="flex gap-2">
                    <select
                      value={selectedDrivers[order.id] ?? (order.driverId ?? '')}
                      onChange={(e) =>
                        setSelectedDrivers((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      className="ds-input flex-1 text-sm"
                      disabled={driversLoading}
                    >
                      <option value="">{t('dispatch.selectDriver')}</option>
                      {drivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} {d.status === 'AVAILABLE' ? '✓' : ''}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => handleAssignDriver(order.id)}
                      disabled={
                        !canAssignDriver ||
                        !selectedDrivers[order.id] ||
                        selectedDrivers[order.id] === order.driverId ||
                        assigningIds.has(order.id)
                      }
                      className="ds-btn ds-btn-primary text-sm whitespace-nowrap"
                    >
                      {assigningIds.has(order.id) ? t('warehouse.processing') : t('dispatch.assignDriver')}
                    </button>
                  </div>

                  {/* Hand-to-driver confirmation */}
                  {canHandToDriver && (
                    <button
                      onClick={() => handleHandToDriver(order.id)}
                      disabled={handingOverIds.has(order.id)}
                      className="ds-btn ds-btn-success w-full text-sm font-medium"
                    >
                      {handingOverIds.has(order.id)
                        ? t('warehouse.processing')
                        : t('dispatch.handToDriver')}
                    </button>
                  )}

                  {canMarkOutForDelivery && order.driverId && (
                    <button
                      onClick={() => handleMarkOutForDelivery(order.id, order.driverId!)}
                      disabled={outForDeliveryIds.has(order.id)}
                      className="ds-btn w-full text-sm font-medium"
                      style={{ background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' }}
                    >
                      {outForDeliveryIds.has(order.id)
                        ? t('warehouse.processing')
                        : 'Mark Out For Delivery'}
                    </button>
                  )}
                </div>
              </div>
            </div>
              );
            })()
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="ds-btn ds-btn-secondary"
          >
            {t('dispatch.prev')}
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="ds-btn ds-btn-secondary"
          >
            {t('dispatch.next')}
          </button>
        </div>
      )}
    </div>
  );
}
