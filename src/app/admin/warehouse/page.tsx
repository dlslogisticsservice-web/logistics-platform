'use client';

import React, { useEffect, useState } from 'react';
import { PackageSearch, MapPin, Plus, RotateCw, Activity } from 'lucide-react';
import { useBranchContext } from '@/components/admin/BranchContext';
import ExportToolbar from '@/components/admin/ExportToolbar';
import { Button } from '@/components/ui/Button';
import IncomingShipmentsPanel from '@/components/warehouse/IncomingShipmentsPanel';
import WarehouseActivityFeed from '@/components/warehouse/WarehouseActivityFeed';

export default function AdminWarehousePage() {
  const { selectedBranch } = useBranchContext();
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newWarehouse, setNewWarehouse] = useState({ name: '', location: '' });
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const selectedWarehouse = warehouses.find((warehouse) => warehouse.id === selectedWarehouseId);

  useEffect(() => {
    if (typeof window === 'undefined' || !selectedBranch) {
      return;
    }

    const storageKey = `warehouse:selected:${selectedBranch}`;
    const storedWarehouseId = window.localStorage.getItem(storageKey);

    if (storedWarehouseId && warehouses.some((warehouse) => warehouse.id === storedWarehouseId)) {
      if (storedWarehouseId !== selectedWarehouseId) {
        setSelectedWarehouseId(storedWarehouseId);
      }
      return;
    }

    if (warehouses.length > 0) {
      const fallbackWarehouseId = warehouses[0].id;
      if (fallbackWarehouseId !== selectedWarehouseId) {
        setSelectedWarehouseId(fallbackWarehouseId);
      }
      window.localStorage.setItem(storageKey, fallbackWarehouseId);
      return;
    }

    if (selectedWarehouseId) {
      setSelectedWarehouseId('');
    }
  }, [warehouses, selectedBranch, selectedWarehouseId]);

  useEffect(() => {
    const fetchWarehouses = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/warehouse?branchId=${selectedBranch}`);
        const data = await res.json();
        if (data.success) {
          setWarehouses(data.data);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchWarehouses();
  }, [selectedBranch]);

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch('/api/admin/warehouse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...newWarehouse, branchId: selectedBranch }),
    });
    setIsModalOpen(false);
    setNewWarehouse({ name: '', location: '' });
    // Refetch after create
    const res = await fetch(`/api/admin/warehouse?branchId=${selectedBranch}`);
    const data = await res.json();
    if (data.success) {
      setWarehouses(data.data);
    }
  };

  return (
    <div className="space-y-6 relative animate-in fade-in slide-in-from-bottom-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">Warehouse Management</h1>
          <p className="text-slate-500">Track and manage your fulfillment centers</p>
        </div>
        
        <div className="flex gap-2">
           <ExportToolbar data={warehouses} filename="Warehouses_Export" moduleName="Warehouse" />
           <Button
             variant="primary"
             size="sm"
             onClick={() => setIsModalOpen(true)}
           >
             <Plus size={18} /> New Warehouse
           </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-12 text-center text-[var(--muted)]">
             <RotateCw className="animate-spin mx-auto mb-2" size={24} />
             Loading infrastructure...
          </div>
        ) : warehouses.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-500 bg-[var(--card)] rounded-2xl border border-[var(--border)]">
             No warehouses established in this region yet.
          </div>
        ) : (
          warehouses.map((warehouse) => (
            <button
              key={warehouse.id}
              type="button"
              onClick={() => {
                setSelectedWarehouseId(warehouse.id);
                if (selectedBranch) {
                  window.localStorage.setItem(`warehouse:selected:${selectedBranch}`, warehouse.id);
                }
              }}
              className={`text-left bg-[var(--card)] rounded-2xl p-6 shadow-xl shadow-black/20 border border-[var(--border)] flex flex-col gap-4 transition-all hover:shadow-lg ${selectedWarehouseId === warehouse.id ? 'ring-2 ring-indigo-500' : ''}`}
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center font-bold text-xl uppercase">
                    <Activity size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-[var(--text)] leading-tight">{warehouse.name}</h3>
                    <p className="text-[var(--muted)] text-sm flex items-center gap-1 mt-0.5"><MapPin size={12}/> {warehouse.location || 'No Location'}</p>
                  </div>
                </div>
              </div>

              <div className="mt-2 text-sm text-[var(--muted)]">
                <p className="font-bold">Total Inventory Items: {warehouse.inventory?.length || 0}</p>
              </div>
            </button>
          ))
        )}
      </div>

      {selectedWarehouse && (
        <section className="space-y-6 bg-[var(--card)] rounded-3xl border border-[var(--border)] p-6 md:p-8 shadow-2xl shadow-black/10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[var(--text)]">Warehouse Operations</h2>
              <p className="text-sm text-[var(--muted)] mt-1">{selectedWarehouse.name}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <IncomingShipmentsPanel
              warehouseId={selectedWarehouse.id}
              warehouseName={selectedWarehouse.name}
              branchId={selectedBranch}
              onRefresh={async () => {
                const res = await fetch(`/api/admin/warehouse?branchId=${selectedBranch}`);
                const data = await res.json();
                if (data.success) {
                  setWarehouses(data.data);
                }
              }}
            />
            <WarehouseActivityFeed
              warehouseId={selectedWarehouse.id}
              warehouseName={selectedWarehouse.name}
              limit={15}
              refreshInterval={30000}
            />
          </div>
        </section>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
           <form onSubmit={handleCreateWarehouse} className="bg-[var(--card)] w-full max-w-md rounded-3xl p-6 md:p-8 shadow-2xl border border-[var(--border)] animate-in zoom-in-95">
             <h2 className="text-xl font-bold mb-6 text-[var(--text)]">New Warehouse Facility</h2>
             
             <div className="space-y-4 mb-8">
               <div>
                 <label className="block text-sm font-medium text-[var(--text)] mb-1">Facility Name</label>
                 <input autoFocus required type="text" value={newWarehouse.name} onChange={e => setNewWarehouse({...newWarehouse, name: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:ring-2 focus:ring-indigo-500" placeholder="Central Depot" />
               </div>
               <div>
                 <label className="block text-sm font-medium text-[var(--text)] mb-1">Location / Address</label>
                 <input type="text" value={newWarehouse.location} onChange={e => setNewWarehouse({...newWarehouse, location: e.target.value})} className="w-full px-4 py-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:ring-2 focus:ring-indigo-500" placeholder="123 Logistics Way" />
               </div>
             </div>

             <div className="flex gap-3">
               <Button type="button" variant="secondary" className="flex-1" onClick={() => setIsModalOpen(false)}>Cancel</Button>
               <Button type="submit" variant="primary" className="flex-1">Establish</Button>
             </div>
           </form>
        </div>
      )}
    </div>
  );
}
