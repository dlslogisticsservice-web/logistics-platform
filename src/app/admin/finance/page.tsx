'use client';

import { useState, useEffect } from 'react';
import { DollarSign, RefreshCw, CheckCircle, Package, TrendingUp, FileText } from 'lucide-react';
import { useTranslation } from '@/components/I18nContext';

type MerchantSummary = {
  merchantId: string;
  merchantName: string;
  phone: string;
  ordersCount: number;
  totalCOD: number;
  deliveryFees: number;
  netToMerchant: number;
  balance: number;
  orders: any[];
};

export default function FinancePage() {
  const [summary, setSummary] = useState<MerchantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [feePerOrder, setFeePerOrder] = useState(45);
  const [processing, setProcessing] = useState(false);
  const [message, setMessage] = useState('');
  const { language } = useTranslation();
  const isAr = language === 'ar';

  useEffect(() => {
    fetchSummary();
  }, []);

  async function fetchSummary() {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/finance/settlements');
      const data = await res.json();
      setSummary(data.summary || []);
    } catch {
    } finally {
      setLoading(false);
    }
  }

  async function createSettlement(merchantId: string, orderIds: string[]) {
    setProcessing(true);
    setMessage('');
    try {
      const res = await fetch('/api/admin/finance/settlements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ merchantId, orderIds, deliveryFeePerOrder: feePerOrder }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(
          isAr
            ? `✅ تم إنشاء التسوية: ${data.summary.paidToMerchant.toLocaleString()} EGP للمرتشانت`
            : `✅ Settlement created: ${data.summary.paidToMerchant.toLocaleString()} EGP for merchant`
        );
        setSelected(null);
        await fetchSummary();
      } else {
        setMessage('❌ ' + data.error);
      }
    } catch {
      setMessage(isAr ? '❌ حدث خطأ' : '❌ Something went wrong');
    } finally {
      setProcessing(false);
      setTimeout(() => setMessage(''), 5000);
    }
  }

  const totalUnsettled = summary.reduce((s, m) => s + m.totalCOD, 0);
  const totalFees = summary.reduce((s, m) => s + m.deliveryFees, 0);

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: 'var(--text)' }}>{isAr ? 'التسويات المالية' : 'Finance & Settlements'}</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13 }}>{isAr ? 'لوحة تسوية COD' : 'COD Settlement Dashboard'}</p>
        </div>
        <button
          onClick={fetchSummary}
          style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '9px 14px', cursor: 'pointer', color: 'var(--muted)' }}
        >
          <RefreshCw size={16} />
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 20 }}>
        {[
          { label: isAr ? 'إجمالي COD غير مُسوَّى' : 'Unsettled COD Total', value: `${totalUnsettled.toLocaleString()} EGP`, color: '#3b82f6', icon: DollarSign },
          { label: isAr ? 'إجمالي رسوم الشحن' : 'Total Shipping Fees', value: `${totalFees.toLocaleString()} EGP`, color: '#22c55e', icon: TrendingUp },
          { label: isAr ? 'عدد المرتشانت' : 'Merchants', value: summary.length, color: '#f59e0b', icon: Package },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '16px 18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>{s.label}</p>
                <Icon size={16} color={s.color} />
              </div>
              <p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: s.color }}>{s.value}</p>
            </div>
          );
        })}
      </div>

      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12, fontWeight: 600 }}>{isAr ? 'رسوم الشحن للأوردر الواحد' : 'Shipping Fee Per Order'}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <input
              type="number"
              value={feePerOrder}
              onChange={(e) => setFeePerOrder(Number(e.target.value))}
              style={{ width: 80, background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 10px', color: 'var(--text)', fontSize: 14, fontWeight: 700, textAlign: 'center' }}
            />
            <span style={{ color: 'var(--muted)', fontSize: 13 }}>EGP</span>
          </div>
        </div>
        <p style={{ color: 'var(--muted)', fontSize: 12, flex: 1 }}>
          {isAr
            ? 'هذا المبلغ يُخصم من كل أوردر تم توصيله. يمكن تغييره حسب اتفاقية كل مرتشانت.'
            : 'This amount is deducted from each delivered order and can be adjusted per merchant agreement.'}
        </p>
      </div>

      {message && (
        <div style={{ background: message.startsWith('✅') ? '#052e16' : '#450a0a', border: `1px solid ${message.startsWith('✅') ? '#16a34a' : '#991b1b'}`, borderRadius: 12, padding: '12px 16px', marginBottom: 16, fontWeight: 700, color: message.startsWith('✅') ? '#4ade80' : '#f87171' }}>
          {message}
        </div>
      )}

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>{isAr ? 'جاري التحميل...' : 'Loading...'}</div>
      ) : summary.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>
          <CheckCircle size={40} style={{ marginBottom: 12, opacity: 0.3 }} />
          <p style={{ fontSize: 16, fontWeight: 700 }}>{isAr ? 'لا توجد تسويات معلقة' : 'No Pending Settlements'}</p>
          <p style={{ fontSize: 13 }}>{isAr ? 'كل الأوردرات المُوصَّلة تم تسويتها' : 'All delivered orders have been settled'}</p>
        </div>
      ) : (
        summary.map((m) => {
          const isOpen = selected === m.merchantId;
          return (
            <div key={m.merchantId} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, marginBottom: 12, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <p style={{ margin: 0, fontWeight: 800, fontSize: 16, color: 'var(--text)' }}>{m.merchantName}</p>
                  <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: 12 }}>{m.phone} · {m.ordersCount} {isAr ? 'أوردر مُوصَّل' : 'Delivered Orders'}</p>
                </div>
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ margin: 0, color: 'var(--muted)', fontSize: 11 }}>{isAr ? 'COD المحصّل' : 'COD Collected'}</p>
                    <p style={{ margin: 0, fontWeight: 800, color: '#3b82f6' }}>{m.totalCOD.toLocaleString()} EGP</p>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ margin: 0, color: 'var(--muted)', fontSize: 11 }}>{isAr ? 'رسوم الشحن' : 'Shipping Fees'}</p>
                    <p style={{ margin: 0, fontWeight: 800, color: '#ef4444' }}>{(m.ordersCount * feePerOrder).toLocaleString()} EGP</p>
                  </div>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ margin: 0, color: 'var(--muted)', fontSize: 11 }}>{isAr ? 'صافي للمرتشانت' : 'Net to Merchant'}</p>
                    <p style={{ margin: 0, fontWeight: 900, fontSize: 16, color: '#22c55e' }}>{(m.totalCOD - m.ordersCount * feePerOrder).toLocaleString()} EGP</p>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      onClick={() => setSelected(isOpen ? null : m.merchantId)}
                      style={{ background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', color: 'var(--text)', fontSize: 13, fontWeight: 600 }}
                    >
                      {isOpen ? (isAr ? 'إخفاء' : 'Hide') : (isAr ? 'التفاصيل' : 'Details')}
                    </button>
                    <button
                      onClick={() => createSettlement(m.merchantId, m.orders.map((o: any) => o.id))}
                      disabled={processing}
                      style={{ background: '#16a34a', border: 'none', borderRadius: 10, padding: '8px 16px', cursor: 'pointer', color: '#fff', fontSize: 13, fontWeight: 700, opacity: processing ? 0.6 : 1 }}
                    >
                      💰 {isAr ? 'إنشاء تسوية' : 'Create Settlement'}
                    </button>
                  </div>
                </div>
              </div>

              {isOpen && (
                <div style={{ borderTop: '1px solid var(--border)', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                        {['Tracking ID', isAr ? 'المحافظة' : 'Governorate', 'COD', isAr ? 'رسوم الشحن' : 'Shipping Fees', isAr ? 'الصافي' : 'Net'].map((h) => (
                          <th key={h} style={{ padding: '9px 14px', textAlign: 'right', fontWeight: 700, color: 'var(--muted)' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {m.orders.map((o: any) => (
                        <tr key={o.id} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td style={{ padding: '9px 14px', fontFamily: 'monospace', color: 'var(--primary)', fontWeight: 700 }}>{o.trackingId}</td>
                          <td style={{ padding: '9px 14px', color: 'var(--muted)' }}>{o.governorate || '—'}</td>
                          <td style={{ padding: '9px 14px', color: '#fbbf24', fontWeight: 700 }}>{(o.codAmount || 0).toLocaleString()} EGP</td>
                          <td style={{ padding: '9px 14px', color: '#ef4444' }}>{feePerOrder} EGP</td>
                          <td style={{ padding: '9px 14px', color: '#22c55e', fontWeight: 700 }}>{((o.codAmount || 0) - feePerOrder).toLocaleString()} EGP</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
