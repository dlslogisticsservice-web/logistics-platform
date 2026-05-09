'use client';

import React from 'react';
import { Button } from '@/components/ui/Button';
import { useOrg } from '@/context/OrgContext';
import { useTranslation } from '@/components/I18nContext';
import { Building2, Globe2, Sparkles } from 'lucide-react';

export default function OrganizationsPage() {
  const { selectedOrg, setSelectedOrg, organizations, currentOrgData } = useOrg();
  const { t } = useTranslation();

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text)]">
            {t('organizations') || 'Organizations'}
          </h1>
          <p className="text-sm text-[var(--muted)] mt-1">
            Manage organizational accounts, default country settings, and plan assignments.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {organizations.map(org => (
          <div
            key={org.id}
            className={`rounded-3xl border p-6 shadow-sm transition ${org.name === selectedOrg ? 'border-indigo-500 bg-indigo-50 dark:bg-slate-900/80' : 'border-slate-200 bg-[var(--card)]'}`}
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <p className="text-sm uppercase tracking-[0.2em] font-semibold text-[var(--muted)]">
                  {org.name}
                </p>
                <h2 className="mt-2 text-2xl font-bold text-[var(--text)]">
                  {org.region}
                </h2>
              </div>
              <div className="rounded-2xl bg-slate-100 dark:bg-slate-800 p-3">
                <Sparkles size={24} className="text-indigo-600 dark:text-indigo-300" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                <Globe2 size={18} />
                <p>
                  Default country: <span className="font-semibold text-[var(--text)]">{org.defaultCountry}</span>
                </p>
              </div>
              <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                <Building2 size={18} />
                <p>
                  Currency: <span className="font-semibold text-[var(--text)]">{org.currency}</span>
                </p>
              </div>
              <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-700 text-sm font-semibold text-[var(--text)]">
                  {org.plan.toUpperCase()}
                </span>
                <p>{org.plan === 'pro' ? 'Pro plan includes advanced accounting and pricing workflows.' : 'Free plan has core logistics management.'}</p>
              </div>
            </div>

            <div className="mt-6 flex justify-between items-center gap-4">
              {org.name === selectedOrg ? (
                <div className="px-4 py-2 rounded-full bg-green-100 text-green-800 text-sm font-semibold">
                  Current organization
                </div>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setSelectedOrg(org.name)}
                >
                  Switch to {org.name}
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-3xl bg-slate-50 dark:bg-slate-900 border border-[var(--border)] p-6">
        <h2 className="text-xl font-semibold text-[var(--text)]">Current Selection</h2>
        <p className="text-sm text-[var(--muted)] mt-2">
          You are viewing data for <strong>{currentOrgData.name}</strong>. The current plan is <strong>{currentOrgData.plan.toUpperCase()}</strong> and the selected default country is <strong>{currentOrgData.defaultCountry}</strong>.
        </p>
      </div>
    </div>
  );
}
