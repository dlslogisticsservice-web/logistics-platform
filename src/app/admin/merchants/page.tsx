'use client';

import React, { useState, useMemo } from 'react';
import { useOrg } from '@/context/OrgContext';
import { useTranslation } from '@/components/I18nContext';
import { Plus, Trash2, X } from 'lucide-react';

interface Merchant {
  id: string;
  name: string;
  phone: string;
  address: string;
  org: string;
}

export default function MerchantsPage() {
  const { selectedOrg } = useOrg();
  const { t } = useTranslation();

  const [merchants, setMerchants] = useState<Merchant[]>([
    {
      id: '1',
      name: 'Ahmed Trading Co.',
      phone: '+20 109 000 1123',
      address: '123 Main Street, Cairo',
      org: 'Company A'
    },
    {
      id: '2',
      name: 'Sara Commerce Ltd',
      phone: '+20 102 222 3344',
      address: '456 Market Plaza, Giza',
      org: 'Company B'
    },
    {
      id: '3',
      name: 'Omar Retail Store',
      phone: '+20 101 555 6677',
      address: '789 Shopping Center, Alexandria',
      org: 'Company A'
    },
    {
      id: '4',
      name: 'Noor Wholesale Hub',
      phone: '+20 111 888 9999',
      address: '321 Business District, Cairo',
      org: 'Company B'
    },
    {
      id: '5',
      name: 'Youssef Supply Chain',
      phone: '+20 105 444 5566',
      address: '654 Industrial Zone, Helwan',
      org: 'Company A'
    }
  ]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: ''
  });
  const [error, setError] = useState('');

  // Filter merchants by selected organization
  const filteredMerchants = useMemo(() => {
    return merchants.filter(m => m.org === selectedOrg);
  }, [merchants, selectedOrg]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const createNextMerchantId = (existingMerchants: Merchant[]) => {
    let cursor = existingMerchants.length + 1;
    let candidate = `mer_local_${cursor}`;

    while (existingMerchants.some((merchant) => merchant.id === candidate)) {
      cursor += 1;
      candidate = `mer_local_${cursor}`;
    }

    return candidate;
  };

  const handleAddMerchant = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!formData.name.trim() || !formData.phone.trim() || !formData.address.trim()) {
      setError(t('allFieldsRequired'));
      return;
    }

    // Add new merchant
    setMerchants((prev) => [
      ...prev,
      {
        id: createNextMerchantId(prev),
        name: formData.name,
        phone: formData.phone,
        address: formData.address,
        org: selectedOrg,
      },
    ]);
    setFormData({ name: '', phone: '', address: '' });
    setIsModalOpen(false);
  };

  const handleDeleteMerchant = (id: string) => {
    if (confirm(t('confirmDelete') || 'Are you sure?')) {
      setMerchants(merchants.filter(m => m.id !== id));
    }
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text)]">
            {t('merchants') || 'Merchants'}
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            {t('manageB2BClients') || 'Manage B2B merchant accounts'}
          </p>
        </div>
        <button
          onClick={() => {
            setFormData({ name: '', phone: '', address: '' });
            setError('');
            setIsModalOpen(true);
          }}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg font-medium transition-all"
        >
          <Plus size={20} />
          {t('addMerchant') || 'Add Merchant'}
        </button>
      </div>

      {/* Merchants Table */}
      <div className="bg-[var(--card)] rounded-lg shadow-md border border-[var(--border)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[var(--bg)] border-b border-[var(--border)]">
              <tr>
                <th className="px-6 py-4 text-left font-semibold text-[var(--text)]">
                  {t('name') || 'Name'}
                </th>
                <th className="px-6 py-4 text-left font-semibold text-[var(--text)]">
                  {t('phone') || 'Phone'}
                </th>
                <th className="px-6 py-4 text-left font-semibold text-[var(--text)]">
                  {t('address') || 'Address'}
                </th>
                <th className="px-6 py-4 text-left font-semibold text-[var(--text)]">
                  {t('organization') || 'Organization'}
                </th>
                <th className="px-6 py-4 text-center font-semibold text-[var(--text)]">
                  {t('actions') || 'Actions'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredMerchants.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-[var(--muted)]">
                    {t('noMerchantsFound') || 'No merchants found'}
                  </td>
                </tr>
              ) : (
                filteredMerchants.map((merchant, index) => (
                  <tr key={`${merchant.id}-${index}`} className="hover:bg-[var(--hover-overlay)]/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-[var(--text)]">
                      {merchant.name}
                    </td>
                    <td className="px-6 py-4 text-[var(--muted)]">
                      {merchant.phone}
                    </td>
                    <td className="px-6 py-4 text-[var(--muted)] max-w-xs truncate">
                      {merchant.address}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-block bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 px-3 py-1 rounded-full text-xs font-medium">
                        {merchant.org}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        onClick={() => handleDeleteMerchant(merchant.id)}
                        className="inline-flex items-center gap-1 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 font-medium transition-colors"
                        title={t('delete') || 'Delete'}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Merchant Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[var(--card)] rounded-lg shadow-lg max-w-md w-full">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
              <h2 className="text-xl font-bold text-[var(--text)]">
                {t('addMerchant') || 'Add Merchant'}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--muted)] hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleAddMerchant} className="p-6 space-y-4">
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
                  placeholder="e.g., Ahmed Trading Co."
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('phone') || 'Phone'}
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  placeholder="e.g., +20 109 000 1123"
                  className="w-full px-4 py-2 border border-[var(--border)] rounded-lg bg-[var(--card)] text-[var(--text)] placeholder-[var(--muted)] focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[var(--text)] mb-2">
                  {t('address') || 'Address'}
                </label>
                <input
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  placeholder="e.g., 123 Main Street, Cairo"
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
