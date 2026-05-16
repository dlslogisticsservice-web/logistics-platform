'use client';

import { useState, useEffect } from 'react';
import { Tag, Save, AlertTriangle, Check } from 'lucide-react';

const EGYPT_GOVERNORATES = [
  { id: 'cairo',        nameAr: 'القاهرة',        nameEn: 'Cairo',          zone: 'cairo',  base: 45,  ret: 25, exc: 55 },
  { id: 'giza',         nameAr: 'الجيزة',          nameEn: 'Giza',           zone: 'cairo',  base: 45,  ret: 25, exc: 55 },
  { id: 'qalyubia',     nameAr: 'القليوبية',        nameEn: 'Qalyubia',       zone: 'cairo',  base: 50,  ret: 28, exc: 60 },
  { id: 'alexandria',   nameAr: 'الإسكندرية',      nameEn: 'Alexandria',     zone: 'delta',  base: 55,  ret: 30, exc: 65 },
  { id: 'beheira',      nameAr: 'البحيرة',         nameEn: 'Beheira',        zone: 'delta',  base: 60,  ret: 32, exc: 70 },
  { id: 'gharbia',      nameAr: 'الغربية',         nameEn: 'Gharbia',        zone: 'delta',  base: 58,  ret: 30, exc: 68 },
  { id: 'kafr_sheikh',  nameAr: 'كفر الشيخ',       nameEn: 'Kafr El-Sheikh', zone: 'delta',  base: 62,  ret: 33, exc: 72 },
  { id: 'monufia',      nameAr: 'المنوفية',        nameEn: 'Monufia',        zone: 'delta',  base: 58,  ret: 30, exc: 68 },
  { id: 'dakahlia',     nameAr: 'الدقهلية',        nameEn: 'Dakahlia',       zone: 'delta',  base: 60,  ret: 32, exc: 70 },
  { id: 'damietta',     nameAr: 'دمياط',           nameEn: 'Damietta',       zone: 'delta',  base: 62,  ret: 33, exc: 72 },
  { id: 'sharqia',      nameAr: 'الشرقية',         nameEn: 'Sharqia',        zone: 'delta',  base: 60,  ret: 32, exc: 70 },
  { id: 'ismailia',     nameAr: 'الإسماعيلية',     nameEn: 'Ismailia',       zone: 'delta',  base: 65,  ret: 35, exc: 75 },
  { id: 'port_said',    nameAr: 'بورسعيد',         nameEn: 'Port Said',      zone: 'delta',  base: 68,  ret: 36, exc: 78 },
  { id: 'suez',         nameAr: 'السويس',          nameEn: 'Suez',           zone: 'delta',  base: 68,  ret: 36, exc: 78 },
  { id: 'fayoum',       nameAr: 'الفيوم',          nameEn: 'Fayoum',         zone: 'upper',  base: 65,  ret: 35, exc: 75 },
  { id: 'beni_suef',    nameAr: 'بني سويف',        nameEn: 'Beni Suef',      zone: 'upper',  base: 68,  ret: 36, exc: 78 },
  { id: 'minya',        nameAr: 'المنيا',          nameEn: 'Minya',          zone: 'upper',  base: 72,  ret: 38, exc: 82 },
  { id: 'asyut',        nameAr: 'أسيوط',           nameEn: 'Asyut',          zone: 'upper',  base: 75,  ret: 40, exc: 85 },
  { id: 'sohag',        nameAr: 'سوهاج',           nameEn: 'Sohag',          zone: 'upper',  base: 78,  ret: 42, exc: 88 },
  { id: 'qena',         nameAr: 'قنا',             nameEn: 'Qena',           zone: 'upper',  base: 80,  ret: 43, exc: 90 },
  { id: 'luxor',        nameAr: 'الأقصر',          nameEn: 'Luxor',          zone: 'upper',  base: 85,  ret: 45, exc: 95 },
  { id: 'aswan',        nameAr: 'أسوان',           nameEn: 'Aswan',          zone: 'upper',  base: 90,  ret: 48, exc: 100 },
  { id: 'red_sea',      nameAr: 'البحر الأحمر',    nameEn: 'Red Sea',        zone: 'remote', base: 100, ret: 55, exc: 115 },
  { id: 'matrouh',      nameAr: 'مطروح',           nameEn: 'Matrouh',        zone: 'remote', base: 100, ret: 55, exc: 115 },
  { id: 'north_sinai',  nameAr: 'شمال سيناء',      nameEn: 'North Sinai',    zone: 'remote', base: 110, ret: 60, exc: 125 },
  { id: 'south_sinai',  nameAr: 'جنوب سيناء',      nameEn: 'South Sinai',    zone: 'remote', base: 115, ret: 63, exc: 130 },
  { id: 'new_valley',   nameAr: 'الوادي الجديد',   nameEn: 'New Valley',     zone: 'remote', base: 120, ret: 65, exc: 135 },
];

const DEFAULT_TIERS = [
  { id: 't1', name: 'Starter',    minOrders: 1,    maxOrders: 100  as number | null, discount: 0  },
  { id: 't2', name: 'Growth',     minOrders: 101,  maxOrders: 300  as number | null, discount: 5  },
  { id: 't3', name: 'Business',   minOrders: 301,  maxOrders: 700  as number | null, discount: 10 },
  { id: 't4', name: 'Premium',    minOrders: 701,  maxOrders: 1500 as number | null, discount: 15 },
  { id: 't5', name: 'Enterprise', minOrders: 1501, maxOrders: null as number | null, discount: 20 },
];

const ZONE_STYLES: Record<string, { label: string; bg: string; text: string }> = {
  cairo:  { label: 'Cairo Zone',   bg: 'bg-green-900/40',  text: 'text-green-400'  },
  delta:  { label: 'Delta Zone',   bg: 'bg-blue-900/40',   text: 'text-blue-400'   },
  upper:  { label: 'Upper Egypt',  bg: 'bg-indigo-900/40', text: 'text-indigo-400' },
  remote: { label: 'Remote',       bg: 'bg-red-900/40',    text: 'text-red-400'    },
};

type GovPrice = { base: number; ret: number; exc: number; active: boolean };
type Tier = { id: string; name: string; minOrders: number; maxOrders: number | null; discount: number };

export default function PricingPage() {
  const [tab, setTab] = useState<'govs' | 'tiers' | 'override'>('govs');
  const [prices, setPrices] = useState<Record<string, GovPrice>>({});
  const [tiers, setTiers] = useState<Tier[]>(DEFAULT_TIERS);
  const [override, setOverride] = useState({ value: 0, active: false });
  const [saved, setSaved] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);

  useEffect(() => {
    try {
      const storedPrices = localStorage.getItem('dls_governorate_prices');
      const storedTiers  = localStorage.getItem('dls_pricing_tiers');
      const storedOvr    = localStorage.getItem('dls_discount_override');
      if (storedPrices) setPrices(JSON.parse(storedPrices));
      if (storedTiers)  setTiers(JSON.parse(storedTiers));
      if (storedOvr)    setOverride(JSON.parse(storedOvr));
      const ts = localStorage.getItem('dls_pricing_saved_at');
      if (ts) setLastSaved(ts);
    } catch {}
  }, []);

  function getPrice(id: string): GovPrice {
    const gov = EGYPT_GOVERNORATES.find(g => g.id === id)!;
    return prices[id] ?? { base: gov.base, ret: gov.ret, exc: gov.exc, active: true };
  }

  function setField(id: string, field: keyof GovPrice, val: number | boolean) {
    setPrices(prev => ({ ...prev, [id]: { ...getPrice(id), [field]: val } }));
  }

  function saveAll() {
    const ts = new Date().toLocaleString('ar-EG');
    localStorage.setItem('dls_governorate_prices', JSON.stringify(prices));
    localStorage.setItem('dls_pricing_tiers', JSON.stringify(tiers));
    localStorage.setItem('dls_discount_override', JSON.stringify(override));
    localStorage.setItem('dls_pricing_saved_at', ts);
    setLastSaved(ts);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const cairoBase = getPrice('cairo').base;
  const activeCount = EGYPT_GOVERNORATES.filter(g => getPrice(g.id).active).length;

  return (
    <div className="min-h-screen p-6" style={{ background: 'var(--background)' }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: 'var(--primary)' }}>
            <Tag size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">Delivery Pricing</h1>
            <p className="text-sm" style={{ color: 'var(--muted)' }}>
              {activeCount} active governorates · EGP · {lastSaved ? `Last saved: ${lastSaved}` : 'Not saved yet'}
            </p>
          </div>
        </div>
        <button
          onClick={saveAll}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-white transition-all"
          style={{ background: saved ? '#16a34a' : 'var(--primary)' }}
        >
          {saved ? <Check size={16} /> : <Save size={16} />}
          {saved ? 'Saved!' : 'Save All'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 p-1 rounded-xl w-fit" style={{ background: 'var(--card)' }}>
        {[
          { key: 'govs',     label: 'Governorates' },
          { key: 'tiers',    label: 'Customer Tiers' },
          { key: 'override', label: 'Discount Override' },
        ].map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as 'govs' | 'tiers' | 'override')}
            className="px-4 py-2 rounded-lg text-sm font-semibold transition-all"
            style={tab === t.key
              ? { background: 'var(--primary)', color: '#fff' }
              : { color: 'var(--muted)' }
            }
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: GOVERNORATES */}
      {tab === 'govs' && (
        <div className="rounded-2xl overflow-hidden border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                  <th className="px-4 py-3 text-left font-semibold text-white">Governorate</th>
                  <th className="px-4 py-3 text-left font-semibold text-white">Zone</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Delivery (EGP)</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Return (EGP)</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Exchange (EGP)</th>
                  <th className="px-4 py-3 text-center font-semibold text-white">Active</th>
                </tr>
              </thead>
              <tbody>
                {EGYPT_GOVERNORATES.map((gov) => {
                  const p = getPrice(gov.id);
                  const z = ZONE_STYLES[gov.zone];
                  return (
                    <tr key={gov.id} style={{ borderBottom: '1px solid var(--border)', opacity: p.active ? 1 : 0.45 }}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-white">{gov.nameEn}</div>
                        <div className="text-xs" dir="rtl" style={{ color: 'var(--muted)' }}>{gov.nameAr}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`text-xs font-bold px-2 py-1 rounded-full ${z.bg} ${z.text}`}>{z.label}</span>
                      </td>
                      {(['base', 'ret', 'exc'] as const).map(field => (
                        <td key={field} className="px-4 py-2.5 text-center">
                          <input
                            type="number"
                            min={0}
                            value={p[field]}
                            onChange={e => setField(gov.id, field, Number(e.target.value))}
                            className="w-20 text-center rounded-lg px-2 py-1.5 text-sm font-mono text-white border"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }}
                          />
                        </td>
                      ))}
                      <td className="px-4 py-2.5 text-center">
                        <button
                          onClick={() => setField(gov.id, 'active', !p.active)}
                          className="w-11 h-6 rounded-full transition-all relative"
                          style={{ background: p.active ? 'var(--primary)' : 'var(--border)' }}
                        >
                          <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${p.active ? 'left-5' : 'left-0.5'}`} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: TIERS */}
      {tab === 'tiers' && (
        <div className="space-y-4">
          <div className="rounded-2xl overflow-hidden border" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
              <h2 className="font-bold text-white text-lg">Volume-Based Pricing Tiers</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
                Cairo base price: <span className="text-white font-mono font-bold">{cairoBase} EGP</span>
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                    <th className="px-4 py-3 text-left font-semibold text-white">#</th>
                    <th className="px-4 py-3 text-left font-semibold text-white">Tier Name</th>
                    <th className="px-4 py-3 text-center font-semibold text-white">Min Orders/month</th>
                    <th className="px-4 py-3 text-center font-semibold text-white">Max Orders/month</th>
                    <th className="px-4 py-3 text-center font-semibold text-white">Discount %</th>
                    <th className="px-4 py-3 text-center font-semibold text-white">Cairo Effective Price</th>
                  </tr>
                </thead>
                <tbody>
                  {tiers.map((tier, i) => {
                    const effective = Math.round(cairoBase * (1 - tier.discount / 100));
                    return (
                      <tr key={tier.id} style={{ borderBottom: '1px solid var(--border)' }}>
                        <td className="px-4 py-3">
                          <span className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: 'var(--primary)' }}>{i + 1}</span>
                        </td>
                        <td className="px-4 py-3">
                          <input type="text" value={tier.name}
                            onChange={e => setTiers(prev => prev.map(t => t.id === tier.id ? { ...t, name: e.target.value } : t))}
                            className="rounded-lg px-3 py-1.5 text-sm text-white border w-32"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input type="number" min={0} value={tier.minOrders}
                            onChange={e => setTiers(prev => prev.map(t => t.id === tier.id ? { ...t, minOrders: Number(e.target.value) } : t))}
                            className="w-20 text-center rounded-lg px-2 py-1.5 text-sm font-mono text-white border"
                            style={{ background: 'var(--background)', borderColor: 'var(--border)' }}
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          {tier.maxOrders === null ? (
                            <span className="text-white font-mono font-bold">∞</span>
                          ) : (
                            <input type="number" min={0} value={tier.maxOrders}
                              onChange={e => setTiers(prev => prev.map(t => t.id === tier.id ? { ...t, maxOrders: Number(e.target.value) } : t))}
                              className="w-20 text-center rounded-lg px-2 py-1.5 text-sm font-mono text-white border"
                              style={{ background: 'var(--background)', borderColor: 'var(--border)' }}
                            />
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <input type="number" min={0} max={50} value={tier.discount}
                              onChange={e => setTiers(prev => prev.map(t => t.id === tier.id ? { ...t, discount: Number(e.target.value) } : t))}
                              className="w-16 text-center rounded-lg px-2 py-1.5 text-sm font-mono text-white border"
                              style={{ background: 'var(--background)', borderColor: 'var(--border)' }}
                            />
                            <span style={{ color: 'var(--muted)' }}>%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-mono font-bold text-green-400">{effective} EGP</span>
                          {tier.discount > 0 && <span className="text-xs ml-1 text-green-600">(-{tier.discount}%)</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: OVERRIDE */}
      {tab === 'override' && (
        <div className="max-w-2xl space-y-5">
          {/* Override Card */}
          <div className="rounded-2xl border p-6 space-y-5" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <div>
              <h2 className="text-lg font-bold text-white">Global Discount Override</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
                Applies a temporary discount on top of all tier discounts across all governorates.
              </p>
            </div>

            {override.value > 30 && override.active && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-indigo-900/30 border border-indigo-700">
                <AlertTriangle size={16} className="text-indigo-400 shrink-0" />
                <p className="text-sm text-indigo-300 font-medium">⚠️ High discount applied — this will significantly reduce revenue.</p>
              </div>
            )}

            <div className="flex items-center gap-6">
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: 'var(--muted)' }}>OVERRIDE DISCOUNT %</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number" min={0} max={100} value={override.value}
                    onChange={e => setOverride(prev => ({ ...prev, value: Number(e.target.value) }))}
                    className="w-24 text-center rounded-xl px-3 py-2 text-2xl font-black text-white border"
                    style={{ background: 'var(--background)', borderColor: 'var(--border)' }}
                  />
                  <span className="text-2xl font-black text-white">%</span>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold mb-1 block" style={{ color: 'var(--muted)' }}>STATUS</label>
                <button
                  onClick={() => setOverride(prev => ({ ...prev, active: !prev.active }))}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm transition-all border"
                  style={override.active
                    ? { background: '#16a34a20', color: '#4ade80', borderColor: '#16a34a' }
                    : { background: 'var(--background)', color: 'var(--muted)', borderColor: 'var(--border)' }
                  }
                >
                  <span className={`w-2 h-2 rounded-full ${override.active ? 'bg-green-400' : 'bg-gray-500'}`} />
                  {override.active ? 'Active' : 'Inactive'}
                </button>
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="rounded-2xl border overflow-hidden" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>
            <div className="px-5 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-bold text-white">Live Preview — Business Tier (10%) + Override</h3>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ background: 'var(--background)', borderBottom: '1px solid var(--border)' }}>
                  <th className="px-4 py-3 text-left text-white font-semibold">Zone</th>
                  <th className="px-4 py-3 text-center text-white font-semibold">Base</th>
                  <th className="px-4 py-3 text-center text-white font-semibold">After Tier (10%)</th>
                  <th className="px-4 py-3 text-center text-white font-semibold">After Override</th>
                  <th className="px-4 py-3 text-center text-white font-semibold">Final Price</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { zone: 'cairo',  label: 'Cairo Zone',  govId: 'cairo'      },
                  { zone: 'delta',  label: 'Delta Zone',  govId: 'alexandria' },
                  { zone: 'upper',  label: 'Upper Egypt', govId: 'asyut'      },
                  { zone: 'remote', label: 'Remote',      govId: 'red_sea'    },
                ].map(row => {
                  const base = getPrice(row.govId).base;
                  const afterTier = Math.round(base * 0.90);
                  const afterOvr = override.active ? Math.round(afterTier * (1 - override.value / 100)) : afterTier;
                  const z = ZONE_STYLES[row.zone];
                  return (
                    <tr key={row.zone} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-bold px-2 py-1 rounded-full ${z.bg} ${z.text}`}>{row.label}</span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-white">{base} EGP</td>
                      <td className="px-4 py-3 text-center font-mono text-blue-400">{afterTier} EGP</td>
                      <td className="px-4 py-3 text-center font-mono text-indigo-400">{override.active ? `${afterTier} → ${afterOvr}` : '—'}</td>
                      <td className="px-4 py-3 text-center font-mono font-black text-green-400 text-base">{afterOvr} EGP</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}