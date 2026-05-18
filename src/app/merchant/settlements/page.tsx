'use client';

import { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, CheckCircle, CreditCard } from 'lucide-react';

export default function SettlementsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [merchantId, setMerchantId] = useState('');

  useEffect(() => {
    try {
      const s = localStorage.getItem('dls_merchant_session');
      if (s) setMerchantId(JSON.parse(s).merchantId);
    } catch {}
  }, []);

  useEffect(() => {
    if (!merchantId) return;
    fetch('/api/merchant/settlements?merchantId=' + merchantId)
      .then(r => r.json())
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [merchantId]);

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>جاري التحميل...</div>;
  if (!data) return null;

  const { summary, settlements } = data;

  const STATS = [
    { label: 'رصيد الحساب الحالي',  value: `${(summary.balance || 0).toLocaleString()} EGP`, icon: CreditCard,  color: '#3b82f6' },
    { label: 'إجمالي COD المحصّل', value: `${(summary.totalCollected || 0).toLocaleString()} EGP`, icon: DollarSign,  color: '#22c55e' },
    { label: 'إجمالي الأوردرات',   value: summary.totalOrders || 0, icon: TrendingUp,  color: '#6366f1' },
    { label: 'تم التوصيل',          value: summary.deliveredCount || 0, icon: CheckCircle, color: '#8b5cf6' },
  ];

  return (
    <div style={{ padding: 24, maxWidth: 900, margin: '0 auto' }}>
      <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 900, color: 'var(--text)' }}>التسويات المالية</h1>
      <p style={{ margin: '0 0 10px', color: 'var(--muted)', fontSize: 13 }}>كشف حساب {data.merchant?.companyName}</p>
      <div style={{ borderLeft: '4px solid #22c55e', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '14px 18px', marginBottom: 24 }}>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13, lineHeight: 1.7 }}>تابع هنا رصيد الحساب، إجمالي COD المحصّل، والتسويات الأخيرة بشكل مباشر. حافظ على نظرة سريعة على حالة الدفع والأوردرات المكتملة.</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 24 }}>
        {STATS.map(s => {
          const Icon = s.icon;
          return (
            <div key={s.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '16px 18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>{s.label}</p>
                <div style={{ width: 30, height: 30, background: s.color + '20', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={15} color={s.color} />
                </div>
              </div>
              <p style={{ margin: 0, fontSize: 20, fontWeight: 900, color: s.color }}>{s.value}</p>
            </div>
          );
        })}
      </div>

      {/* Settlements table */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden' }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--text)' }}>سجل التسويات</h2>
        </div>
        {!settlements || settlements.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>
            <DollarSign size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
            <p>لا توجد تسويات مسجلة بعد</p>
            <p style={{ fontSize: 12 }}>ستظهر هنا تسويات الـ COD بعد اعتمادها من الإدارة</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                  {['التاريخ', 'إجمالي COD', 'عمولة الشركة', 'المدفوع لك', 'الرصيد المتبقي'].map(h => (
                    <th key={h} style={{ padding: '10px 14px', textAlign: 'right', fontWeight: 700, color: 'var(--muted)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {settlements.map((s: any) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '10px 14px', color: 'var(--muted)', fontSize: 12 }}>
                      {new Date(s.createdAt).toLocaleDateString('ar-EG')}
                    </td>
                    <td style={{ padding: '10px 14px', color: 'var(--text)', fontWeight: 700 }}>{(s.totalCOD || 0).toLocaleString()} EGP</td>
                    <td style={{ padding: '10px 14px', color: '#ef4444', fontWeight: 700 }}>{(s.companyRevenue || 0).toLocaleString()} EGP</td>
                    <td style={{ padding: '10px 14px', color: '#22c55e', fontWeight: 800 }}>{(s.paidToMerchant || 0).toLocaleString()} EGP</td>
                    <td style={{ padding: '10px 14px', color: '#6366f1', fontWeight: 700 }}>{(s.remainingBalance || 0).toLocaleString()} EGP</td>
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
