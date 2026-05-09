'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw, RotateCw, ArrowLeft, XCircle, Calendar } from 'lucide-react';

type FailedOrder = {
  id: string; trackingId: string; customerName: string;
  customerPhone: string; deliveryAddress: string; governorate: string;
  codAmount: number; status: string; notes: string | null;
  createdAt: string;
  merchant?: { name: string; companyName: string } | null;
  driver?: { name: string; phone: string } | null;
};

const FAIL_REASONS = [
  'Customer not available',
  'Customer refused delivery',
  'Wrong address',
  'Customer requested postponement',
  'Area not covered',
];

export default function FailedOrdersPage() {
  const [orders, setOrders]   = useState<FailedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<FailedOrder | null>(null);
  const [action, setAction]     = useState<'retry' | 'return_to_merchant' | 'cancel' | ''>('');
  const [reason, setReason]     = useState('');
  const [schedDate, setSchedDate] = useState('');
  const [processing, setProcessing] = useState(false);
  const [message, setMessage]   = useState('');

  useEffect(() => { fetchFailed(); }, []);

  async function fetchFailed() {
    setLoading(true);
    try {
      const res  = await fetch('/api/orders?status=FAILED&limit=100');
      const data = await res.json();
      setOrders(data.data || data.orders || []);
    } catch {} finally { setLoading(false); }
  }

  async function handleAction() {
    if (!selected || !action) return;
    setProcessing(true); setMessage('');
    try {
      const res = await fetch('/api/orders/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId:       selected.id,
          action,
          reason,
          scheduledDate: schedDate,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage(`✅ ${data.trackingId} → ${data.newStatus}`);
        setSelected(null); setAction(''); setReason(''); setSchedDate('');
        await fetchFailed();
      } else {
        setMessage('❌ ' + data.error);
      }
    } catch { setMessage('❌ Connection error'); }
    finally { setProcessing(false); setTimeout(() => setMessage(''), 5000); }
  }

  const STATUS_COLOR: Record<string, string> = {
    FAILED: '#ef4444', RETURN_REQUESTED: '#f97316', CANCELLED: '#64748b',
  };

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={22} color="#ef4444" /> Failed Deliveries
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13 }}>
            {orders.length} failed orders requiring action
          </p>
        </div>
        <button onClick={fetchFailed}
          style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, padding: '9px 14px', cursor: 'pointer', color: 'var(--muted)' }}>
          <RefreshCw size={16} />
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { label: 'Total Failed',          value: orders.filter(o => o.status === 'FAILED').length,            color: '#ef4444' },
          { label: 'Return Requested',      value: orders.filter(o => o.status === 'RETURN_REQUESTED').length,  color: '#f97316' },
          { label: 'Total COD at Risk',     value: `${orders.reduce((s, o) => s + o.codAmount, 0).toLocaleString()} EGP`, color: '#f59e0b' },
        ].map(s => (
          <div key={s.label} style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 16, padding: '14px 18px' }}>
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: 12 }}>{s.label}</p>
            <p style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 900, color: s.color }}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Message */}
      {message && (
        <div style={{ background: message.startsWith('✅') ? '#052e16' : '#450a0a', border: `1px solid ${message.startsWith('✅') ? '#16a34a' : '#991b1b'}`, borderRadius: 12, padding: '12px 16px', marginBottom: 16, fontWeight: 700, color: message.startsWith('✅') ? '#4ade80' : '#f87171' }}>
          {message}
        </div>
      )}

      {/* Action Panel */}
      {selected && (
        <div style={{ background: 'var(--card)', border: '2px solid #f97316', borderRadius: 20, padding: 20, marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
            <div>
              <p style={{ margin: 0, fontWeight: 800, fontSize: 16, color: 'var(--text)' }}>{selected.trackingId}</p>
              <p style={{ margin: '2px 0 0', color: 'var(--muted)', fontSize: 13 }}>{selected.customerName} · {selected.deliveryAddress}</p>
            </div>
            <button onClick={() => { setSelected(null); setAction(''); setReason(''); }}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)' }}>
              <XCircle size={20} />
            </button>
          </div>

          {/* Action buttons */}
          <p style={{ margin: '0 0 10px', color: 'var(--muted)', fontSize: 12, fontWeight: 600 }}>SELECT ACTION:</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 14 }}>
            {[
              { key: 'retry',              label: '🔄 Retry Delivery',      color: '#2563eb' },
              { key: 'return_to_merchant', label: '↩️ Return to Merchant',  color: '#f97316' },
              { key: 'cancel',             label: '❌ Cancel Order',         color: '#ef4444' },
            ].map(a => (
              <button key={a.key} onClick={() => setAction(a.key as any)}
                style={{ padding: '10px 8px', borderRadius: 12, border: `2px solid ${action === a.key ? a.color : 'var(--border)'}`, background: action === a.key ? a.color + '20' : 'var(--background)', color: action === a.key ? a.color : 'var(--muted)', cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>
                {a.label}
              </button>
            ))}
          </div>

          {action && (
            <>
              {action === 'retry' && (
                <div style={{ marginBottom: 10 }}>
                  <label style={{ display: 'block', color: 'var(--muted)', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>SCHEDULED DATE (optional)</label>
                  <input type="date" value={schedDate} onChange={e => setSchedDate(e.target.value)}
                    style={{ background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 13 }} />
                </div>
              )}

              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', color: 'var(--muted)', fontSize: 12, marginBottom: 4, fontWeight: 600 }}>REASON</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {FAIL_REASONS.map(r => (
                    <button key={r} onClick={() => setReason(r)}
                      style={{ padding: '5px 12px', borderRadius: 20, border: `1px solid ${reason === r ? 'var(--primary)' : 'var(--border)'}`, background: reason === r ? 'var(--primary)' : 'var(--background)', color: reason === r ? '#fff' : 'var(--muted)', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                      {r}
                    </button>
                  ))}
                </div>
                <input value={reason} onChange={e => setReason(e.target.value)}
                  placeholder="Or type custom reason..."
                  style={{ width: '100%', background: 'var(--background)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 12px', color: 'var(--text)', fontSize: 13, boxSizing: 'border-box' as const }} />
              </div>

              <button onClick={handleAction} disabled={!reason || processing}
                style={{ width: '100%', background: action === 'cancel' ? '#dc2626' : action === 'retry' ? '#2563eb' : '#f97316', color: '#fff', border: 'none', borderRadius: 12, padding: '12px 20px', fontWeight: 700, fontSize: 14, cursor: (!reason || processing) ? 'not-allowed' : 'pointer', opacity: (!reason || processing) ? 0.6 : 1 }}>
                {processing ? 'Processing...' : `Confirm ${action === 'retry' ? 'Retry' : action === 'cancel' ? 'Cancellation' : 'Return'}`}
              </button>
            </>
          )}
        </div>
      )}

      {/* Orders Table */}
      <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 20, overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>Loading...</div>
        ) : orders.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--muted)' }}>
            <AlertTriangle size={40} style={{ marginBottom: 12, opacity: 0.3 }} />
            <p style={{ fontSize: 16, fontWeight: 700 }}>No failed orders</p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                  {['Tracking ID', 'Customer', 'Address', 'Driver', 'COD', 'Status', 'Reason', 'Action'].map(h => (
                    <th key={h} style={{ padding: '11px 14px', textAlign: 'left', fontWeight: 700, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map(o => (
                  <tr key={o.id} style={{ borderBottom: '1px solid var(--border)', background: selected?.id === o.id ? 'var(--primary)10' : 'transparent' }}>
                    <td style={{ padding: '11px 14px', fontFamily: 'monospace', color: 'var(--primary)', fontWeight: 700 }}>{o.trackingId}</td>
                    <td style={{ padding: '11px 14px' }}>
                      <p style={{ margin: 0, fontWeight: 700, color: 'var(--text)' }}>{o.customerName}</p>
                      <p style={{ margin: 0, color: 'var(--muted)', fontSize: 11 }}>{o.customerPhone}</p>
                    </td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.deliveryAddress}</td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', fontSize: 12 }}>{o.driver?.name || '—'}</td>
                    <td style={{ padding: '11px 14px', color: '#fbbf24', fontWeight: 800 }}>{o.codAmount > 0 ? `${o.codAmount.toLocaleString()} EGP` : '—'}</td>
                    <td style={{ padding: '11px 14px' }}>
                      <span style={{ background: (STATUS_COLOR[o.status] || '#64748b') + '25', color: STATUS_COLOR[o.status] || '#64748b', borderRadius: 8, padding: '3px 10px', fontSize: 11, fontWeight: 700 }}>
                        {o.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td style={{ padding: '11px 14px', color: 'var(--muted)', fontSize: 12, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {o.notes || '—'}
                    </td>
                    <td style={{ padding: '11px 14px' }}>
                      <button onClick={() => { setSelected(o); setAction(''); setReason(''); }}
                        style={{ background: '#f97316', border: 'none', borderRadius: 8, padding: '6px 12px', color: '#fff', cursor: 'pointer', fontWeight: 700, fontSize: 12 }}>
                        Handle
                      </button>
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
