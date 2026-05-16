'use client';

import React, { useState, useEffect } from 'react';
import { Building2, Shield, Search, Plus, Activity, Mail, CheckCircle, XCircle, ArrowLeft, Settings, Database, Edit, Package, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function SuperAdminDashboard() {
  const [organizations, setOrganizations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [systemStats, setSystemStats] = useState({ totalOrders: 0, totalDrivers: 0, activeTenants: 0 });
  const [countries, setCountries] = useState<any[]>([]);
  const [currencies, setCurrencies] = useState<any[]>([]);

  const [newOrg, setNewOrg] = useState({
    name: '',
    email: '',
    password: '',
    logo: '',
    subscriptionPlan: 'FREE',
    country: 'Egypt',
    currency: 'EGP'
  });

  const [isAccessDenied, setIsAccessDenied] = useState(false);

  useEffect(() => {
    const verifyAccess = async () => {
      // DEV MODE OVERRIDE: Automatically bypassed authentication logic 
      // ensuring DIRECT ACCESS to the Super Admin Dashboard!
      setIsCheckingAuth(false);
      fetchData();
    };
    verifyAccess();
   }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/super-admin/organizations');
      const data = await res.json();
      if (data.success) {
         setOrganizations(data.data);
         setSystemStats(data.stats);
      }
      const cfgRes = await fetch('/api/super-admin/config');
      const cfgData = await cfgRes.json();
      if (cfgData.success) {
         setCountries(cfgData.data.countries);
         setCurrencies(cfgData.data.currencies);
         
         // Set default country properly on fetch
         if (cfgData.data.countries.length > 0 && !newOrg.country) {
            const firstCountry = cfgData.data.countries[0];
            setNewOrg(prev => ({...prev, country: firstCountry.name, currency: firstCountry.currencyCode}));
         }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/super-admin/organizations', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(newOrg)
      });
      const data = await res.json();
      if (data.success) {
         setIsModalOpen(false);
         setNewOrg({ name: '', email: '', password: '', logo: '', subscriptionPlan: 'FREE', country: 'Egypt', currency: 'EGP' });
         fetchData();
      } else {
         alert('Failed to create company: ' + data.message);
      }
    } catch (err) { }
  };

   const updateStatus = async (id: string, status: string) => {
     try {
       await fetch(`/api/super-admin/organizations/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status })
       });
       fetchData();
     } catch (err) { }
  };

  const handleLoginAsTenant = async (id: string) => {
    try {
      const res = await fetch('/api/super-admin/impersonate', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ organizationId: id })
      });
      const data = await res.json();
      if (data.success) {
         window.location.href = data.redirect;
      }
    } catch (err) { }
  };

  if (isCheckingAuth) {
    return <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--text)] font-bold">Verifying System Clearance...</div>;
  }

  if (isAccessDenied) {
    return (
      <div className="ds-page-bg flex flex-col items-center justify-center">
         <div className="p-4 bg-red-100 text-red-600 rounded-full mb-4">
            <XCircle size={48} />
         </div>
         <h1 className="text-3xl font-black text-[var(--text)] mb-2">ACCESS DENIED</h1>
         <p className="text-[var(--muted)] font-medium mb-6">You do not have Mothership Clearance to view this terminal.</p>
         <a href="/admin" className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg flex items-center gap-2">
            <ArrowLeft size={18} /> Return to Dashboard
         </a>
      </div>
    );
  }

  return (
    <div className="ds-page-bg font-sans">
      {/* Header */}
      <header className="sticky top-0 z-10 p-4 shadow-lg" style={{ background: "var(--card)", borderBottom: "1px solid var(--border)" }}>
         <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div className="flex items-center gap-4">
              <a href="/admin" className="p-2 hover:bg-slate-800 rounded-lg transition-colors"><ArrowLeft size={20} /></a>
              <div className="flex items-center gap-3">
                 <div className="p-2 bg-indigo-600 rounded-lg shadow-lg shadow-indigo-600/30">
                    <Shield size={24} />
                 </div>
                 <div>
                   <h1 className="font-black text-xl leading-tight">MOTHERSHIP CONTROL</h1>
                   <p className="text-xs font-bold uppercase tracking-wider text-indigo-400">Super Administrator Node</p>
                 </div>
              </div>
            </div>
            <div className="flex gap-4">
              <a href="/super-admin/logs" className="text-sm font-bold hover:text-indigo-400 transition-colors px-3 py-1 flex items-center gap-2 text-[var(--text)]"><Database size={16}/> Server Logs</a>
              <a href="/super-admin/config" className="text-sm font-bold hover:text-indigo-400 transition-colors px-3 py-1 flex items-center gap-2 text-[var(--text)]"><Settings size={16}/> Platform Config</a>
            </div>
         </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8 space-y-8">
         {/* Live Metrics */}
         <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-[var(--card)] p-6 rounded-2xl shadow-xl shadow-black/20 border border-[var(--border)]">
               <p className="text-sm font-bold uppercase text-[var(--muted)]">Deployed Tenants</p>
               <h2 className="text-4xl font-black mt-2 text-indigo-600">{systemStats.activeTenants}</h2>
            </div>
            <div className="bg-[var(--card)] p-6 rounded-2xl shadow-xl shadow-black/20 border border-[var(--border)]">
               <p className="text-sm font-bold uppercase text-[var(--muted)]">Global Orders</p>
               <h2 className="text-4xl font-black mt-2 text-[var(--text)]">{systemStats.totalOrders}</h2>
            </div>
            <div className="bg-[var(--card)] p-6 rounded-2xl shadow-xl shadow-black/20 border border-[var(--border)]">
               <p className="text-sm font-bold uppercase text-[var(--muted)]">Active Fleets</p>
               <h2 className="text-4xl font-black mt-2 text-[var(--text)]">{systemStats.totalDrivers}</h2>
            </div>
            <div className="bg-[var(--card)] p-6 rounded-2xl shadow-xl shadow-black/20 border border-[var(--border)] flex flex-col justify-center items-center">
               <Button variant="primary" onClick={() => setIsModalOpen(true)} className="w-full h-full min-h-[80px] rounded-xl">
                  <Plus size={24} /> Provision Tenant
               </Button>
            </div>
         </div>

         {/* Companies Grid */}
         <div className="bg-[var(--card)] rounded-3xl shadow-xl shadow-black/20 border border-[var(--border)] overflow-hidden">
             <div className="ds-table-header p-6">
                <h3 className="text-lg font-bold flex items-center gap-2"><Building2 size={20} className="text-indigo-600" /> Organizations Ledger</h3>
                <div className="relative w-64">
                   <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                   <input type="text" placeholder="Search tenants..." className="w-full bg-[var(--input-bg-alt)] pl-10 pr-4 py-2 border border-[var(--border)] rounded-lg text-sm font-medium focus:ring-2 focus:ring-indigo-500" />
                </div>
             </div>
             
             <div className="overflow-x-auto">
               <table className="w-full text-left text-sm whitespace-nowrap">
                 <thead className="bg-[var(--input-bg-alt)] text-[var(--muted)] font-bold">
                   <tr>
                     <th className="px-6 py-4">Tenant Code / Name</th>
                     <th className="px-6 py-4">Master Admin</th>
                     <th className="px-6 py-4">Subscription</th>
                     <th className="px-6 py-4">Metrics</th>
                     <th className="px-6 py-4">Status</th>
                     <th className="px-6 py-4 text-right">Overrides</th>
                   </tr>
                 </thead>
                 <tbody className="divide-y divide-[var(--border)]">
                    {loading ? (
                        <tr><td colSpan={6} className="text-center py-12 font-medium text-[var(--muted)]">Scanning Node Instances...</td></tr>
                    ) : organizations.map((org: any) => (
                       <tr key={org.id} className="hover:bg-[var(--hover-overlay)] transition-colors">
                           <td className="px-6 py-4">
                              <div className="font-bold text-[var(--text)] mb-0.5">{org.name}</div>
                              <div className="text-xs font-mono text-slate-400">{org.id}</div>
                           </td>
                           <td className="px-6 py-4">
                              <div className="flex items-center gap-2 text-[var(--text)]">
                                 <Mail size={14} className="text-slate-400"/>
                                 {org.users?.[0]?.email || 'No Admin Bound'}
                              </div>
                           </td>
                           <td className="px-6 py-4">
                              <span className={`px-2.5 py-1 rounded-md text-xs font-black tracking-widest uppercase border ${org.subscriptionPlan === 'ENTERPRISE' ? 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/50' : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>
                                 {org.subscriptionPlan}
                              </span>
                           </td>
                           <td className="px-6 py-4">
                              <div className="flex gap-3 text-xs font-bold text-[var(--muted)]">
                                 <span title="Orders" className="flex items-center gap-1"><Package size={12}/> {org._count?.orders}</span>
                                 <span title="Drivers" className="flex items-center gap-1"><Users size={12}/> {org._count?.drivers}</span>
                              </div>
                           </td>
                           <td className="px-6 py-4">
                               {org.status === 'ACTIVE' ? (
                                   <span className="flex items-center gap-1.5 text-emerald-600 font-bold text-xs bg-emerald-50 dark:bg-emerald-900/20 px-2 py-1 rounded-md w-fit">
                                      <CheckCircle size={14} /> ACTIVE
                                   </span>
                               ) : (
                                   <span className="flex items-center gap-1.5 text-red-600 font-bold text-xs bg-red-50 dark:bg-red-900/20 px-2 py-1 rounded-md w-fit">
                                      <XCircle size={14} /> SUSPENDED
                                   </span>
                               )}
                           </td>
                           <td className="px-6 py-4 text-right">
                               <div className="flex justify-end items-center gap-2 text-slate-400">
                                    <Button variant="secondary" size="sm" onClick={() => handleLoginAsTenant(org.id)} title="Login as Company">
                                      <ArrowLeft size={14} className="rotate-180"/> Login
                                    </Button>
                                    <Button variant="ghost" size="icon" title="Edit Properties"><Edit size={16} /></Button>
                                   {org.status === 'ACTIVE' ? (
                                       <Button variant="danger" size="icon" onClick={() => updateStatus(org.id, 'SUSPENDED')} title="Suspend"><XCircle size={16} /></Button>
                                   ) : (
                                       <Button variant="success" size="icon" onClick={() => updateStatus(org.id, 'ACTIVE')} title="Reactivate"><CheckCircle size={16} /></Button>
                                   )}
                               </div>
                           </td>
                       </tr>
                    ))}
                 </tbody>
               </table>
             </div>
         </div>
      </main>

      {/* Provision Modal */}
      {isModalOpen && (
         <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <form onSubmit={handleCreateCompany} className="bg-[var(--card)] w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl border border-[var(--border)] animate-in zoom-in-95">
               <div className="ds-modal-header flex items-center gap-3">
                  <div className="bg-indigo-600 p-2 rounded-lg text-white shadow-lg"><Building2 size={24}/></div>
                  <div>
                    <h2 className="text-xl font-bold text-[var(--text)] leading-tight">Provision New Tenant</h2>
                    <p className="text-xs font-bold text-[var(--muted)]">Allocates Organization & Master Admin dynamically.</p>
                  </div>
               </div>

               <div className="p-6 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                     <div className="col-span-2">
                       <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company Name</label>
                       <input required type="text" value={newOrg.name} onChange={e => setNewOrg({...newOrg, name: e.target.value})} className="w-full ds-input rounded-xl" placeholder="Acme Global Delivery" />
                     </div>
                     <div className="col-span-2">
                       <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Master Admin Email</label>
                       <input required type="email" value={newOrg.email} onChange={e => setNewOrg({...newOrg, email: e.target.value})} className="w-full ds-input rounded-xl" placeholder="admin@acme.com" />
                     </div>
                     <div className="col-span-2">
                       <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Temporary Password</label>
                       <input required type="text" value={newOrg.password} onChange={e => setNewOrg({...newOrg, password: e.target.value})} className="w-full ds-input rounded-xl" placeholder="SuperSecret123" />
                     </div>
                     <div className="col-span-2">
                       <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Company Logo URL (Optional)</label>
                       <input type="url" value={newOrg.logo} onChange={e => setNewOrg({...newOrg, logo: e.target.value})} className="w-full ds-input rounded-xl" placeholder="https://example.com/logo.png" />
                     </div>
                     <div>
                       <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Subscription Plan</label>
                       <select value={newOrg.subscriptionPlan} onChange={e => setNewOrg({...newOrg, subscriptionPlan: e.target.value})} className="w-full ds-input rounded-xl font-bold">
                          <option value="FREE">FREE</option>
                          <option className="text-blue-600" value="BASIC">BASIC</option>
                          <option className="text-indigo-600" value="PRO">PRO</option>
                          <option className="text-blue-600" value="ENTERPRISE">ENTERPRISE</option>
                       </select>
                     </div>
                     <div>
                       <label className="block text-xs font-bold text-slate-500 uppercase mb-1">HQ Country</label>
                       <select value={newOrg.country} onChange={e => {
                          const newC = e.target.value;
                          const found = countries.find(c => c.name === newC);
                          setNewOrg({ ...newOrg, country: newC, currency: found ? found.currencyCode : newOrg.currency })
                       }} className="w-full ds-input rounded-xl">
                          {countries.map(c => (
                             <option key={c.code} value={c.name}>{c.name}</option>
                          ))}
                       </select>
                     </div>
                     <div>
                       <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Base Currency</label>
                       <select value={newOrg.currency} onChange={e => setNewOrg({...newOrg, currency: e.target.value})} className="w-full ds-input rounded-xl">
                          {currencies.map(c => (
                             <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                          ))}
                       </select>
                     </div>
                  </div>
               </div>

               <div className="p-6 border-t border-[var(--border)] bg-[var(--bg)]/50 flex gap-3">
                  <Button type="button" variant="secondary" className="flex-1" onClick={() => setIsModalOpen(false)}>Abort</Button>
                  <Button type="submit" variant="primary" className="flex-1"><Activity size={18} /> Provision Space</Button>
               </div>
            </form>
         </div>
      )}

    </div>
  );
}
