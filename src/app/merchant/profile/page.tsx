'use client';

import { useState, useEffect } from 'react';
import { User, Phone, Mail, MapPin, Key, Save, Check } from 'lucide-react';

export default function MerchantProfilePage() {
  const [session, setSession] = useState<any>(null);
  const [merchant, setMerchant] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const s = localStorage.getItem('dls_merchant_session');
      if (s) {
        const parsed = JSON.parse(s);
        setSession(parsed);
        fetch('/api/merchant/auth?phone=' + encodeURIComponent(parsed.phone))
          .then(r => r.json())
          .then(d => { if (d.merchant) setMerchant(d.merchant); })
          .catch(console.error)
          .finally(() => setLoading(false));
      }
    } catch { setLoading(false); }
  }, []);

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>جاري التحميل...</div>;
  if (!merchant) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>لم يتم العثور على البيانات</div>;

  const STATUS_MAP: Record<string, { label: string; color: string }> = {
    ACTIVE:       { label: 'نشط',       color: '#22c55e' },
    PENDING:      { label: 'قيد المراجعة', color: '#f59e0b' },
    UNDER_REVIEW: { label: 'تحت المراجعة', color: '#3b82f6' },
    REJECTED:     { label: 'موقوف',     color: '#ef4444' },
  };
  const statusInfo = STATUS_MAP[merchant.shippingStatus] || { label: merchant.shippingStatus, color: '#64748b' };

  const INFO = [
    { label: 'اسم الشركة',    value: merchant.companyName,                     icon: User    },
    { label: 'اسم المسؤول',   value: merchant.contactName || '—',              icon: User    },
    { label: 'رقم الهاتف',    value: merchant.phone,                            icon: Phone   },
    { label: 'البريد الإلكتروني', value: merchant.email || '—',               icon: Mail    },
    { label: 'العنوان',       value: merchant.address || '—',                  icon: MapPin  },
  ];

  return (
    <div style={{ padding: 24, maxWidth: 700, margin: '0 auto' }}>
      <h1 style={{ margin: '0 0 6px', fontSize: 20, fontWeight: 900, color: 'var(--text)' }}>الملف الشخصي</h1>
      <p style={{ margin: '0 0 24px', color: 'var(--muted)', fontSize: 13 }}>بيانات حساب المتجر</p>

      {/* Status */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>حالة الحساب</p>
            <p style={{ margin: '4px 0 0', fontWeight: 900, fontSize: 18, color: statusInfo.color }}>{statusInfo.label}</p>
          </div>
          <div style={{ width: 48, height: 48, background: 'var(--primary)', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <User size={22} color="#fff" />
          </div>
        </div>
      </div>

      {/* Info */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden', marginBottom: 16 }}>
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>بيانات الشركة</h2>
        </div>
        {INFO.map(item => {
          const Icon = item.icon;
          return (
            <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ width: 32, height: 32, background: 'var(--background)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={15} color="var(--muted)" />
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: 11 }}>{item.label}</p>
                <p style={{ margin: '2px 0 0', color: 'var(--text)', fontWeight: 600, fontSize: 14 }}>{item.value}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* API Key */}
      {merchant.shippingApiKey && (
        <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Key size={16} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>API Key</h2>
          </div>
          <div style={{ background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 14px', fontFamily: 'monospace', fontSize: 12, color: 'var(--muted)', wordBreak: 'break-all' as const }}>
            {merchant.shippingApiKey}
          </div>
          <p style={{ margin: '8px 0 0', color: 'var(--muted)', fontSize: 11 }}>
            استخدم هذا المفتاح لربط منصتك بـ API الخاصة بنا. لا تشاركه مع أحد.
          </p>
        </div>
      )}

      {/* Logo Upload */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, padding: 18, marginTop: 16 }}>
        <p style={{ margin: '0 0 12px', fontWeight: 800, color: 'var(--text)', fontSize: 14 }}>🖼️ شعار الشركة</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 64, height: 64, background: 'var(--input-bg-alt)', border: '1px solid var(--border)', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
            {(() => {
              try {
                const s = JSON.parse(localStorage.getItem('dls_merchant_session') || '{}');
                return s.logoUrl
                  ? <img src={s.logoUrl} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  : <span style={{ fontSize: 28 }}>🏪</span>;
              } catch { return <span style={{ fontSize: 28 }}>🏪</span>; }
            })()}
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: '0 0 4px', color: 'var(--muted)', fontSize: 12 }}>ارفع شعار شركتك (PNG, JPG)</p>
            <p style={{ margin: '0 0 10px', color: 'var(--muted)', fontSize: 11 }}>سيظهر في الـ sidebar ورأس الصفحات</p>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'var(--primary)', color: '#fff', borderRadius: 10, padding: '8px 14px', cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>
              📤 رفع الشعار
              <input type="file" accept="image/*" style={{ display: 'none' }}
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = ev => {
                    try {
                      const s = JSON.parse(localStorage.getItem('dls_merchant_session') || '{}');
                      s.logoUrl = ev.target?.result;
                      localStorage.setItem('dls_merchant_session', JSON.stringify(s));
                      window.location.reload();
                    } catch {}
                  };
                  reader.readAsDataURL(file);
                }} />
            </label>
          </div>
        </div>
      </div>

      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 14, padding: 14, marginTop: 16, textAlign: 'center' }}>
        <p style={{ margin: 0, color: 'var(--muted)', fontSize: 13 }}>
          لتعديل بيانات الحساب، تواصل مع الإدارة على{' '}
          <a href="tel:01000000000" style={{ color: 'var(--primary)', fontWeight: 700 }}>01000000000</a>
        </p>
      </div>
    </div>
  );
}
