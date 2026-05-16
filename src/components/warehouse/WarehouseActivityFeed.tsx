'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useTranslation } from '@/components/I18nContext';
import { subscribeWorkflowSync } from '@/lib/runtime-sync';

interface ActivityItem {
  id: string;
  timestamp: string;
  orderId: string;
  trackingId: string;
  customerName: string;
  status: string;
  note: string;
  actorId?: string;
  actorType?: string;
}

interface ActivityFeedProps {
  warehouseId: string;
  warehouseName: string;
  limit?: number;
  refreshInterval?: number;
}

export default function WarehouseActivityFeed({
  warehouseId,
  warehouseName,
  limit = 20,
  refreshInterval = 30000, // 30 seconds
}: ActivityFeedProps) {
  const { t } = useTranslation();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const inFlightRequestIdRef = useRef(0);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);
  const hasFeedDataRef = useRef(false);
  const activeScopeRef = useRef('');
  const activeControllerRef = useRef<AbortController | null>(null);

  const loadActivity = useCallback(async () => {
    if (!mountedRef.current || !warehouseId) {
      return;
    }

    if (inFlightRef.current) {
      return;
    }

    const scopeKey = `${warehouseId}|${limit}`;
    activeScopeRef.current = scopeKey;
    inFlightRef.current = true;
    const requestId = ++requestIdRef.current;
    inFlightRequestIdRef.current = requestId;
    const controller = new AbortController();

    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }
    activeControllerRef.current = controller;

    if (!hasFeedDataRef.current) {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams({ limit: limit.toString() });
      const res = await fetch(`/api/admin/warehouse/${encodeURIComponent(warehouseId)}/activity-feed?${params}`, {
        signal: controller.signal,
        cache: 'no-store',
        headers: {
          accept: 'application/json',
        },
      });

      if (!res.ok) throw new Error('Activity feed load failed');

      if (!mountedRef.current || requestId !== requestIdRef.current || activeScopeRef.current !== scopeKey) {
        return;
      }

      const data = await res.json();
      hasFeedDataRef.current = true;
      setActivities(data.data || []);
      setError(null);
    } catch (err: any) {
      if (!mountedRef.current || requestId !== requestIdRef.current || activeScopeRef.current !== scopeKey || err?.name === 'AbortError') {
        return;
      }

      if (!hasFeedDataRef.current) {
        setError('Failed to load activity feed');
      }

      console.error('Activity feed error:', err);
    } finally {
      if (mountedRef.current && requestId === requestIdRef.current && activeScopeRef.current === scopeKey) {
        setLoading(false);
      }

      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }

      if (inFlightRequestIdRef.current === requestId) {
        inFlightRef.current = false;
      }
    }
  }, [warehouseId, limit]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
      inFlightRef.current = false;
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    requestIdRef.current += 1;
    hasFeedDataRef.current = false;
    inFlightRef.current = false;
    activeControllerRef.current?.abort();
    activeControllerRef.current = null;
    setActivities([]);
    setError(null);

    if (!warehouseId) {
      return;
    }

    void loadActivity();
    const interval = window.setInterval(() => {
      void loadActivity();
    }, refreshInterval);

    return () => {
      inFlightRef.current = false;
      requestIdRef.current += 1;
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      window.clearInterval(interval);
    };
  }, [warehouseId, limit, refreshInterval]);

  useEffect(() => {
    return subscribeWorkflowSync((event) => {
      if (event.warehouseId && event.warehouseId !== warehouseId) {
        return;
      }

      void loadActivity();
    });
  }, [warehouseId, loadActivity]);

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case 'RECEIVED_AT_WAREHOUSE':
        return 'bg-[rgba(59,130,246,0.14)] text-[var(--primary)] border border-[rgba(59,130,246,0.18)]';
      case 'SORTING':
        return 'bg-[rgba(124,92,255,0.14)] text-[var(--accent)] border border-[rgba(124,92,255,0.18)]';
      case 'READY_FOR_DISPATCH':
        return 'bg-[rgba(37,99,235,0.14)] text-[var(--primary)] border border-[rgba(37,99,235,0.18)]';
      case 'RETURNED_TO_WAREHOUSE':
        return 'bg-[rgba(99,102,241,0.14)] text-[var(--accent)] border border-[rgba(99,102,241,0.18)]';
      default:
        return 'bg-[rgba(255,255,255,0.04)] text-[var(--muted)] border border-[var(--border)]';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status.toUpperCase()) {
      case 'PENDING_RECEIPT':
        return t('warehouse.status.awaitingReceipt');
      case 'RECEIVED_AT_WAREHOUSE':
        return t('warehouse.status.received');
      case 'SORTING':
        return t('warehouse.status.sorting');
      case 'READY_FOR_DISPATCH':
        return t('warehouse.status.readyForDispatch');
      case 'RETURNED_TO_WAREHOUSE':
        return t('warehouse.status.returned');
      default:
        return status;
    }
  };

  return (
    <div className="warehouse-activity-feed ds-card p-6">
      <div className="mb-6">
        <h3 className="text-xl font-bold mb-1" style={{ color: 'var(--text)' }}>{t('warehouse.recentActivity')}</h3>
        <p className="text-sm" style={{ color: 'var(--muted)' }}>{warehouseName}</p>
      </div>

      {error && <div className="mb-6 rounded-2xl border p-4 text-sm" style={{ background: 'rgba(255,92,92,0.10)', borderColor: 'rgba(255,92,92,0.22)', color: '#FFB5B5' }}>{error}</div>}

      {loading && activities.length === 0 && (
        <div className="text-center py-8">
          <div style={{ color: 'var(--muted)' }}>{t('warehouse.loadingActivity')}</div>
        </div>
      )}

      {activities.length === 0 && !loading && (
        <div className="text-center py-8">
          <div style={{ color: 'var(--muted)' }}>{t('warehouse.noRecentActivity')}</div>
        </div>
      )}

      {activities.length > 0 && (
        <div className="space-y-4">
          {activities.map((activity, index) => (
            <div key={activity.id} className="flex gap-4">
              {/* Timeline line */}
              {index < activities.length - 1 && (
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full" style={{ background: 'linear-gradient(135deg, var(--primary), var(--accent))', boxShadow: '0 0 18px rgba(59,130,246,0.35)' }}></div>
                  <div className="w-0.5 h-16" style={{ background: 'rgba(255,255,255,0.10)' }}></div>
                </div>
              )}
              {index === activities.length - 1 && (
                <div className="flex flex-col items-center">
                  <div className="w-3 h-3 rounded-full" style={{ background: 'linear-gradient(135deg, var(--primary), var(--accent))', boxShadow: '0 0 18px rgba(59,130,246,0.35)' }}></div>
                </div>
              )}

              {/* Activity content */}
              <div className="flex-1 pb-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-semibold" style={{ color: 'var(--text)' }}>{activity.trackingId}</div>
                    <div className="text-sm" style={{ color: 'var(--muted)' }}>{activity.customerName}</div>
                    {activity.note && <div className="text-sm mt-1" style={{ color: 'var(--text)' }}>{activity.note}</div>}
                  </div>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(activity.status)}`}>
                    {getStatusLabel(activity.status)}
                  </span>
                </div>
                <div className="flex gap-4 mt-2 text-xs" style={{ color: 'var(--muted)' }}>
                  <span>{new Date(activity.timestamp).toLocaleTimeString()}</span>
                  {activity.actorType && <span>{t('warehouse.actorBy').replace('{actor}', activity.actorType)}</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
