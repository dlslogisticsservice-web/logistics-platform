'use client';

import React from 'react';
import { useTranslation } from '@/components/I18nContext';

export default function RecipientsPage() {
  const { t } = useTranslation();

  // Dummy data for recipients
  const recipients = [
    { name: 'John Doe', phone: '+1-555-0123', address: '123 Main St, City, State' },
    { name: 'Jane Smith', phone: '+1-555-0456', address: '456 Oak Ave, Town, State' },
    { name: 'Bob Johnson', phone: '+1-555-0789', address: '789 Pine Rd, Village, State' },
    { name: 'Alice Brown', phone: '+1-555-0321', address: '321 Elm St, Hamlet, State' },
    { name: 'Charlie Wilson', phone: '+1-555-0654', address: '654 Maple Dr, Borough, State' },
  ];

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">{t('recipients')}</h1>
      
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                {t('name')}
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                {t('phone')}
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                {t('address')}
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {recipients.map((recipient) => (
              <tr key={recipient.phone} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {recipient.name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {recipient.phone}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {recipient.address}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}