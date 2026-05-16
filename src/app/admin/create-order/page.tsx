'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

type MerchantRow = {
  id: string;
  companyName?: string;
  name?: string;
  contactName?: string;
};

type CreateOrderResponse = {
  success: boolean;
  message?: string;
  match?: { id: string; trackingId?: string };
  data?: { id: string; trackingId?: string };
};

export default function AdminCreateOrderPage() {
  const [merchants, setMerchants] = useState<MerchantRow[]>([]);
  const [merchantId, setMerchantId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [shipmentType, setShipmentType] = useState('STANDARD');
  const [brandName, setBrandName] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [notes, setNotes] = useState('');
  const [cod, setCod] = useState('0');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');

  const [loadingMerchant, setLoadingMerchant] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadMerchants = async () => {
      try {
        setLoadingMerchant(true);
        // Use the same tenant-scoped merchant source used by Merchant Management.
        const response = await fetch('/api/merchants', { cache: 'no-store' });
        const payload = await response.json();

        if (!response.ok || !payload?.success) {
          throw new Error(payload?.message || 'Failed to load merchants.');
        }

        const merchants = Array.isArray(payload?.data) ? (payload.data as MerchantRow[]) : [];

        if (!mounted) {
          return;
        }

        setMerchants(merchants);
        setMerchantId((prev) => {
          if (prev && merchants.some((merchant) => merchant.id === prev)) {
            return prev;
          }
          return merchants[0]?.id || '';
        });
      } catch (fetchError) {
        if (!mounted) {
          return;
        }

        setError(fetchError instanceof Error ? fetchError.message : 'Failed to load merchants.');
      } finally {
        if (mounted) {
          setLoadingMerchant(false);
        }
      }
    };

    loadMerchants();

    return () => {
      mounted = false;
    };
  }, []);

  const canSubmit = useMemo(() => {
    const hasValidCoordinates =
      (lat.trim() === '' && lng.trim() === '') ||
      (lat.trim() !== '' && lng.trim() !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)));

    return (
      !submitting &&
      !loadingMerchant &&
      !!merchantId &&
      customerName.trim().length >= 2 &&
      phone.replace(/\D/g, '').length >= 8 &&
      address.trim().length >= 5 &&
      brandName.trim().length >= 2 &&
      city.trim().length >= 2 &&
      area.trim().length >= 2 &&
      shipmentType.trim().length > 0 &&
      Number.isFinite(Number(cod)) &&
      Number(cod) >= 0 &&
      hasValidCoordinates
    );
  }, [address, area, brandName, city, cod, customerName, lat, lng, loadingMerchant, merchantId, phone, shipmentType, submitting]);

  const locationLabel = useMemo(() => {
    if (!lat.trim() || !lng.trim()) {
      return 'No location selected';
    }

    const latNum = Number(lat);
    const lngNum = Number(lng);

    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
      return 'Invalid location values';
    }

    return `${latNum.toFixed(6)}, ${lngNum.toFixed(6)}`;
  }, [lat, lng]);

  const detectLocation = async () => {
    setError(null);

    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLat(position.coords.latitude.toFixed(6));
        setLng(position.coords.longitude.toFixed(6));
      },
      (geoError) => {
        setError(geoError.message || 'Unable to detect location.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const buildOrderNotes = () => {
    const parts = [
      `Shipment Type: ${shipmentType.trim()}`,
      `Brand Name: ${brandName.trim()}`,
      `City: ${city.trim()}`,
      `Area: ${area.trim()}`,
    ];

    if (notes.trim()) {
      parts.push(`Notes: ${notes.trim()}`);
    }

    if (lat.trim() && lng.trim()) {
      parts.push(`Location: ${lat.trim()}, ${lng.trim()}`);
    }

    return parts.join(' | ');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!merchantId) {
      setError('No merchant available. Please create a merchant first.');
      return;
    }

    if (customerName.trim().length < 2) {
      setError('Customer name is required.');
      return;
    }

    if (phone.replace(/\D/g, '').length < 8) {
      setError('Please enter a valid customer phone number.');
      return;
    }

    if (address.trim().length < 5) {
      setError('Address is required.');
      return;
    }

    if (brandName.trim().length < 2) {
      setError('Brand name is required.');
      return;
    }

    if (city.trim().length < 2) {
      setError('City is required.');
      return;
    }

    if (area.trim().length < 2) {
      setError('Area is required.');
      return;
    }

    if (!shipmentType.trim()) {
      setError('Shipment type is required.');
      return;
    }

    if (!Number.isFinite(Number(cod)) || Number(cod) < 0) {
      setError('COD must be a valid non-negative number.');
      return;
    }

    if ((lat.trim() && !lng.trim()) || (!lat.trim() && lng.trim())) {
      setError('Please provide both latitude and longitude, or leave both empty.');
      return;
    }

    if ((lat.trim() && !Number.isFinite(Number(lat))) || (lng.trim() && !Number.isFinite(Number(lng)))) {
      setError('Latitude and longitude must be valid numbers.');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          merchantId,
          customerName: customerName.trim(),
          customerPhone: phone.trim(),
          address: `${address.trim()}, ${area.trim()}, ${city.trim()}`,
          lat: lat.trim() === '' ? undefined : Number(lat),
          lng: lng.trim() === '' ? undefined : Number(lng),
          codAmount: cod.trim() === '' ? 0 : Number(cod),
          notes: buildOrderNotes(),
        }),
      });

      const payload = (await response.json()) as CreateOrderResponse;

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || 'Failed to create order.');
      }

      const created = payload.match || payload.data;
      setSuccess(
        created?.trackingId
          ? `Order created successfully. Tracking: ${created.trackingId}`
          : created?.id
            ? `Order created successfully. ID: ${created.id}`
            : 'Order created successfully.'
      );

      setCustomerName('');
      setPhone('');
      setAddress('');
      setShipmentType('STANDARD');
      setBrandName('');
      setCity('');
      setArea('');
      setNotes('');
      setCod('0');
      setLat('');
      setLng('');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to create order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="ds-page-bg px-4 py-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:px-6">
      <section className="mx-auto w-full max-w-2xl">
        <div className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 md:p-6">
          <h1 className="text-2xl font-bold tracking-tight">Create Order</h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Enter shipment details and submit to create a new order.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
              Required: Customer Name, Phone, Address, Shipment Type, Brand Name, City, Area, COD
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium">Merchant</label>
                <select
                  value={merchantId}
                  onChange={(e) => setMerchantId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                >
                  {merchants.length === 0 ? (
                    <option value="" disabled>
                      No merchants available
                    </option>
                  ) : (
                    merchants.map((merchant) => (
                      <option key={merchant.id} value={merchant.id}>
                        {merchant.companyName || merchant.name || merchant.contactName || merchant.id}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium">Customer Name</label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Ahmed Mostafa"
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +20 10 1234 5678"
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Shipment Type</label>
                <select
                  value={shipmentType}
                  onChange={(e) => setShipmentType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                >
                  <option value="STANDARD">Standard</option>
                  <option value="EXPRESS">Express</option>
                  <option value="SAME_DAY">Same Day</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Brand Name</label>
                <input
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Nile Store"
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">COD</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cod}
                  onChange={(e) => setCod(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">City</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Cairo"
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">Area</label>
                <input
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. Nasr City"
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium">Address</label>
                <textarea
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street, building, area, city"
                  rows={3}
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-sm font-medium">Notes (Optional)</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Delivery instructions, landmark, fragile handling..."
                  rows={2}
                  className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="md:col-span-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold">Location Picker (Optional)</h3>
                  <button
                    type="button"
                    onClick={detectLocation}
                    className="rounded-lg border border-cyan-300 bg-cyan-50 px-3 py-1.5 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-100 dark:border-cyan-900/40 dark:bg-cyan-950/20 dark:text-cyan-300"
                  >
                    Use Current Location
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">Latitude</label>
                    <input
                      type="number"
                      step="any"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      placeholder="e.g. 30.0444"
                      className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">Longitude</label>
                    <input
                      type="number"
                      step="any"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      placeholder="e.g. 31.2357"
                      className="w-full rounded-lg border border-slate-300 bg-[var(--card)] px-3 py-2.5 text-sm outline-none ring-cyan-400 transition focus:ring-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <p className="mt-2 text-xs text-[var(--muted)]">Current location: {locationLabel}</p>
              </div>
            </div>

            {!merchantId && !loadingMerchant ? (
              <div className="rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:border-blue-900/40 dark:bg-blue-950/20 dark:text-blue-300">
                No merchant found for this account. Create a merchant first.
              </div>
            ) : null}

            {error ? (
              <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/20 dark:text-rose-300">
                {error}
              </div>
            ) : null}

            {success ? (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300">
                {success}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center justify-center rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Creating...' : loadingMerchant ? 'Loading merchants...' : 'Create Order'}
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
