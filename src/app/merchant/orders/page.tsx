'use client';
import Link from 'next/link';import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, Filter, RefreshCw, Plus, Eye } from 'lucide-react';

type Order = {
  id: string; trackingId: string; customerName: string;
  customerPhone: string; deliveryAddress: string;
  codAmount: number; status: string; createdAt: string;
  driver?: { name: string; phone: string } | null;
};

const STATUS_OPTIONS = [
  'ALL', 'CREATED', 'CONFIRMED', 'ASSIGNED', 'PICKED_UP',
  'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED',
];

const STATUS_LABELS: Record<string, string> = {
  ALL: 'الكل', CREATED: 'جديد', CONFIRMED: 'مؤكد', ASSIGNED: 'معيّن',
  PICKED_UP: 'تم الاستلام', IN_TRANSIT: 'في الطريق',
  OUT_FOR_DELIVERY: 'للتوصيل', DELIVERED: 'تم التوصيل', FAILED: 'فشل',
};

const STATUS_COLOR: Record<string, string> = {
  CREATED: '#64748b', CONFIRMED: '#3b82f6', ASSIGNED: '#8b5cf6',
  PICKED_UP: '#06b6d4', IN_TRANSIT: '#6366f1', OUT_FOR_DELIVERY: '#8b5cf6',
  DELIVERED: '#22c55e', FAILED: '#ef4444',
};

export default function MerchantOrdersPage() {
  const [orders, setOrders]   = useState<Order[]>([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [status, setStatus]   = useState('ALL');
  const [merchantId, setMerchantId] = useState('');
  const mountedRef = useRef(false);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const fetchRequestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      fetchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    try {
      const s = localStorage.getItem('dls_merchant_session');
      if (s) setMerchantId(JSON.parse(s).merchantId);
    } catch {}
  }, []);

  useEffect(() => {
    if (!merchantId) return;
    void fetchOrders();
  }, [merchantId, status, page]);

  const fetchOrders = useCallback(async () => {
    if (!merchantId) {
      return;
    }

    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    const requestId = ++fetchRequestIdRef.current;

    if (mountedRef.current) {
      setLoading(true);
    }

    try {
      const params = new URLSearchParams({ merchantId, status, page: String(page), limit: '15' });
      if (search) params.set('search', search);
      const res = await fetch('/api/merchant/orders?' + params, { signal: controller.signal });
      const data = await res.json();
      if (!mountedRef.current || requestId !== fetchRequestIdRef.current) {
        return;
      }
      setOrders(data.orders || []);
      setTotal(data.total || 0);
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
    } finally {
      if (mountedRef.current && requestId === fetchRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, [merchantId, status, page, search]);

  const totalPages = Math.ceil(total / 15);

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: 'var(--text)' }}>أوردراتي</h1>
          <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 13 }}>{total} أوردر إجمالاً · صفحة {page} من {totalPages || 1}</p>
        </div>
        <Link href="/merchant/orders/new"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--primary)', color: '#fff', textDecoration: 'none', borderRadius: 14, padding: '12px 18px', fontWeight: 700, fontSize: 13 }}>
          <Plus size={16} /> أوردر جديد
        </Link>
      </div>
      <div style={{ borderRadius: 18, border: '1px solid var(--border)', background: 'var(--card)', padding: 16, marginBottom: 16 }}>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>يمكنك البحث عن الأوردرات، تصفية الحالة، أو تحديث القائمة للعرض السريع.</p>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && void fetchOrders()}
            placeholder="بحث بالاسم أو الهاتف أو رقم التتبع..."
            style={{ width: '100%', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 36px 10px 12px', color: 'var(--text)', fontSize: 13, boxSizing: 'border-box' as const }} />
        </div>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}
          style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 14px', color: 'var(--text)', fontSize: 13 }}>
          {STATUS_OPTIONS.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <button onClick={() => { void fetchOrders(); }}
          style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '10px 14px', cursor: 'pointer', color: 'var(--muted)' }}>
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Status filter tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, overflowX: 'auto', paddingBottom: 4 }}>
        {STATUS_OPTIONS.map(s => (
          <button key={s} onClick={() => { setStatus(s); setPage(1); }}
            style={{ borderRadius: 20, padding: '5px 14px', border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', fontWeight: 600, fontSize: 12, background: status === s ? (STATUS_COLOR[s] || 'var(--primary)') : 'var(--card)', color: status === s ? '#fff' : 'var(--muted)', transition: 'all .15s' }}>
            {STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>جاري التحميل...</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>
            <p style={{ fontSize: 16 }}>لا توجد أوردرات</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                  {['رقم التتبع', 'العميل', 'الهاتف', 'العنوان', 'COD', 'السائق', 'الحالة', 'التاريخ', ''].map(h => (
                    <th key={h} style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 700, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '11px 14px', fontFamily: 'monospace', color: 'var(--primary)', fontWeight: 700, whiteSpace: 'nowrap' }}>{o.trackingId}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--text)', fontWeight: 600 }}>{o.customerName}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', direction: 'ltr' as const }}>{o.customerPhone}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.deliveryAddress}</td>
                    <td style={{ padding: '11px 14px', color: '#3b82f6', fontWeight: 800, whiteSpace: 'nowrap' }}>{o.codAmount > 0 ? `${o.codAmount.toLocaleString()} EGP` : '—'}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', fontSize: 12 }}>{o.driver?.name || '—'}</td>
                    <td style={{ padding: '11px 14px' }}>
                      <span style={{ background: (STATUS_COLOR[o.status] || '#64748b') + '25', color: STATUS_COLOR[o.status] || '#64748b', borderRadius: 8, padding: '3px 10px', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {STATUS_LABELS[o.status] || o.status}
                      </span>
                    </td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', fontSize: 12, whiteSpace: 'nowrap' }}>
                      {new Date(o.createdAt).toLocaleDateString('ar-EG')}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <Link href={`/merchant/orders/${o.id}`}
                        style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--primary)', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>
                        <Eye size={13} /> تفاصيل
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--muted)', fontSize: 13 }}>صفحة {page} من {totalPages}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                style={{ background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', color: 'var(--text)', fontSize: 13, opacity: page === 1 ? 0.4 : 1 }}>
                ← السابق
              </button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                style={{ background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', color: 'var(--text)', fontSize: 13, opacity: page === totalPages ? 0.4 : 1 }}>
                التالي →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
