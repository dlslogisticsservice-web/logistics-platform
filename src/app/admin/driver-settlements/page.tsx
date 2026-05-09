"use client";

import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react';

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-CA', {
   year: 'numeric',
   month: '2-digit',
   day: '2-digit',
   hour: '2-digit',
   minute: '2-digit',
   timeZone: 'UTC',
});

function formatDateTime(value: string) {
   return DATE_TIME_FORMATTER.format(new Date(value));
}

export default function DriverSettlementsPage() {
  const [settlements, setSettlements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSettlements = async () => {
    try {
      const res = await fetch('/api/driver-settlements');
      const data = await res.json();
      if (data.success) {
         setSettlements(data.data);
      } else {
         setError(data.message);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettlements();
  }, []);

  return (
    <div className="space-y-6">
       <div className="flex items-center gap-4 border-b pb-4 border-[var(--border)]">
          <a href="/admin/drivers" className="p-2 bg-[var(--input-bg-alt)] hover:bg-[var(--hover-overlay)] rounded-lg transition-colors text-[var(--text)]"><ArrowLeft size={18} /></a>
          <div>
            <h1 className="text-2xl font-black text-[var(--text)]">Driver Settlements</h1>
            <p className="text-sm font-medium text-[var(--muted)]">Global ledger of securely paid courier payouts and logistics cost allocations.</p>
          </div>
       </div>

       {error && <div className="p-4 bg-rose-100 text-rose-700 rounded-lg flex items-center gap-2"><AlertCircle size={18} /> {error}</div>}

       <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden shadow-xl shadow-slate-200/50 dark:shadow-black/50">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
               <thead className="bg-[var(--bg)]/50 text-[var(--muted)] border-b border-[var(--border)]">
                  <tr>
                     <th className="px-6 py-4 font-semibold">TID</th>
                     <th className="px-6 py-4 font-semibold">Driver Entity</th>
                     <th className="px-6 py-4 font-semibold">Date Settled</th>
                     <th className="px-6 py-4 font-semibold">Total Net COD</th>
                     <th className="px-6 py-4 font-semibold">Company Retained</th>
                     <th className="px-6 py-4 font-semibold text-emerald-600">Paid to Courier (10%)</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {loading ? (
                     <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500 font-medium">Fetching global directory...</td></tr>
                  ) : settlements.length === 0 ? (
                     <tr><td colSpan={6} className="px-6 py-12 text-center text-slate-500 font-medium">No driver settlements process matches.</td></tr>
                  ) : (
                     settlements.map((s) => (
                        <tr key={s.id} className="hover:bg-[var(--hover-overlay)] transition-colors">
                           <td className="px-6 py-4 font-mono font-bold text-slate-500 uppercase">{s.id.substring(0, 8)}</td>
                           <td className="px-6 py-4 font-bold text-slate-800 dark:text-white">{s.driver?.name || 'Unknown Reference'}</td>
                           <td className="px-6 py-4 text-[var(--muted)]">{formatDateTime(s.createdAt)}</td>
                           <td className="px-6 py-4 font-bold text-slate-600">${(s.totalCOD || 0).toLocaleString()}</td>
                           <td className="px-6 py-4 font-bold text-indigo-600">${(s.companyShare || 0).toLocaleString()}</td>
                           <td className="px-6 py-4 font-black text-emerald-600 flex items-center gap-1.5"><CheckCircle2 size={16} /> ${(s.settledAmount || 0).toLocaleString()}</td>
                        </tr>
                     ))
                  )}
               </tbody>
            </table>
          </div>
       </div>
    </div>
  );
}
