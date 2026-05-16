'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Package, TrendingUp, Clock, CheckCircle, XCircle, DollarSign, RefreshCw, ArrowRight } from 'lucide-react';

type MerchantSession = { merchantId: string; companyName: string; merchantName: string };
type Stats = { total: number; active: number; delivered: number; failed: number; totalCOD: number; pendingCOD: number };

const STATUS_LABELS: Record<string, string> = {
  CREATED: 'جديد', CONFIRMED: 'مؤكد', ASSIGNED: 'معيّن',
  PICKED_UP: 'تم الاستلام', IN_TRANSIT: 'في الطريق',
  OUT_FOR_DELIVERY: 'للتوصيل', DELIVERED: 'تم التوصيل',
  FAILED: 'فشل', RETURN_REQUESTED: 'طلب إرجاع',
};
const STATUS_COLOR: Record<string, string> = {
  CREATED: '#64748b', CONFIRMED: '#3b82f6', ASSIGNED: '#8b5cf6',
  PICKED_UP: '#06b6d4', IN_TRANSIT: '#6366f1', OUT_FOR_DELIVERY: '#8b5cf6',
  DELIVERED: '#22c55e', FAILED: '#ef4444', RETURN_REQUESTED: '#dc2626',
};

export default function MerchantDashboard() {
  const [session, setSession] = useState<MerchantSession | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats>({ total: 0, active: 0, delivered: 0, failed: 0, totalCOD: 0, pendingCOD: 0 });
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
      if (s) setSession(JSON.parse(s));
    } catch {}
  }, []);

  useEffect(() => {
    if (!session) return;
    void fetchOrders(session.merchantId);
  }, [session]);

  const fetchOrders = useCallback(async (merchantIdOverride?: string) => {
    const activeMerchantId = merchantIdOverride || session?.merchantId;
    if (!activeMerchantId) {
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
      const res = await fetch('/api/merchant/orders?merchantId=' + activeMerchantId + '&limit=5', { signal: controller.signal });
      const data = await res.json();
      if (!mountedRef.current || requestId !== fetchRequestIdRef.current) {
        return;
      }
      const all = data.orders || [];
      setOrders(all);
      setStats({
        total:      data.total || all.length,
        active:     all.filter((o: any) => !['DELIVERED','FAILED','RETURNED_TO_MERCHANT'].includes(o.status)).length,
        delivered:  all.filter((o: any) => o.status === 'DELIVERED').length,
        failed:     all.filter((o: any) => o.status === 'FAILED').length,
        totalCOD:   all.reduce((s: number, o: any) => s + (o.codAmount || 0), 0),
        pendingCOD: all.filter((o: any) => o.status !== 'DELIVERED').reduce((s: number, o: any) => s + (o.codAmount || 0), 0),
      });
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
    } finally {
      if (mountedRef.current && requestId === fetchRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, [session?.merchantId]);

  const STAT_CARDS = [
    { label: 'إجمالي الأوردرات', value: stats.total,     icon: Package,      color: '#3b82f6' },
    { label: 'نشطة',            value: stats.active,     icon: Clock,        color: '#6366f1' },
    { label: 'تم التوصيل',      value: stats.delivered,  icon: CheckCircle,  color: '#22c55e' },
    { label: 'فشل التوصيل',     value: stats.failed,     icon: XCircle,      color: '#ef4444' },
  ];

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      {/* Welcome */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 900, margin: 0, color: 'var(--text)' }}>
          مرحباً، {session?.merchantName || session?.companyName} 👋
        </h1>
        <p style={{ color: 'var(--muted)', marginTop: 4, fontSize: 14 }}>
          {session?.companyName} · Merchant Dashboard
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 24 }}>
        {STAT_CARDS.map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '16px 18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>{s.label}</p>
                <div style={{ width: 32, height: 32, background: s.color + '20', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={16} color={s.color} />
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color: s.color }}>{s.value}</p>
            </div>
          );
        })}
      </div>

      {/* COD Summary */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'إجمالي COD المتوقع', value: stats.totalCOD,   color: '#22c55e' },
          { label: 'COD قيد التحصيل',    value: stats.pendingCOD, color: '#6366f1' },
        ].map(c => (
          <div key={c.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <DollarSign size={24} color={c.color} />
            <div>
              <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>{c.label}</p>
              <p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: c.color }}>{c.value.toLocaleString()} EGP</p>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 24 }}>
        {[
          { label: 'إنشاء أوردر',   href: '/merchant/orders/new',  icon: TrendingUp, color: '#2563eb' },
          { label: 'رفع Excel',     href: '/merchant/import',       icon: Package,    color: '#7c3aed' },
          { label: 'كل الأوردرات', href: '/merchant/orders',       icon: Package,    color: '#0891b2' },
          { label: 'التسويات',      href: '/merchant/settlements',  icon: DollarSign, color: '#16a34a' },
        ].map(a => {
          const Icon = a.icon;
          return (
            <a key={a.href} href={a.href}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, background: a.color + '15', border: `1px solid ${a.color}30`, borderRadius: 14, padding: '16px 12px', textDecoration: 'none', transition: 'all .15s' }}>
              <Icon size={22} color={a.color} />
              <span style={{ color: a.color, fontWeight: 700, fontSize: 13 }}>{a.label}</span>
            </a>
          );
        })}
      </div>

      {/* Recent Orders */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>آخر الأوردرات</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => { void fetchOrders(); }} style={{ background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: 'var(--muted)' }}>
              <RefreshCw size={14} />
            </button>
            <a href="/merchant/orders" style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--primary)', color: '#fff', textDecoration: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700 }}>
              عرض الكل <ArrowRight size={12} />
            </a>
          </div>
        </div>
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>جاري التحميل...</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
            <Package size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
            <p>لا توجد أوردرات بعد</p>
            <a href="/merchant/orders/new" style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 13 }}>أنشئ أول أوردر →</a>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--background)' }}>
                  {['Tracking ID', 'العميل', 'العنوان', 'COD', 'الحالة', ''].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: 'var(--muted)', borderBottom: '1px solid var(--border)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((o: any) => (
                  <tr key={o.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 14px', fontFamily: 'monospace', color: 'var(--primary)', fontWeight: 700, whiteSpace: 'nowrap' }}>{o.trackingId}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--text)', fontWeight: 600 }}>{o.customerName}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--muted)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.deliveryAddress}</td>
                    <td style={{ padding: '10px 14px', color: '#3b82f6', fontWeight: 800, whiteSpace: 'nowrap' }}>{o.codAmount > 0 ? `${o.codAmount.toLocaleString()} EGP` : '—'}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <span style={{ background: (STATUS_COLOR[o.status] || '#64748b') + '25', color: STATUS_COLOR[o.status] || '#64748b', borderRadius: 8, padding: '3px 10px', fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {STATUS_LABELS[o.status] || o.status}
                      </span>
                    </td>
                    <td style={{ padding: '10px 14px' }}>
                      <a href={`/merchant/orders/${o.id}`} style={{ color: 'var(--primary)', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>تفاصيل →</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
