'use client';

import { useState, useEffect } from 'react';
import { CreditCard, Save, Check, TrendingUp, Calculator } from 'lucide-react';

const TIERS = [
  { id: 't1', name: 'Starter',    min: 1,    max: 100,  label: '1 – 100 orders/mo'    },
  { id: 't2', name: 'Growth',     min: 101,  max: 300,  label: '101 – 300 orders/mo'  },
  { id: 't3', name: 'Business',   min: 301,  max: 700,  label: '301 – 700 orders/mo'  },
  { id: 't4', name: 'Premium',    min: 701,  max: 1500, label: '701 – 1500 orders/mo' },
  { id: 't5', name: 'Enterprise', min: 1501, max: null, label: '1500+ orders/mo'      },
];

const PLAN_TYPES = ['Basic', 'Standard', 'Professional', 'Enterprise'];

const DEFAULT_MATRIX: Record<string, Record<string, { fee: number; orders: number; extra: number; custom?: string }>> = {
  t1: { Basic: { fee: 299,  orders: 100,  extra: 3 }, Standard: { fee: 499,  orders: 100,  extra: 4 }, Professional: { fee: 799,  orders: 100,  extra: 6 }, Enterprise: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' } },
  t2: { Basic: { fee: 599,  orders: 300,  extra: 2 }, Standard: { fee: 899,  orders: 300,  extra: 3 }, Professional: { fee: 1299, orders: 300,  extra: 5 }, Enterprise: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' } },
  t3: { Basic: { fee: 999,  orders: 700,  extra: 2 }, Standard: { fee: 1599, orders: 700,  extra: 3 }, Professional: { fee: 2299, orders: 700,  extra: 4 }, Enterprise: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' } },
  t4: { Basic: { fee: 1799, orders: 1500, extra: 1 }, Standard: { fee: 2799, orders: 1500, extra: 2 }, Professional: { fee: 3999, orders: 1500, extra: 3 }, Enterprise: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' } },
  t5: { Basic: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' }, Standard: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' }, Professional: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' }, Enterprise: { fee: 0, orders: 0, extra: 0, custom: 'Custom Quote' } },
};

type CompanyPlan = {
  id: string;
  name: string;
  planName: string;
  monthlyOrders: number;
  monthlyFee: number;
  extraOrderFee: number;
  status: 'active' | 'trial' | 'suspended';
};

const STATUS_STYLES = {
  active:    { bg: 'bg-green-900/40',  text: 'text-green-400',  label: 'Active'    },
  trial:     { bg: 'bg-blue-900/40',   text: 'text-blue-400',   label: 'Trial'     },
  suspended: { bg: 'bg-red-900/40',    text: 'text-red-400',    label: 'Suspended' },
};

export default function SubscriptionsPage() {
  const [tab, setTab] = useState<'companies' | 'matrix'>('companies');
  const [companies, setCompanies] = useState<CompanyPlan[]>([]);
  const [matrix, setMatrix] = useState(DEFAULT_MATRIX);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [calcOrders, setCalcOrders] = useState(250);
  const [calcPlan, setCalcPlan] = useState('Standard');

  // Load companies from merchants API + localStorage plans
  useEffect(() => {
    fetch('/api/merchants')
      .then(r => r.json())
      .then(data => {
        const merchants = data.data || data.merchants || [];
        const stored: Record<string, Partial<CompanyPlan>> = JSON.parse(localStorage.getItem('dls_company_plans') || '{}');
        const plans: CompanyPlan[] = merchants.map((m: any) => ({
          id: m.id,
          name: m.name || m.companyName || 'Unknown Company',
          planName:      stored[m.id]?.planName      ?? 'Standard',
          monthlyOrders: stored[m.id]?.monthlyOrders ?? 300,
          monthlyFee:    stored[m.id]?.monthlyFee    ?? 899,
          extraOrderFee: stored[m.id]?.extraOrderFee ?? 3,
          status:        stored[m.id]?.status        ?? 'trial',
        }));
        setCompanies(plans);
      })
      .catch(() => {});

    const storedMatrix = localStorage.getItem('dls_pricing_matrix');
    if (storedMatrix) setMatrix(JSON.parse(storedMatrix));
  }, []);

  function updateCompany(id: string, field: keyof CompanyPlan, val: any) {
    setCompanies(prev => prev.map(c => c.id === id ? { ...c, [field]: val } : c));
  }

  function saveAll() {
    const byId: Record<string, Partial<CompanyPlan>> = {};
    companies.forEach(c => { byId[c.id] = c; });
    localStorage.setItem('dls_company_plans', JSON.stringify(byId));
    localStorage.setItem('dls_pricing_matrix', JSON.stringify(matrix));
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    setEditingId(null);
  }

  function updateMatrix(tierId: string, plan: string, field: string, val: any) {
    setMatrix(prev => ({
      ...prev,
      [tierId]: { ...prev[tierId], [plan]: { ...prev[tierId][plan], [field]: val } },
    }));
  }

  const mrr = companies.filter(c => c.status === 'active').reduce((sum, c) => sum + c.monthlyFee, 0);

  // Calculator logic
  const calcTier = TIERS.find(t => calcOrders >= t.min && (t.max === null || calcOrders <= t.max)) || TIERS[0];
  const calcCell = matrix[calcTier.id]?.[calcPlan];
  const isCustom = !!calcCell?.custom || calcCell?.fee === 0;
  const extraOrders = Math.max(0, calcOrders - (calcCell?.orders || 0));
  const calcTotal = isCustom ? 0 : (calcCell?.fee || 0) + extraOrders * (calcCell?.extra || 0);

  return (
    <div className="min-h-screen p-6" style={{ background: 'var(--background)' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--primary)' }}>
            <CreditCard size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">SaaS Subscriptions</h1>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>{companies.length} companies · EGP pricing</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="px-5 py-2.5 rounded-xl border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>MONTHLY RECURRING REVENUE</p>
            <p className="text-2xl font-black text-green-400">EGP {mrr.toLocaleString()}<span className="text-sm font-normal text-green-600">/mo</span></p>
          </div>
          <button onClick={saveAll} className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-white" style={{ background: saved ? '#16a34a' : 'var(--primary)' }}>
            {saved ? <Check size={16} /> : <Save size={16} />}
            {saved ? 'Saved!' : 'Save All'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 p-1 rounded-xl w-fit" style={{ background: 'var(--card)' }}>
        {[{ key: 'companies', label: 'Company Plans' }, { key: 'matrix', label: 'Pricing Matrix' }].map(t => (
          <button key={t.key} onClick={() => setTab(t.key as any)}
            className="px-4 py-2 rounded-lg text-sm font-semibold transition-all"
            style={tab === t.key ? { background: 'var(--primary)', color: '#fff' } : { color: 'var(--muted)' }}
          >{t.label}</button>
        ))}
      </div>

      {/* TAB 1: COMPANY PLANS */}
      {tab === 'companies' && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                  <th className="px-4 py-3 text-left font-semibold text-white">Company</th>
                  <th className="px-4 py-3 text-left font-semibold text-white">Plan Name</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Orders/mo</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Monthly Fee (EGP)</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Extra/Order (EGP)</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Status</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Actions</th>
                </tr>
              </thead>
              <tbody>
                {companies.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center" style={{ color: 'var(--muted)' }}>No companies found. Add merchants first.</td></tr>
                )}
                {companies.map(c => {
                  const isEditing = editingId === c.id;
                  const st = STATUS_STYLES[c.status];
                  return (
                    <tr key={c.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="px-4 py-3 font-semibold text-white">{c.name}</td>
                      <td className="px-4 py-3">
                        {isEditing ? (
                          <input value={c.planName} onChange={e => updateCompany(c.id, 'planName', e.target.value)}
                            className="rounded-lg px-2 py-1 text-sm text-white border w-28"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }} />
                        ) : <span style={{ color: 'var(--muted)' }}>{c.planName}</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isEditing ? (
                          <input type="number" value={c.monthlyOrders} onChange={e => updateCompany(c.id, 'monthlyOrders', Number(e.target.value))}
                            className="w-20 text-center rounded-lg px-2 py-1 text-sm font-mono text-white border"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }} />
                        ) : <span className="font-mono text-white">{c.monthlyOrders.toLocaleString()}</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isEditing ? (
                          <input type="number" value={c.monthlyFee} onChange={e => updateCompany(c.id, 'monthlyFee', Number(e.target.value))}
                            className="w-24 text-center rounded-lg px-2 py-1 text-sm font-mono text-white border"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }} />
                        ) : <span className="font-mono font-bold text-green-400">{c.monthlyFee.toLocaleString()} EGP</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isEditing ? (
                          <input type="number" value={c.extraOrderFee} onChange={e => updateCompany(c.id, 'extraOrderFee', Number(e.target.value))}
                            className="w-16 text-center rounded-lg px-2 py-1 text-sm font-mono text-white border"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }} />
                        ) : <span className="font-mono text-white">{c.extraOrderFee} EGP</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isEditing ? (
                          <select value={c.status} onChange={e => updateCompany(c.id, 'status', e.target.value)}
                            className="rounded-lg px-2 py-1 text-sm text-white border"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }}>
                            <option value="active">Active</option>
                            <option value="trial">Trial</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        ) : <span className={`text-xs font-bold px-2 py-1 rounded-full ${st.bg} ${st.text}`}>{st.label}</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button onClick={() => setEditingId(isEditing ? null : c.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
                          style={isEditing
                            ? { background: '#16a34a20', color: '#4ade80', borderColor: '#16a34a' }
                            : { background: 'var(--background)', color: 'var(--muted)', borderColor: 'var(--border)' }
                          }
                        >{isEditing ? 'Done' : 'Edit'}</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: PRICING MATRIX */}
      {tab === 'matrix' && (
        <div className="space-y-6">
          <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                    <th className="px-4 py-3 text-left font-semibold text-white">Volume Tier</th>
                    {PLAN_TYPES.map(p => (
                      <th key={p} className="px-4 py-3 text-center font-semibold text-white">{p}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TIERS.map(tier => (
                    <tr key={tier.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-white">{tier.name}</div>
                        <div className="text-xs" style={{ color: 'var(--muted)' }}>{tier.label}</div>
                      </td>
                      {PLAN_TYPES.map(plan => {
                        const cell = matrix[tier.id]?.[plan];
                        const isCustom = !!cell?.custom || (cell?.fee === 0 && cell?.orders === 0);
                        return (
                          <td key={plan} className="px-3 py-3">
                            {isCustom ? (
                              <div className="rounded-xl p-3 text-center" style={{ background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.3)' }}>
                                <input value={cell?.custom || 'Custom Quote'}
                                  onChange={e => updateMatrix(tier.id, plan, 'custom', e.target.value)}
                                  className="w-full text-center text-xs font-bold text-purple-400 bg-transparent border-none outline-none" />
                              </div>
                            ) : (
                              <div className="rounded-xl p-3 space-y-2 border" style={{ background: 'var(--background)', borderColor: 'var(--border)' }}>
                                <div className="flex items-center gap-1">
                                  <input type="number" value={cell?.fee || 0}
                                    onChange={e => updateMatrix(tier.id, plan, 'fee', Number(e.target.value))}
                                    className="w-20 text-center text-sm font-bold text-green-400 bg-transparent border-none outline-none" />
                                  <span className="text-xs" style={{ color: 'var(--muted)' }}>EGP/mo</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <input type="number" value={cell?.orders || 0}
                                    onChange={e => updateMatrix(tier.id, plan, 'orders', Number(e.target.value))}
                                    className="w-16 text-center text-xs text-white bg-transparent border-none outline-none" />
                                  <span className="text-xs" style={{ color: 'var(--muted)' }}>orders</span>
                                </div>
                                <div className="flex items-center gap-1">
                                  <span className="text-xs" style={{ color: 'var(--muted)' }}>+</span>
                                  <input type="number" value={cell?.extra || 0}
                                    onChange={e => updateMatrix(tier.id, plan, 'extra', Number(e.target.value))}
                                    className="w-12 text-center text-xs text-orange-400 bg-transparent border-none outline-none" />
                                  <span className="text-xs" style={{ color: 'var(--muted)' }}>EGP/extra</span>
                                </div>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Calculator */}
          <div className="rounded-2xl border p-5" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Calculator size={18} className="text-white" />
              <h3 className="font-bold text-white">Pricing Calculator</h3>
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: 'var(--muted)' }}>MONTHLY ORDERS</label>
                <input type="number" min={1} value={calcOrders} onChange={e => setCalcOrders(Number(e.target.value))}
                  className="w-32 text-center rounded-xl px-3 py-2 text-lg font-bold text-white border"
                  style={{ background: 'var(--background)', borderColor: 'var(--border)' }} />
              </div>
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: 'var(--muted)' }}>PLAN TYPE</label>
                <select value={calcPlan} onChange={e => setCalcPlan(e.target.value)}
                  className="rounded-xl px-3 py-2 text-sm text-white border"
                  style={{ background: 'var(--background)', borderColor: 'var(--border)' }}>
                  {PLAN_TYPES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div className="flex-1 rounded-xl p-4 border" style={{ background: 'var(--background)', borderColor: 'var(--border)' }}>
                {isCustom ? (
                  <p className="text-purple-400 font-bold">Enterprise plan — contact us for custom pricing</p>
                ) : (
                  <div className="flex flex-wrap gap-6">
                    <div><p className="text-xs" style={{ color: 'var(--muted)' }}>Recommended Tier</p><p className="font-bold text-white">{calcTier.name}</p></div>
                    <div><p className="text-xs" style={{ color: 'var(--muted)' }}>Monthly Fee</p><p className="font-bold text-green-400">{(calcCell?.fee || 0).toLocaleString()} EGP</p></div>
                    <div><p className="text-xs" style={{ color: 'var(--muted)' }}>Cost Per Order</p><p className="font-bold text-blue-400">{calcOrders > 0 ? (calcTotal / calcOrders).toFixed(2) : '—'} EGP</p></div>
                    <div><p className="text-xs" style={{ color: 'var(--muted)' }}>Yearly Cost</p><p className="font-bold text-orange-400">{(calcTotal * 12).toLocaleString()} EGP</p></div>
                    {extraOrders > 0 && <div><p className="text-xs" style={{ color: 'var(--muted)' }}>Extra Orders Fee</p><p className="font-bold text-red-400">+{(extraOrders * (calcCell?.extra || 0)).toLocaleString()} EGP</p></div>}
                    <div><p className="text-xs font-bold" style={{ color: 'var(--muted)' }}>TOTAL/MO</p><p className="text-2xl font-black text-green-400">{calcTotal.toLocaleString()} EGP</p></div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
