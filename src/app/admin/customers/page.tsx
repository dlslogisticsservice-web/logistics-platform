'use client';

import React, { useEffect, useState } from 'react';
import { Users, Phone, MapPin, Database } from 'lucide-react';
import { useBranchContext } from '@/components/admin/BranchContext';
import ExportToolbar from '@/components/admin/ExportToolbar';
import { Button } from '@/components/ui/Button';

export default function AdminCustomersPage() {
  const { selectedBranch } = useBranchContext();
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/customers`);
      const data = await res.json();
      
      if (data.success && data.data) {
        setCustomers(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [selectedBranch]);

  const handleCreateCustomer = async () => {
     const name = prompt("Enter customer full name:");
     if (!name) return;
     const phone = prompt("Enter phone number:");
     if (!phone) return;
     const address = prompt("Enter home address:");

     try {
       const res = await fetch('/api/admin/customers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, phone, address })
       });
       const data = await res.json();
       if (data.success) {
          fetchCustomers();
       } else {
          alert('Failed: ' + data.message);
       }
     } catch (err) { }
  };

  return (
    <div className="space-y-6 relative animate-in fade-in slide-in-from-bottom-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">Customer Database</h1>
          <p className="text-slate-500">View customer logistics history</p>
        </div>
        <div className="flex gap-2">
           <ExportToolbar data={customers} filename="Customers_Directory" moduleName="Customers" />
           <Button onClick={handleCreateCustomer} variant="primary" size="sm">
              <Users size={16} /> New Customer
           </Button>
        </div>
      </div>

      <div className="ds-table-container rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-[var(--bg)]/50 text-slate-500 border-b border-[var(--border)]">
              <tr>
                <th className="px-6 py-4 font-semibold rounded-tl-2xl">Name</th>
                <th className="px-6 py-4 font-semibold">Phone Number</th>
                <th className="px-6 py-4 font-semibold">Primary Address</th>
                <th className="px-6 py-4 font-semibold">Total Orders</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-[var(--muted)]">Loading directory...</td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-[var(--muted)]">No active customers in this branch.</td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id || c.phone} className="hover:bg-[var(--hover-overlay)] transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-[var(--text)] flex items-center gap-2"><Users size={16} className="text-slate-400"/> {c.name}</div>
                    </td>
                    <td className="px-6 py-4 text-slate-500 flex items-center gap-2"><Phone size={14}/> {c.phone}</td>
                    <td className="px-6 py-4 text-slate-500 truncate max-w-xs"><MapPin size={14} className="inline mr-1"/> {c.address}</td>
                    <td className="px-6 py-4">
                      <span className="bg-slate-100 dark:bg-slate-800 text-[var(--text)] px-3 py-1 rounded-full text-xs font-bold font-mono">
                         {c._count?.orders || 0} Deliveries
                      </span>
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
