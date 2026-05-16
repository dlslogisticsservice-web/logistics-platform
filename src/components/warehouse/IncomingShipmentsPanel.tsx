'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from '@/components/I18nContext';
import { subscribeWorkflowSync } from '@/lib/runtime-sync';

interface IncomingShipment {
  id: string;
  trackingId: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  status: string;
  warehouseStatus: string;
  createdAt: string;
  warehouse: {
    id: string;
    name: string;
    location: string;
  };
}

interface WarehouseCounters {
  awaiting_receipt: number;
  received: number;
  sorting: number;
  ready_for_dispatch: number;
  returned: number;
}

interface IncomingShipmentsProps {
  warehouseId: string;
  warehouseName: string;
  branchId?: string;
  onRefresh?: () => void;
}

function getWarehouseStatusLabelKey(status: string): string {
  switch (status.toUpperCase()) {
    case 'PENDING_RECEIPT':
      return 'warehouse.status.awaitingReceipt';
    case 'RECEIVED_AT_WAREHOUSE':
      return 'warehouse.status.received';
    case 'SORTING':
      return 'warehouse.status.sorting';
    case 'READY_FOR_DISPATCH':
      return 'warehouse.status.readyForDispatch';
    case 'RETURNED_TO_WAREHOUSE':
      return 'warehouse.status.returned';
    default:
      return 'warehouse.status.awaitingReceipt';
  }
}

export default function IncomingShipmentsPanel({
  warehouseId,
  warehouseName,
  branchId = 'global',
  onRefresh,
}: IncomingShipmentsProps) {
  const { t } = useTranslation();
  const [shipments, setShipments] = useState<IncomingShipment[]>([]);
  const [counters, setCounters] = useState<WarehouseCounters | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedShipment, setSelectedShipment] = useState<string | null>(null);
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);
  const hasDataRef = useRef(false);
  const activeScopeRef = useRef('');
  const shipmentsAbortRef = useRef<AbortController | null>(null);
  const visibleWarehouseStatuses = new Set(['PENDING_RECEIPT', 'RECEIVED_AT_WAREHOUSE', 'SORTING']);
  const terminalDeliveryStatuses = new Set(['DELIVERED', 'FAILED', 'RETURNED']);

  const loadShipments = useCallback(async () => {
    const scopeKey = `${warehouseId}|${branchId}|${search}`;
    activeScopeRef.current = scopeKey;

    shipmentsAbortRef.current?.abort();
    const controller = new AbortController();
    shipmentsAbortRef.current = controller;

    const requestId = ++requestIdRef.current;
    if (!hasDataRef.current) {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams({
        warehouseId,
        branchId,
        search,
        page: '1',
        limit: '100',
      });

      const [incomingRes, countersRes] = await Promise.all([
        fetch(`/api/admin/warehouse/shipments?${params}`, {
          signal: controller.signal,
          headers: { 'x-warehouse-id': warehouseId },
        }),
        fetch(`/api/admin/warehouse/${warehouseId}/counters`, {
          signal: controller.signal,
        }),
      ]);

      if (!incomingRes.ok) {
        throw new Error('Failed to load incoming shipments');
      }

      const incomingData = await incomingRes.json();
      const countersData = countersRes.ok ? await countersRes.json() : null;

      if (!mountedRef.current || requestId !== requestIdRef.current || activeScopeRef.current !== scopeKey) {
        return;
      }

      hasDataRef.current = true;
      const filteredShipments = (incomingData.data || []).filter((shipment: IncomingShipment) => {
        return (
          visibleWarehouseStatuses.has(String(shipment.warehouseStatus || 'PENDING_RECEIPT').toUpperCase()) &&
          !terminalDeliveryStatuses.has(String(shipment.status || 'CREATED').toUpperCase())
        );
      });
      setShipments(filteredShipments);
      if (countersData?.data?.counters) {
        setCounters(countersData.data.counters);
      }
      setError(null);
    } catch (err: any) {
      if (!mountedRef.current || requestId !== requestIdRef.current || activeScopeRef.current !== scopeKey || err?.name === 'AbortError') {
        return;
      }

      if (!hasDataRef.current) {
        setError(t('warehouse.loadIncomingError'));
      }
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current && activeScopeRef.current === scopeKey) {
        setLoading(false);
      }
    }
  }, [warehouseId, branchId, search, t]);

  const handleSearchChange = (value: string) => {
    setDraftSearch(value);
    if (searchDebounceRef.current) {
      clearTimeout(searchDebounceRef.current);
    }

    searchDebounceRef.current = setTimeout(() => {
      setSearch((prev) => (prev === value ? prev : value));
    }, 400);
  };

  const handleWarehouseAction = async (shipment: IncomingShipment, action: 'RECEIVE' | 'SORT' | 'READY_FOR_DISPATCH') => {
    setProcessingIds((prev) => new Set(prev).add(shipment.id));
    try {
      const note =
        action === 'RECEIVE'
          ? t('warehouse.receivedAt').replace('{warehouseName}', warehouseName)
          : undefined;

      const res = await fetch(`/api/orders/${shipment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          warehouseAction: action,
          warehouseId,
          note,
        }),
      });

      if (!res.ok) {
        const errorResponse = await res.json();
        throw new Error(errorResponse.message || t('warehouse.receiveShipmentFailed'));
      }

      await loadShipments();
      if (action === 'READY_FOR_DISPATCH') {
        setSelectedShipment(null);
      }
      onRefresh?.();
    } catch {
      setError(t('warehouse.receiveShipmentFailed'));
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(shipment.id);
        return next;
      });
    }
  };

  const getNextWarehouseAction = (warehouseStatus: string) => {
    const normalized = String(warehouseStatus || 'PENDING_RECEIPT').toUpperCase();
    if (normalized === 'PENDING_RECEIPT') return 'RECEIVE';
    if (normalized === 'RECEIVED_AT_WAREHOUSE') return 'SORT';
    if (normalized === 'SORTING') return 'READY_FOR_DISPATCH';
    return null;
  };

  const getActionLabel = (action: 'RECEIVE' | 'SORT' | 'READY_FOR_DISPATCH') => {
    if (action === 'RECEIVE') return t('warehouse.receiveAtWarehouse');
    if (action === 'SORT') return t('warehouse.status.sorting');
    return t('warehouse.status.readyForDispatch');
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (searchDebounceRef.current) {
        clearTimeout(searchDebounceRef.current);
      }
      shipmentsAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    requestIdRef.current += 1;
    shipmentsAbortRef.current?.abort();
    hasDataRef.current = false;
    setShipments([]);
    setCounters(null);
    setSelectedShipment(null);
    setError(null);
    setDraftSearch('');
    setSearch('');
  }, [warehouseId, branchId]);

  useEffect(() => {
    void loadShipments();

    return () => {
      shipmentsAbortRef.current?.abort();
    };
  }, [warehouseId, branchId, search]);

  useEffect(() => {
    return subscribeWorkflowSync((event) => {
      if (event.warehouseId && event.warehouseId !== warehouseId) {
        return;
      }

      void loadShipments();
    });
  }, [warehouseId, loadShipments]);

  return (
    <div className="warehouse-incoming-panel ds-card p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2" style={{ color: 'var(--text)' }}>{t('warehouse.incomingShipments')}</h2>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>{warehouseName}</p>
      </div>

      {/* Counters */}
      {counters && (
        <div className="grid grid-cols-5 gap-4 mb-6">
          <div className="rounded-2xl border p-4" style={{ background: 'linear-gradient(180deg, rgba(255,106,61,0.10), rgba(255,255,255,0.02))', borderColor: 'var(--border)', boxShadow: 'var(--shadow-sm)' }}>
            <div className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.status.awaitingReceipt')}</div>
            <div className="text-3xl font-bold" style={{ color: 'var(--primary)' }}>{counters.awaiting_receipt}</div>
          </div>
          <div className="rounded-2xl border p-4" style={{ background: 'linear-gradient(180deg, rgba(101,212,110,0.10), rgba(255,255,255,0.02))', borderColor: 'var(--border)', boxShadow: 'var(--shadow-sm)' }}>
            <div className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.status.received')}</div>
            <div className="text-3xl font-bold" style={{ color: 'var(--success)' }}>{counters.received}</div>
          </div>
          <div className="rounded-2xl border p-4" style={{ background: 'linear-gradient(180deg, rgba(255,179,71,0.10), rgba(255,255,255,0.02))', borderColor: 'var(--border)', boxShadow: 'var(--shadow-sm)' }}>
            <div className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.status.sorting')}</div>
            <div className="text-3xl font-bold" style={{ color: 'var(--warning)' }}>{counters.sorting}</div>
          </div>
          <div className="rounded-2xl border p-4" style={{ background: 'linear-gradient(180deg, rgba(59,130,246,0.10), rgba(255,255,255,0.02))', borderColor: 'var(--border)', boxShadow: 'var(--shadow-sm)' }}>
            <div className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.status.readyForDispatch')}</div>
            <div className="text-3xl font-bold" style={{ color: 'var(--accent)' }}>{counters.ready_for_dispatch}</div>
          </div>
          <div className="rounded-2xl border p-4" style={{ background: 'linear-gradient(180deg, rgba(139,92,246,0.10), rgba(255,255,255,0.02))', borderColor: 'var(--border)', boxShadow: 'var(--shadow-sm)' }}>
            <div className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.status.returned')}</div>
            <div className="text-3xl font-bold" style={{ color: 'var(--danger)' }}>{counters.returned}</div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="mb-6 flex gap-4">
        <input
          type="text"
          placeholder={t('warehouse.searchPlaceholder')}
          value={draftSearch}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="ds-input flex-1"
        />
        <button
          onClick={() => {
            void loadShipments();
          }}
          disabled={loading}
          className="ds-btn ds-btn-primary"
        >
          {loading ? t('warehouse.loading') : t('warehouse.refresh')}
        </button>
      </div>

      {/* Error */}
      {error && <div className="mb-6 rounded-2xl border p-4 text-sm" style={{ background: 'rgba(255,92,92,0.10)', borderColor: 'rgba(255,92,92,0.22)', color: '#FFB5B5' }}>{error}</div>}

      {/* Shipments List */}
      <div className="space-y-4">
        {shipments.length === 0 ? (
          <div className="text-center py-12 rounded-2xl border" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))', borderColor: 'var(--border)' }}>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.noIncomingShipments')}</p>
          </div>
        ) : (
          shipments.map((shipment) => (
            <div
              key={shipment.id}
              className={`border rounded-2xl p-4 cursor-pointer transition-all ${
                selectedShipment === shipment.id
                  ? 'border-[rgba(255,106,61,0.28)]'
                  : 'border-[var(--border)]'
              }`}
              style={{
                background: selectedShipment === shipment.id
                  ? 'linear-gradient(180deg, rgba(255,106,61,0.10), rgba(255,255,255,0.02))'
                  : 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))',
                boxShadow: selectedShipment === shipment.id ? '0 18px 36px rgba(255,106,61,0.10)' : 'var(--shadow-sm)',
              }}
              onClick={() => setSelectedShipment(selectedShipment === shipment.id ? null : shipment.id)}
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <div className="font-bold text-lg" style={{ color: 'var(--text)' }}>{shipment.trackingId}</div>
                  <div className="text-sm" style={{ color: 'var(--text)' }}>{shipment.customerName}</div>
                  <div className="text-sm" style={{ color: 'var(--muted)' }}>{shipment.customerPhone}</div>
                </div>
                <div className="text-right">
                  <span className="inline-block px-3 py-1 rounded-full text-sm" style={{ background: 'rgba(255,106,61,0.14)', color: 'var(--accent)', border: '1px solid rgba(255,106,61,0.18)' }}>
                    {t(getWarehouseStatusLabelKey(shipment.warehouseStatus || 'PENDING_RECEIPT'))}
                  </span>
                </div>
              </div>

              <div className="text-sm mb-3" style={{ color: 'var(--muted)' }}>{shipment.deliveryAddress}</div>

              {/* Expanded details and lifecycle action */}
              {selectedShipment === shipment.id && (
                <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <div className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.orderId')}</div>
                      <div className="font-mono text-sm" style={{ color: 'var(--text)' }}>{shipment.id}</div>
                    </div>
                    <div>
                      <div className="text-sm" style={{ color: 'var(--muted)' }}>{t('warehouse.receivedOn')}</div>
                      <div className="text-sm" style={{ color: 'var(--text)' }}>{new Date(shipment.createdAt).toLocaleDateString()}</div>
                    </div>
                  </div>

                  {(() => {
                    const nextAction = getNextWarehouseAction(shipment.warehouseStatus);
                    if (!nextAction) {
                      return null;
                    }

                    return (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleWarehouseAction(shipment, nextAction);
                        }}
                        disabled={processingIds.has(shipment.id)}
                        className="ds-btn ds-btn-success w-full"
                      >
                        {processingIds.has(shipment.id) ? t('warehouse.processing') : getActionLabel(nextAction)}
                      </button>
                    );
                  })()}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
