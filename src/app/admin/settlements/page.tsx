"use client";

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';

type SettlementResponse = {
  success: boolean;
  totalSettledMinor: number;
  transactionCount: number;
  message?: string;
};

type SettlementCardProps = {
  title: string;
  description: string;
  inputLabel: string;
  inputPlaceholder: string;
  buttonLabel: string;
  endpoint: string;
  fieldName: 'merchantId' | 'driverId';
  merchantOptions?: Array<{ id: string; name: string }>;
};

function formatMajorUnits(amountMinor: number) {
  return (amountMinor / 100).toFixed(2);
}

function SettlementCard(props: SettlementCardProps) {
  const [entityId, setEntityId] = useState('');
  const [selectedMerchantId, setSelectedMerchantId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<SettlementResponse | null>(null);

  const hasMerchantPicker =
    props.fieldName === 'merchantId' &&
    Array.isArray(props.merchantOptions) &&
    props.merchantOptions.length > 0;

  useEffect(() => {
    if (props.fieldName !== 'merchantId') {
      return;
    }
    if (!selectedMerchantId) {
      return;
    }
    setEntityId(selectedMerchantId);
  }, [props.fieldName, selectedMerchantId]);

  const handleSubmit = async () => {
    const trimmedId = entityId.trim();

    if (!trimmedId) {
      setError(`${props.inputLabel} is required.`);
      setResult(null);
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(props.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          [props.fieldName]: trimmedId,
        }),
      });

      const payload = (await response.json()) as SettlementResponse & { message?: string };

      if (!response.ok || !payload.success) {
        setError(payload.message || 'Unable to process settlement.');
        return;
      }

      setResult(payload);
      setEntityId('');
      setSelectedMerchantId('');
    } catch (submitError) {
      console.error('Settlement request failed:', submitError);
      setError('Unexpected error while processing settlement.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-[var(--card)] p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[var(--text)]">{props.title}</h2>
        <p className="text-sm text-[var(--muted)]">{props.description}</p>
      </div>

      <div className="mt-5 space-y-4">
        {hasMerchantPicker ? (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Merchant
            </label>
            <select
              value={selectedMerchantId}
              onChange={(event) => setSelectedMerchantId(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-[var(--card)] px-4 py-3 text-sm text-slate-900 outline-none transition-colors focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="">Select merchant</option>
              {props.merchantOptions!.map((merchant) => (
                <option key={merchant.id} value={merchant.id}>
                  {merchant.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="space-y-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            {props.inputLabel}
          </label>
          <input
            value={entityId}
            onChange={(event) => setEntityId(event.target.value)}
            placeholder={props.inputPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-[var(--card)] px-4 py-3 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={handleSubmit}
          disabled={loading}
          loading={loading}
        >
          {props.buttonLabel}
        </Button>

        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300">
            {error}
          </div>
        ) : null}

        {result ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
            <p className="font-semibold">Settlement completed successfully.</p>
            <p className="mt-2">Total settled: {formatMajorUnits(result.totalSettledMinor)}</p>
            <p>Transaction count: {result.transactionCount}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function SettlementsPage() {
  const [merchantOptions, setMerchantOptions] = useState<Array<{ id: string; name: string }>>([]);

  useEffect(() => {
    let active = true;

    const loadMerchants = async () => {
      try {
        const response = await fetch('/api/merchants', { cache: 'no-store' });
        const payload = await response.json();
        if (!active || !response.ok || !payload?.success) {
          return;
        }
        const rows = Array.isArray(payload.data) ? payload.data : [];
        setMerchantOptions(
          rows.map((merchant: any) => ({
            id: String(merchant.id),
            name: String(merchant.companyName || merchant.name || merchant.contactName || merchant.id),
          }))
        );
      } catch {
        // Keep existing ID-only flow as fallback when merchant API is unavailable.
      }
    };

    void loadMerchants();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
      <div>
        <h1 className="text-2xl font-bold text-[var(--text)]">Settlements</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Trigger merchant and driver settlements directly from the admin panel.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SettlementCard
          title="Merchant Settlement"
          description="Move pending merchant wallet funds into available balance."
          inputLabel="Merchant ID"
          inputPlaceholder="Enter merchant ID"
          buttonLabel="Settle Merchant"
          endpoint="/api/admin/settlements/merchant"
          fieldName="merchantId"
          merchantOptions={merchantOptions}
        />

        <SettlementCard
          title="Driver Settlement"
          description="Move pending driver wallet funds into available balance."
          inputLabel="Driver ID"
          inputPlaceholder="Enter driver ID"
          buttonLabel="Settle Driver"
          endpoint="/api/admin/settlements/driver"
          fieldName="driverId"
        />
      </div>
    </div>
  );
}
