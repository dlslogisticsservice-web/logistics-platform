'use client';

import { useState, useEffect } from 'react';
import { ArrowRight, Phone, MapPin, Package, Clock, CheckCircle, Truck } from 'lucide-react';
import { useParams } from 'next/navigation';

const STATUS_LABELS: Record<string, string> = {
  CREATED: 'جديد', CONFIRMED: 'مؤكد', ASSIGNED: 'معيّن',
  PICKED_UP: 'تم الاستلام', IN_TRANSIT: 'في الطريق',
  OUT_FOR_DELIVERY: 'خرج للتوصيل', DELIVERED: 'تم التوصيل', FAILED: 'فشل',
};

const STATUS_COLOR: Record<string, string> = {
  CREATED: '#64748b', CONFIRMED: '#3b82f6', ASSIGNED: '#8b5cf6',
  PICKED_UP: '#06b6d4', IN_TRANSIT: '#6366f1',
  OUT_FOR_DELIVERY: '#8b5cf6', DELIVERED: '#22c55e', FAILED: '#ef4444',
};

// Lifecycle steps for the progress bar
const LIFECYCLE = ['CREATED','CONFIRMED','ASSIGNED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY','DELIVERED'];

export default function OrderDetailPage() {
  const params   = useParams();
  const id       = params.id as string;
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState('');

  useEffect(() => {
    fetch('/api/merchant/orders/' + id)
      .then(r => r.json())
      .then(d => { if (d.order) setOrder(d.order); else setError('الأوردر غير موجود'); })
      .catch(() => setError('حدث خطأ في التحميل'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>جاري التحميل...</div>
  );
  if (error) return (
    <div style={{ padding: 40, textAlign: 'center', color: '#f87171' }}>{error}</div>
  );
  if (!order) return null;

  const currentStep = LIFECYCLE.indexOf(order.status);
  const color = STATUS_COLOR[order.status] || '#64748b';

  return (
    <div style={{ padding: 24, maxWidth: 800, margin: '0 auto' }}>
      {/* Back */}
      <a href="/merchant/orders"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--muted)', textDecoration: 'none', fontSize: 13, marginBottom: 20 }}>
        <ArrowRight size={14} style={{ transform: 'rotate(180deg)' }} /> رجوع للأوردرات
      </a>

      {/* Header */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>Tracking ID</p>
            <p style={{ margin: '2px 0 0', fontFamily: 'monospace', fontWeight: 900, fontSize: 20, color: 'var(--primary)' }}>{order.trackingId}</p>
          </div>
          <span style={{ background: color + '25', color, borderRadius: 12, padding: '6px 16px', fontWeight: 800, fontSize: 14 }}>
            {STATUS_LABELS[order.status] || order.status}
          </span>
        </div>

        {/* Progress bar */}
        <div style={{ marginTop: 20 }}>
          <div style={{ display: 'flex', gap: 0, marginBottom: 8 }}>
            {LIFECYCLE.map((step, i) => {
              const done    = i <= currentStep;
              const current = i === currentStep;
              return (
                <div key={step} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ height: 4, width: '100%', background: done ? color : 'var(--border)', transition: 'all .3s' }} />
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: done ? color : 'var(--border)', marginTop: -7, border: current ? `3px solid ${color}` : 'none', transition: 'all .3s' }} />
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
            <span style={{ fontSize: 10, color: 'var(--muted)' }}>جديد</span>
            <span style={{ fontSize: 10, color: 'var(--muted)' }}>تم التوصيل</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {/* Customer Info */}
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
          <p style={{ margin: '0 0 12px', fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>👤 بيانات العميل</p>
          <p style={{ margin: '0 0 8px', color: 'var(--text)', fontWeight: 700 }}>{order.customerName}</p>
          <a href={`tel:${order.customerPhone}`}
            style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#4ade80', textDecoration: 'none', fontSize: 13, marginBottom: 8 }}>
            <Phone size={13} /> {order.customerPhone}
          </a>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6, color: 'var(--muted)', fontSize: 13 }}>
            <MapPin size={13} style={{ marginTop: 2, shrink: 0 }} />
            <span>{order.deliveryAddress}</span>
          </div>
        </div>

        {/* Order Info */}
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
          <p style={{ margin: '0 0 12px', fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>📦 تفاصيل الأوردر</p>
          {[
            { label: 'المنتج',   value: order.productName || '—' },
            { label: 'الكمية',   value: order.quantity || 1 },
            { label: 'COD',      value: order.codAmount > 0 ? `${order.codAmount.toLocaleString()} EGP` : 'مجاني', highlight: true },
            { label: 'تاريخ الإنشاء', value: new Date(order.createdAt).toLocaleDateString('ar-EG') },
          ].map(item => (
            <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
              <span style={{ color: 'var(--muted)' }}>{item.label}</span>
              <span style={{ color: (item as any).highlight ? '#3b82f6' : 'var(--text)', fontWeight: 700 }}>{item.value}</span>
            </div>
          ))}
        </div>

        {/* Driver */}
        {order.driver && (
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
            <p style={{ margin: '0 0 12px', fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>🚗 السائق</p>
            <p style={{ margin: '0 0 6px', color: 'var(--text)', fontWeight: 700 }}>{order.driver.name}</p>
            <a href={`tel:${order.driver.phone}`}
              style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#4ade80', textDecoration: 'none', fontSize: 13 }}>
              <Phone size={13} /> {order.driver.phone}
            </a>
          </div>
        )}

        {/* Notes */}
        {order.notes && (
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
            <p style={{ margin: '0 0 8px', fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>📝 ملاحظات</p>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>{order.notes}</p>
          </div>
        )}
      </div>

      {/* Timeline */}
      {order.orderTimeline && order.orderTimeline.length > 0 && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: 16, marginTop: 14 }}>
          <p style={{ margin: '0 0 16px', fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>📋 تاريخ الأوردر</p>
          <div style={{ position: 'relative', paddingRight: 24 }}>
            <div style={{ position: 'absolute', right: 7, top: 0, bottom: 0, width: 2, background: 'var(--border)' }} />
            {order.orderTimeline.map((event: any, i: number) => {
              const c = STATUS_COLOR[event.status] || '#64748b';
              return (
                <div key={i} style={{ position: 'relative', marginBottom: 16 }}>
                  <div style={{ position: 'absolute', right: -24, top: 2, width: 14, height: 14, borderRadius: '50%', background: c, border: '2px solid var(--card)' }} />
                  <div style={{ background: 'var(--background)', borderRadius: 10, padding: '8px 12px' }}>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: c }}>{STATUS_LABELS[event.status] || event.status}</p>
                    {event.note && <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--muted)' }}>{event.note}</p>}
                    <p style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--muted)' }}>
                      {new Date(event.timestamp).toLocaleString('ar-EG')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
