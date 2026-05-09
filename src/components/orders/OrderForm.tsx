'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';

export default function OrderForm() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [merchants, setMerchants] = useState<Array<{ id: string; companyName?: string; name?: string }>>([]);
  const [merchantId, setMerchantId] = useState('');

  useEffect(() => {
    let mounted = true;
    fetch('/api/merchants')
      .then((res) => res.json())
      .then((json) => {
        if (!mounted) return;
        const list = Array.isArray(json?.data) ? json.data : [];
        setMerchants(list);
        if (list.length > 0) {
          setMerchantId(String(list[0]?.id || ''));
        }
      })
      .catch(() => {
        if (!mounted) return;
        setMerchants([]);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    const selectedMerchantId = String(merchantId || '').trim();
    const isMerchantValid = merchants.some((merchant) => String(merchant?.id || '') === selectedMerchantId);

    if (!selectedMerchantId || !isMerchantValid) {
      setLoading(false);
      setMessage('Please select a valid merchant.');
      return;
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          merchantId: selectedMerchantId,
          codAmount: Number(data.codAmount || 0)
        }),
      });

      if (res.ok) {
        setMessage('Order created successfully!');
        (e.target as HTMLFormElement).reset();
      } else {
        setMessage('Failed to create order.');
      }
    } catch (err) {
      setMessage('Error submitting form.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ds-card p-6 rounded-2xl max-w-2xl mx-auto">
      <h2 className="text-xl font-bold mb-4">Create New Order</h2>
      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Merchant *</label>
          <select
            value={merchantId}
            onChange={(e) => setMerchantId(e.target.value)}
            required
            className="w-full p-2 border rounded-lg dark:bg-slate-800"
          >
            <option value="">Select merchant</option>
            {merchants.map((merchant) => (
              <option key={merchant.id} value={merchant.id}>
                {merchant.companyName || merchant.name || merchant.id}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Customer Name *</label>
          <input name="customerName" required className="w-full p-2 border rounded-lg dark:bg-slate-800" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Phone *</label>
          <input name="customerPhone" required className="w-full p-2 border rounded-lg dark:bg-slate-800" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input name="customerEmail" type="email" className="w-full p-2 border rounded-lg dark:bg-slate-800" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">City *</label>
          <input name="city" required className="w-full p-2 border rounded-lg dark:bg-slate-800" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm font-medium mb-1">Delivery Address *</label>
          <textarea name="deliveryAddress" required className="w-full p-2 border rounded-lg dark:bg-slate-800" rows={2} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">COD Amount (EGP)</label>
          <input name="codAmount" type="number" step="0.01" className="w-full p-2 border rounded-lg dark:bg-slate-800" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Product Name *</label>
          <input name="productName" required className="w-full p-2 border rounded-lg dark:bg-slate-800" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Notes</label>
          <input name="notes" className="w-full p-2 border rounded-lg dark:bg-slate-800" />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? 'Creating...' : 'Create Order'}
          </Button>
        </div>
      </form>
      {message && <p className={`mt-4 text-center font-medium ${message.includes('success') ? 'text-emerald-600' : 'text-rose-600'}`}>{message}</p>}
    </div>
  );
}
