'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Shield, Activity, XCircle, CheckCircle, Database } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function AdminTenantsPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/tenants');
      const data = await res.json();
      
      if (data.success) {
        setTenants(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  const handleNewTenant = async () => {
     const name = prompt("Enter new Organization name:");
     if (!name) return;
     const plan = prompt("Enter subscription plan (e.g., ENTERPRISE, PRO):", "ENTERPRISE");
     
     await fetch('/api/admin/tenants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, subscriptionPlan: plan })
     });
     fetchTenants();
  };

  const handleUpdateLogo = async (id: string) => {
     const logoUrl = prompt("Enter absolute URL to company logo (png/jpg/svg):");
     if (!logoUrl) return;

     await fetch('/api/admin/tenants', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationId: id, logoUrl })
     });
     fetchTenants();
  };

  return (
    <div className="space-y-6 relative animate-in fade-in slide-in-from-bottom-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)] flex items-center gap-2">
              <Shield size={24} className="text-indigo-600" /> Platform Tenants Setup
          </h1>
          <p className="text-slate-500">Super Admin only. Manage registered logistics organizations.</p>
        </div>
        <Button onClick={handleNewTenant} variant="primary" size="sm">
           <Building2 size={16} /> Provision Tenant
        </Button>
      </div>

      <div className="ds-table-container rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-[var(--bg)]/50 text-slate-500 border-b border-[var(--border)]">
              <tr>
                <th className="px-6 py-4 font-semibold">Organization Name</th>
                <th className="px-6 py-4 font-semibold">Users</th>
                <th className="px-6 py-4 font-semibold">Plan</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[var(--muted)]">Loading organizations...</td>
                </tr>
              ) : tenants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[var(--muted)]">No organizations found.</td>
                </tr>
              ) : (
                tenants.map(t => (
                  <tr key={t.id} className="hover:bg-[var(--hover-overlay)] transition-colors">
                    <td className="px-6 py-4 font-bold text-[var(--text)] flex items-center gap-3">
                       {t.logo ? (
                          <img src={t.logo} alt="Logo" className="w-8 h-8 rounded-full object-cover border border-slate-200 shadow-sm" />
                       ) : (
                          <Building2 size={16} className="text-slate-400"/>
                       )}
                       {t.name}
                    </td>
                    <td className="px-6 py-4 text-[var(--muted)]">{t.users?.length || 0}</td>
                    <td className="px-6 py-4">
                       <span className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400 px-3 py-1 rounded-full text-xs font-bold font-mono">
                         {t.subscriptionPlan}
                       </span>
                    </td>
                    <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold ${t.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                            {t.status}
                        </span>
                    </td>
                    <td className="px-6 py-4 flex gap-2">
                       <Button variant="ghost" size="sm" onClick={() => handleUpdateLogo(t.id)}>Set Logo</Button>
                       <Button variant="danger" size="sm">Suspend</Button>
                    </td>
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
