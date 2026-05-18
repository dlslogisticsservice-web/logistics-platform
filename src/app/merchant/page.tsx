'use client';

import Link from 'next/link';
import { useState, useEffect, useRef, useCallback } from 'react';
import { Package, TrendingUp, Clock, CheckCircle, XCircle, DollarSign, RefreshCw, ArrowRight } from 'lucide-react';

type MerchantSession = { merchantId: string; companyName: string; merchantName: string };
type Order = {
  id: string;
  trackingId: string;
  customerName: string;
  deliveryAddress: string;
  codAmount: number;
  status: string;
  createdAt: string;
};
type Stats = { total: number; active: number; inTransit: number; delivered: number; failed: number; totalCOD: number; pendingCOD: number };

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
  const [session, setSession] = useState<MerchantSession | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem('dls_merchant_session');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<Stats>({ total: 0, active: 0, inTransit: 0, delivered: 0, failed: 0, totalCOD: 0, pendingCOD: 0 });
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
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
      const res = await fetch('/api/merchant/orders?merchantId=' + activeMerchantId + '&limit=8', { signal: controller.signal });
      const data = await res.json();
      if (!mountedRef.current || requestId !== fetchRequestIdRef.current) {
        return;
      }
      const all: Order[] = data.orders || [];
      setOrders(all);
      setStats({
        total:      data.total || all.length,
        active:     all.filter((o) => !['DELIVERED','FAILED','RETURNED_TO_MERCHANT'].includes(o.status)).length,
        inTransit:  all.filter((o) => ['IN_TRANSIT','OUT_FOR_DELIVERY'].includes(o.status)).length,
        delivered:  all.filter((o) => o.status === 'DELIVERED').length,
        failed:     all.filter((o) => o.status === 'FAILED').length,
        totalCOD:   all.reduce((s, o) => s + (o.codAmount || 0), 0),
        pendingCOD: all.filter((o) => o.status !== 'DELIVERED').reduce((s, o) => s + (o.codAmount || 0), 0),
      });
      setLastUpdated(new Date());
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

  useEffect(() => {
    if (!session) return;
    void fetchOrders(session.merchantId);
  }, [session, fetchOrders]);

  const STAT_CARDS = [
    { label: 'إجمالي الأوردرات', value: stats.total,     icon: Package,      color: '#3b82f6' },
    { label: 'في الطريق',        value: stats.inTransit,  icon: TrendingUp,   color: '#6366f1' },
    { label: 'تم التوصيل',      value: stats.delivered,  icon: CheckCircle,  color: '#22c55e' },
    { label: 'فشل التوصيل',     value: stats.failed,     icon: XCircle,      color: '#ef4444' },
    { label: 'COD قيد التحصيل', value: stats.pendingCOD, icon: DollarSign,  color: '#f59e0b' },
  ];

  const formatNumber = (value: number) => new Intl.NumberFormat('ar-EG').format(value);
  const hasPendingCOD = stats.pendingCOD > 0;

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      {/* Welcome */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 18 }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: 22, fontWeight: 900, margin: 0, color: 'var(--text)' }}>
            مرحباً، {session?.merchantName || session?.companyName} 👋
          </h1>
          <p style={{ color: 'var(--muted)', marginTop: 4, fontSize: 14 }}>
            {session?.companyName} · لوحة تحكم التاجر
          </p>
        </div>
        {lastUpdated && (
          <div style={{ color: 'var(--muted)', fontSize: 13, textAlign: 'right' }}>
            آخر تحديث
            <div style={{ marginTop: 4, fontWeight: 700, color: 'var(--text)' }}>
              {lastUpdated.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12, marginBottom: 24 }}>
        <div style={{ background: hasPendingCOD ? '#fffbeb' : 'var(--card)', border: `1px solid ${hasPendingCOD ? '#fbbf24' : 'var(--border)'}`, borderRadius: 18, padding: '18px 20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ margin: 0, color: hasPendingCOD ? '#92400e' : 'var(--muted)', fontSize: 13, fontWeight: 700 }}>
                {hasPendingCOD ? 'تنبيه COD' : 'الوضع الحالي رائع'}
              </p>
              <h2 style={{ margin: '10px 0 0', fontSize: 18, fontWeight: 900, color: hasPendingCOD ? '#92400e' : 'var(--text)' }}>
                {hasPendingCOD
                  ? `يوجد ${formatNumber(stats.pendingCOD)} EGP من COD قيد التحصيل`
                  : `رصيد COD الإجمالي ${formatNumber(stats.totalCOD)} EGP`}
              </h2>
              <p style={{ margin: '12px 0 0', color: hasPendingCOD ? '#92400e' : 'var(--muted)', fontSize: 13, lineHeight: 1.6 }}>
                {hasPendingCOD
                  ? `تابع الطلبات في الطريق وتأكد من تحصيل COD عند التسليم.`
                  : 'جميع المدفوعات مكتملة حتى الآن. راقب حالة الطلبات لتبقى على اطلاع.'}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 54, height: 54, borderRadius: 20, background: hasPendingCOD ? '#fef3c7' : 'var(--background)' }}>
              <DollarSign size={24} color={hasPendingCOD ? '#b45309' : '#2563eb'} />
            </div>
          </div>
        </div>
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
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'إجمالي COD المتوقع', value: stats.totalCOD,   color: '#22c55e', icon: DollarSign },
          { label: 'COD قيد التحصيل',    value: stats.pendingCOD, color: '#6366f1', icon: DollarSign },
          { label: 'طلبات في الطريق',     value: stats.inTransit,  color: '#2563eb', icon: TrendingUp },
        ].map(c => {
          const Icon = c.icon;
          return (
            <div key={c.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <Icon size={24} color={c.color} />
              <div>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>{c.label}</p>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: c.color }}>{formatNumber(c.value)}{c.label.includes('COD') ? ' EGP' : ''}</p>
              </div>
            </div>
          );
        })}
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
            <Link key={a.href} href={a.href}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, background: a.color + '15', border: `1px solid ${a.color}30`, borderRadius: 14, padding: '16px 12px', textDecoration: 'none', transition: 'all .15s' }}>
              <Icon size={22} color={a.color} />
              <span style={{ color: a.color, fontWeight: 700, fontSize: 13 }}>{a.label}</span>
            </Link>
          );
        })}
      </div>

      {/* Recent Orders */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>آخر 8 أوردرات</h2>
            <p style={{ margin: '6px 0 0', color: 'var(--muted)', fontSize: 12 }}>عرض أحدث الأوردرات للمتابعة السريعة</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => { void fetchOrders(); }} style={{ background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', color: 'var(--muted)' }}>
              <RefreshCw size={14} />
            </button>
            <Link href="/merchant/orders" style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--primary)', color: '#fff', textDecoration: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700 }}>
              عرض الكل <ArrowRight size={12} />
            </Link>
          </div>
        </div>
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>جاري التحميل...</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>
            <Package size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
            <p>لا توجد أوردرات بعد</p>
            <Link href="/merchant/orders/new" style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 13 }}>أنشئ أول أوردر →</Link>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--background)' }}>
                  {['رقم التتبع', 'العميل', 'العنوان', 'COD', 'الحالة', ''].map(h => (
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
                      <Link href={`/merchant/orders/${o.id}`} style={{ color: 'var(--primary)', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>تفاصيل →</Link>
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
