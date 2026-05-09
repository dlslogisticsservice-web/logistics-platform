'use client';

import React, { useState, useEffect } from 'react';
import { ArrowLeft, Database, AlertCircle, CheckCircle2 } from 'lucide-react';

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

export default function ServerLogsPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/super-admin/logs');
      const data = await res.json();
      if (data.success) {
        setLogs(data.data);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ds-page-bg dark:bg-slate-950 font-sans p-8">
       <div className="max-w-6xl mx-auto space-y-8">
          <div className="flex items-center gap-4 border-b border-[var(--border)] pb-4">
            <a href="/super-admin" className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-colors"><ArrowLeft size={20} /></a>
            <Database size={28} className="text-indigo-600" />
            <h1 className="text-2xl font-black text-[var(--text)]">System Server Logs</h1>
          </div>

          <div className="bg-[var(--card)] rounded-3xl shadow-xl border border-[var(--border)] overflow-hidden">
             <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-slate-100 dark:bg-slate-950 border-b border-[var(--border)]">
                   <tr>
                      <th className="px-6 py-4">Timestamp</th>
                      <th className="px-6 py-4">Action</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4">Tenant Scope</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                   {loading ? (
                      <tr><td colSpan={4} className="text-center py-8">Fetching logs...</td></tr>
                   ) : logs.length === 0 ? (
                      <tr><td colSpan={4} className="text-center py-8 text-[var(--muted)]">No system events logged.</td></tr>
                   ) : logs.map(log => (
                      <tr key={log.id} className="hover:bg-[var(--hover-overlay)]/50">
                         <td className="px-6 py-4 font-mono text-xs text-[var(--muted)]">
                            {formatDateTime(log.timestamp)}
                         </td>
                         <td className="px-6 py-4 font-bold">
                            {log.action}
                         </td>
                         <td className="px-6 py-4">
                            {log.status === 'ERROR' || log.status === 'FAILED' ? (
                               <span className="flex items-center gap-1 text-red-500"><AlertCircle size={14}/> {log.status}</span>
                            ) : (
                               <span className="flex items-center gap-1 text-emerald-500"><CheckCircle2 size={14}/> {log.status}</span>
                            )}
                         </td>
                         <td className="px-6 py-4 text-[var(--muted)]">
                            {log.organization?.name || 'SYSTEM (GLOBAL)'}
                         </td>
                      </tr>
                   ))}
                </tbody>
             </table>
          </div>
       </div>
    </div>
  );
}
