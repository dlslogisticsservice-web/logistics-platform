'use client';

import React, { useState, useEffect } from 'react';
import { useTranslation } from '@/components/I18nContext';
import { Users, Plus, Mail, Shield, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function TeamManagementPage() {
  const { t } = useTranslation();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'DRIVER' });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/admin/team');
      const data = await res.json();
      if (data.success) {
        setUsers(data.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/admin/team', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(newUser)
      });
      const data = await res.json();
      if (data.success) {
         setIsModalOpen(false);
         fetchUsers();
         setNewUser({ name: '', email: '', password: '', role: 'DRIVER' });
      } else {
         alert('Error: ' + data.message);
      }
    } catch {}
  };

  const getRoleBadge = (role: string) => {
    switch(role) {
       case 'MERCHANT_ADMIN': return <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded text-xs font-bold">Admin</span>;
       case 'DRIVER': return <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded text-xs font-bold">Driver</span>;
       case 'ACCOUNTANT': return <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded text-xs font-bold">Accountant</span>;
       case 'WAREHOUSE_STAFF': return <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-bold">Warehouse Staff</span>;
       default: return <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-xs font-bold">{role}</span>;
    }
  }

  return (
    <div className="space-y-6">
       <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-black text-[var(--text)] flex items-center gap-2">
               <ShieldCheck size={32} className="text-indigo-600" /> {t('team')}
            </h1>
            <p className="text-[var(--muted)] font-medium">Manage employee access and roles</p>
          </div>
          <Button onClick={() => setIsModalOpen(true)} variant="primary" size="sm">
             <Plus size={16} /> {t('addEmployee')}
          </Button>
       </div>

       <div className="bg-[var(--card)] rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200 overflow-hidden">
         <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 uppercase">
               <tr>
                 <th className="px-6 py-4">Name</th>
                 <th className="px-6 py-4">Role</th>
                 <th className="px-6 py-4">Email</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
               {loading ? (
                  <tr><td colSpan={3} className="text-center py-8">Loading employees...</td></tr>
               ) : (
                  users.map(u => (
                     <tr key={u.id}>
                        <td className="px-6 py-4 font-bold">{u.name}</td>
                        <td className="px-6 py-4">{getRoleBadge(u.role)}</td>
                        <td className="px-6 py-4 text-slate-500 flex items-center gap-2"><Mail size={14}/> {u.email}</td>
                     </tr>
                  ))
               )}
            </tbody>
         </table>
       </div>

       {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
             <form onSubmit={handleCreate} className="bg-white rounded-3xl w-full max-w-md shadow-2xl overflow-hidden p-6 space-y-4">
                <h2 className="text-xl font-black mb-4">Add New Employee</h2>
                
                <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Name</label>
                   <input required type="text" value={newUser.name} onChange={e=>setNewUser({...newUser, name: e.target.value})} className="w-full px-4 py-2 border rounded-xl" />
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email</label>
                   <input required type="email" value={newUser.email} onChange={e=>setNewUser({...newUser, email: e.target.value})} className="w-full px-4 py-2 border rounded-xl" />
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Password</label>
                   <input required type="text" value={newUser.password} onChange={e=>setNewUser({...newUser, password: e.target.value})} className="w-full px-4 py-2 border rounded-xl" />
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Role</label>
                   <select value={newUser.role} onChange={e=>setNewUser({...newUser, role: e.target.value})} className="w-full px-4 py-2 border rounded-xl font-bold">
                      <option value="DRIVER">Driver</option>
                      <option value="ACCOUNTANT">Accountant</option>
                      <option value="WAREHOUSE_STAFF">Warehouse Staff</option>
                      <option value="MERCHANT_ADMIN">Admin</option>
                   </select>
                </div>

                <div className="flex gap-3 pt-4">
                   <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)} className="flex-1">Cancel</Button>
                   <Button type="submit" variant="primary" className="flex-1">Add User</Button>
                </div>
             </form>
          </div>
       )}
    </div>
  );
}
