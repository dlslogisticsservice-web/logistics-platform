'use client';

import React, { useState, useEffect } from 'react';
import { Briefcase, ArrowLeft, DollarSign, Download, CreditCard, Activity, Box, CheckCircle2 } from 'lucide-react';

const DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
   year: 'numeric',
   month: '2-digit',
   day: '2-digit',
   timeZone: 'UTC',
});

function formatDate(value: string) {
   return DATE_FORMATTER.format(new Date(value));
}

export default function MerchantStatementPage({ params }: { params: Promise<{ id: string }> }) {
   const [merchant, setMerchant] = useState<any>(null);
   const [loading, setLoading] = useState(true);

   // Safely unwrap params
   const [resolvedParams, setResolvedParams] = useState<{ id: string } | null>(null);

   useEffect(() => {
      params.then(p => setResolvedParams(p));
   }, [params]);

   useEffect(() => {
      if (!resolvedParams?.id) return;
      const fetchStatement = async () => {
         try {
            const res = await fetch(`/api/admin/merchants`);
            const data = await res.json();
            if (data.success) {
               const targetMerchant = data.data.find((m: any) => m.id === resolvedParams.id);
               setMerchant(targetMerchant || null);
            }
         } finally {
            setLoading(false);
         }
      };
      fetchStatement();
   }, [resolvedParams]);

   if (loading) {
      return <div className="p-8 font-bold text-[var(--muted)]">Loading merchant statement...</div>;
   }

   if (!merchant) {
      return <div className="p-8 font-bold text-red-500">Merchant not found.</div>;
   }

   const { orders } = merchant;
   const totalOrders = orders.length;
   const totalCOD = orders.reduce((acc: number, curr: any) => acc + (curr.codAmount || 0), 0);

   const deliveredOrders = orders.filter((o: any) => o.status === 'DELIVERED');
   const deliveredCOD = deliveredOrders.reduce((acc: number, curr: any) => acc + (curr.codAmount || 0), 0);
   const companyRevenue = deliveredCOD * 0.10;
   const merchantBalance = deliveredCOD - companyRevenue;

   return (
      <div className="space-y-6">
         <div className="flex items-center justify-between pb-4 border-b border-[var(--border)]">
            <div className="flex items-center gap-4">
               <a href="/admin/merchants" className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors"><ArrowLeft size={20} /></a>
               <div>
                  <h1 className="text-2xl font-black text-[var(--text)] flex items-center gap-2">
                     {merchant.companyName}
                  </h1>
                  <p className="text-[var(--muted)] font-medium">{merchant.contactName} • {merchant.email} • {merchant.phone}</p>
               </div>
            </div>
            <button className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl font-bold text-sm hover:bg-slate-200 dark:hover:bg-slate-700 transition">
               <Download size={16} /> Export Statement
            </button>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-indigo-600 rounded-3xl p-6 text-white shadow-xl shadow-indigo-600/20">
               <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-white/20 rounded-2xl"><Box size={24} /></div>
                  <span className="text-xs font-bold uppercase tracking-widest bg-white/10 px-2 py-1 rounded-lg">All</span>
               </div>
               <p className="text-sm font-medium opacity-80 mb-1">Total COD Created</p>
               <h2 className="text-4xl font-black">${totalCOD.toLocaleString()}</h2>
               <p className="text-xs mt-2 opacity-80">{totalOrders} Total Orders</p>
            </div>
            <div className="bg-emerald-500 rounded-3xl p-6 text-white shadow-xl shadow-emerald-500/20">
               <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-white/20 rounded-2xl"><CheckCircle2 size={24} /></div>
                  <span className="text-xs font-bold uppercase tracking-widest bg-white/10 px-2 py-1 rounded-lg">Delivered</span>
               </div>
               <p className="text-sm font-medium opacity-80 mb-1">Delivered COD</p>
               <h2 className="text-4xl font-black">${deliveredCOD.toLocaleString()}</h2>
               <p className="text-xs mt-2 opacity-80">{deliveredOrders.length} Delivered Orders</p>
            </div>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-xl">
               <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-2xl"><Activity size={24} /></div>
                  <span className="text-xs font-bold uppercase tracking-widest bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg text-[var(--muted)]">10% FEE</span>
               </div>
               <p className="text-sm font-bold text-slate-500 mb-1">Company Revenue</p>
               <h2 className="text-4xl font-black text-indigo-600 dark:text-indigo-400">${companyRevenue.toLocaleString()}</h2>
            </div>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 shadow-xl">
               <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 rounded-2xl"><CreditCard size={24} /></div>
                  <span className="text-xs font-bold uppercase tracking-widest bg-rose-100 text-rose-700 px-2 py-1 rounded-lg">Balance</span>
               </div>
               <p className="text-sm font-bold text-slate-500 mb-1">Merchant Balance</p>
               <h2 className="text-4xl font-black text-slate-800 dark:text-white">${merchantBalance.toLocaleString()}</h2>
            </div>
         </div>

         <div className="bg-[var(--card)] rounded-3xl shadow-xl shadow-slate-200/50 dark:shadow-black/50 border border-[var(--border)] overflow-hidden mt-8">
            <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
               <h3 className="font-bold text-lg flex items-center gap-2"><Activity size={18} className="text-indigo-600" /> Shipment Statement</h3>
            </div>
            <div className="overflow-x-auto">
               <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead className="bg-[var(--bg)] text-[var(--muted)]">
                     <tr>
                        <th className="px-6 py-4 font-semibold">Date</th>
                        <th className="px-6 py-4 font-semibold">Tracking #</th>
                        <th className="px-6 py-4 font-semibold">Customer</th>
                        <th className="px-6 py-4 font-semibold">Status</th>
                        <th className="px-6 py-4 font-semibold">COD Amount</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                     {orders.length === 0 ? (
                        <tr><td colSpan={5} className="py-8 text-center text-[var(--muted)]">No shipments found.</td></tr>
                     ) : orders.map((o: any) => (
                        <tr key={o.id} className="hover:bg-[var(--hover-overlay)]">
                           <td className="px-6 py-4 text-[var(--muted)]">{formatDate(o.createdAt)}</td>
                           <td className="px-6 py-4 font-mono font-bold text-indigo-600">{o.trackingId}</td>
                           <td className="px-6 py-4 font-semibold">{o.customerName}</td>
                           <td className="px-6 py-4">
                              <span className={`px-2 py-1 text-xs font-bold rounded-lg ${o.status === 'DELIVERED' ? 'bg-emerald-100 text-emerald-700' : 'bg-indigo-100 text-indigo-700'}`}>{o.status}</span>
                           </td>
                           <td className="px-6 py-4 font-bold text-slate-800 dark:text-slate-200">${(o.codAmount || 0).toLocaleString()}</td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
         </div>

      </div>
   );
}
