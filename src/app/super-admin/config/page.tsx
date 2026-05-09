'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Plus, Settings, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function PlatformConfig() {
  const [countries, setCountries] = useState<any[]>([]);
  const [currencies, setCurrencies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [newCountry, setNewCountry] = useState({ name: '', code: '', currencyCode: '' });
  const [newCurrency, setNewCurrency] = useState({ name: '', code: '', symbol: '' });

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/super-admin/config');
      const data = await res.json();
      if (data.success) {
        setCountries(data.data.countries);
        setCurrencies(data.data.currencies);
        if(!newCountry.currencyCode && data.data.currencies.length > 0) {
            setNewCountry(p => ({...p, currencyCode: data.data.currencies[0].code}));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const addCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/super-admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ADD_COUNTRY', ...newCountry })
    });
    setNewCountry({ name: '', code: '', currencyCode: currencies[0]?.code || '' });
    fetchConfig();
  };

  const addCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/super-admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ADD_CURRENCY', ...newCurrency })
    });
    setNewCurrency({ name: '', code: '', symbol: '' });
    fetchConfig();
  };

  const deleteCountry = async (id: string) => {
    await fetch('/api/super-admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_COUNTRY', id })
    });
    fetchConfig();
  };

  const deleteCurrency = async (code: string) => {
    await fetch('/api/super-admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DELETE_CURRENCY', code })
    });
    fetchConfig();
  };

  return (
    <div className="ds-page-bg dark:bg-slate-950 font-sans p-8">
       <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex items-center gap-4 border-b border-[var(--border)] pb-4">
            <a href="/super-admin" className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors"><ArrowLeft size={20} /></a>
            <Settings size={28} className="text-indigo-600" />
            <h1 className="text-2xl font-black text-[var(--text)]">Platform Configuration</h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             {/* Countries */}
             <div className="bg-[var(--card)] rounded-3xl p-6 shadow-xl border border-[var(--border)]">
                <h2 className="text-xl font-bold mb-4">Supported Countries</h2>
                <form onSubmit={addCountry} className="flex gap-2 mb-4">
                   <input required value={newCountry.name} onChange={e=>setNewCountry({...newCountry, name: e.target.value})} placeholder="Name (e.g. Egypt)" className="flex-1 px-3 py-2 border rounded-lg text-sm" />
                   <input required value={newCountry.code} onChange={e=>setNewCountry({...newCountry, code: e.target.value})} placeholder="Code (EG)" className="w-20 px-3 py-2 border rounded-lg text-sm" />
                   <select required value={newCountry.currencyCode} onChange={e=>setNewCountry({...newCountry, currencyCode: e.target.value})} className="w-24 px-3 py-2 border rounded-lg text-sm font-bold">
                       {currencies.map(c => <option key={c.code} value={c.code}>{c.code}</option>)}
                   </select>
                   <Button type="submit" variant="primary" size="icon">
                     <Plus size={18} />
                   </Button>
                </form>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                   {countries.map(c => (
                      <div key={c.id} className="flex justify-between items-center p-3 border rounded-lg">
                         <div>
                            <p className="font-bold">{c.name} <span className="text-xs text-slate-500 ml-2">{c.code}</span></p>
                            <p className="text-xs text-indigo-600 font-bold">Base Currency: {c.currencyCode}</p>
                         </div>
                         <Button variant="danger" size="icon" onClick={()=>deleteCountry(c.id)}><Trash2 size={16} /></Button>
                      </div>
                   ))}
                </div>
             </div>

             {/* Currencies */}
             <div className="bg-[var(--card)] rounded-3xl p-6 shadow-xl border border-[var(--border)]">
                <h2 className="text-xl font-bold mb-4">Supported Currencies</h2>
                <form onSubmit={addCurrency} className="flex gap-2 mb-4">
                   <input required value={newCurrency.name} onChange={e=>setNewCurrency({...newCurrency, name: e.target.value})} placeholder="Name (e.g. US Dollar)" className="flex-1 px-3 py-2 border rounded-lg text-sm" />
                   <input required value={newCurrency.code} onChange={e=>setNewCurrency({...newCurrency, code: e.target.value})} placeholder="Code (USD)" className="w-24 px-3 py-2 border rounded-lg text-sm" />
                   <input required value={newCurrency.symbol} onChange={e=>setNewCurrency({...newCurrency, symbol: e.target.value})} placeholder="Symbol ($)" className="w-20 px-3 py-2 border rounded-lg text-sm font-bold" />
                   <Button type="submit" variant="success" size="icon">
                     <Plus size={18} />
                   </Button>
                </form>

                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                   {currencies.map(c => (
                      <div key={c.code} className="flex justify-between items-center p-3 border rounded-lg">
                         <div>
                            <p className="font-bold">{c.name}</p>
                            <p className="text-xs text-slate-500 font-mono">{c.code} - {c.symbol}</p>
                         </div>
                         <Button variant="danger" size="icon" onClick={()=>deleteCurrency(c.code)}><Trash2 size={16} /></Button>
                      </div>
                   ))}
                </div>
             </div>
          </div>
       </div>
    </div>
  );
}
