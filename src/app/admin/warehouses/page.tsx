'use client';

import React, { useState, useMemo } from 'react';
import { useOrg } from '@/context/OrgContext';
import { useTranslation } from '@/components/I18nContext';
import { Plus, Trash2, X, MapPin, Package } from 'lucide-react';

interface Warehouse {
  id: string;
  name: string;
  location: string;
  capacity: number;
  org: string;
}

export default function WarehousesPage() {
  const { selectedOrg } = useOrg();
  const { t } = useTranslation();

  const [warehouses, setWarehouses] = useState<Warehouse[]>([
    {
      id: '1',
      name: 'Main Distribution Center',
      location: 'Cairo Industrial Zone',
      capacity: 5000,
      org: 'Company A'
    },
    {
      id: '2',
      name: 'Alexandria Hub',
      location: 'Alexandria Port Area',
      capacity: 3000,
      org: 'Company B'
    },
    {
      id: '3',
      name: 'Giza Warehouse',
      location: 'Giza Logistics Park',
      capacity: 2500,
      org: 'Company A'
    },
    {
      id: '4',
      name: 'Helwan Storage',
      location: 'Helwan Industrial Complex',
      capacity: 4000,
      org: 'Company B'
    },
    {
      id: '5',
      name: 'Downtown Depot',
      location: 'Cairo Downtown',
      capacity: 1500,
      org: 'Company A'
    }
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    capacity: ''
  });
  const [error, setError] = useState('');

  // Filter warehouses by selected organization
  const filteredWarehouses = useMemo(() => {
    return warehouses.filter(w => w.org === selectedOrg);
  }, [warehouses, selectedOrg]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleAddWarehouse = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!formData.name.trim() || !formData.location.trim() || !formData.capacity.trim()) {
      setError(t('allFieldsRequired'));
      return;
    }

    const capacity = parseInt(formData.capacity);
    if (isNaN(capacity) || capacity <= 0) {
      setError(t('invalidCapacity') || 'Invalid capacity value');
      return;
    }

    // Add new warehouse
    const newWarehouse: Warehouse = {
      id: Date.now().toString(),
      name: formData.name,
      location: formData.location,
      capacity: capacity,
      org: selectedOrg
    };

    setWarehouses([...warehouses, newWarehouse]);
    setFormData({ name: '', location: '', capacity: '' });
    setIsModalOpen(false);
  };

  const handleDeleteWarehouse = (id: string) => {
    if (confirm(t('confirmDelete') || 'Are you sure?')) {
      setWarehouses(warehouses.filter(w => w.id !== id));
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text)]">
            {t('warehouses') || 'Warehouses'}
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            {t('manageWarehouses') || 'Manage warehouse locations and capacity'}
          </p>
        </div>
        <button
          onClick={() => {
            setFormData({ name: '', location: '', capacity: '' });
            setError('');
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-all"
        >
          <Plus size={20} />
          {t('addWarehouse') || 'Add Warehouse'}
        </button>
      </div>

      {/* Warehouses Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredWarehouses.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center py-12 text-center">
            <Package size={48} className="text-[var(--muted)] mb-4" />
            <p className="text-[var(--muted)]">
              {t('noWarehousesFound') || 'No warehouses found'}
            </p>
          </div>
        ) : (
          filteredWarehouses.map(warehouse => (
            <div
              key={warehouse.id}
              className="bg-[var(--card)] rounded-lg shadow-md border border-[var(--border)] p-6 hover:shadow-lg transition-shadow"
            >
              {/* Warehouse Header */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg">
                    <Package size={20} className="text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[var(--text)]">
                      {warehouse.name}
                    </h3>
                    <p className="text-sm text-[var(--muted)] flex items-center gap-1">
                      <MapPin size={14} />
                      {warehouse.location}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteWarehouse(warehouse.id)}
                  className="text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 p-1 rounded transition-colors"
                  title={t('delete') || 'Delete'}
                >
                  <Trash2 size={16} />
                </button>
              </div>

              {/* Capacity Info */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-[var(--text)]">
                    {t('capacity') || 'Capacity'}
                  </span>
                  <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                    {warehouse.capacity.toLocaleString()}
                  </span>
                </div>
                <div className="text-xs text-[var(--muted)]">
                  {t('units') || 'units'}
                </div>
              </div>

              {/* Organization Badge */}
              <div className="mt-4 pt-4 border-t border-[var(--border)]">
                <span className="inline-block bg-slate-100 dark:bg-slate-800 text-[var(--text)] px-3 py-1 rounded-full text-xs font-medium">
                  {warehouse.org}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Warehouse Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card)] rounded-lg shadow-lg max-w-md w-full">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-xl font-bold text-[var(--text)]">
                {t('addWarehouse') || 'Add Warehouse'}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--muted)] hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleAddWarehouse} className="p-6 space-y-4">
              {error && (
                <div className="p-3 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('name') || 'Name'}
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="e.g., Main Distribution Center"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('location') || 'Location'}
                </label>
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleInputChange}
                  placeholder="e.g., Cairo Industrial Zone"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('capacity') || 'Capacity'}
                </label>
                <input
                  type="number"
                  name="capacity"
                  value={formData.capacity}
                  onChange={handleInputChange}
                  placeholder="e.g., 5000"
                  min="1"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="bg-[var(--input-bg-alt)] p-3 rounded-lg">
                <p className="text-xs text-[var(--muted)]">
                  <span className="font-medium">{t('organization') || 'Organization'}:</span> {selectedOrg}
                </p>
              </div>

              {/* Modal Actions */}
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg font-medium hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
                >
                  {t('cancel') || 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors"
                >
                  {t('save') || 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}