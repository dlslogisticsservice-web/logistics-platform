'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, AlertTriangle, Zap, CreditCard, ExternalLink } from 'lucide-react';

// ── Cache ──────────────────────────────────────────────────────────────────────
const CACHE_KEY = 'billing_sub_cache';
const CACHE_TTL = 60_000; // 60 s

function readCache(): SubscriptionData | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { ts, payload } = JSON.parse(raw) as { ts: number; payload: SubscriptionData };
    if (Date.now() - ts > CACHE_TTL) return null;
    return payload;
  } catch {
    return null;
  }
}

function writeCache(payload: SubscriptionData) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), payload }));
  } catch { /* storage full — ignore */ }
}

function clearCache() {
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {
    // ignore storage failures
  }
}

// ── Types ──────────────────────────────────────────────────────────────────────

interface PlanMeta {
  id: string;
  displayName: string;
  priceUsd: number;
  maxOrders: number | null;
  maxDrivers: number | null;
  maxBranches: number | null;
  features: string[];
  available: boolean;
}

interface SubscriptionData {
  tenantId?: string | null;
  plan: string;
  state: string;
  hasStripeCustomer: boolean;
  hasActiveSubscription: boolean;
  limits: { maxOrders: number; maxDrivers: number; maxBranches: number };
  usage: { orders: number; drivers: number; branches: number };
  planMeta: { displayName: string; priceUsd: number; features: string[] };
  availablePlans: PlanMeta[];
}

// ── Skeleton ───────────────────────────────────────────────────────────────────

function Skeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded bg-slate-200 dark:bg-slate-700 ${className}`} />
  );
}

function BillingSkeleton() {
  return (
    <div className="space-y-8 max-w-5xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-10 w-44" />
      </div>
      {/* Usage card */}
      <div className="bg-[var(--card)] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-5">
        <Skeleton className="h-5 w-36" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="space-y-1.5">
            <div className="flex justify-between">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-2 w-full" />
          </div>
        ))}
      </div>
      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-6 space-y-4 bg-[var(--card)]">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-9 w-20" />
            <div className="space-y-2">
              {[1, 2, 3, 4].map((j) => <Skeleton key={j} className="h-4 w-full" />)}
            </div>
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

function UsageBar({ label, current, limit }: { label: string; current: number; limit: number }) {
  const pct = limit > 0 ? Math.min((current / limit) * 100, 100) : 0;
  const warn = pct >= 80;
  const full = pct >= 100;

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span className="text-[var(--muted)]">{label}</span>
        <span className={`font-semibold ${full ? 'text-red-500' : warn ? 'text-indigo-500' : 'text-[var(--text)]'}`}>
          {current.toLocaleString()} / {limit.toLocaleString()}
        </span>
      </div>
      <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${full ? 'bg-red-500' : warn ? 'bg-indigo-500' : 'bg-indigo-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

export default function BillingPage() {
  // Seed from cache immediately — no loading flash on revisit
  const [data, setData] = useState<SubscriptionData | null>(() => readCache());
  const [loading, setLoading] = useState(() => readCache() === null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [upgradeLoading, setUpgradeLoading] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  // Track whether a background refresh is running (so we don't double-fetch)
  const fetchingRef = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('status');
    if (status === 'success' || status === 'processing' || status === 'cancelled') {
      clearCache();
    }
    if (status === 'success') setStatusMsg('Payment successful! Your plan will update as soon as Paymob confirms it.');
    if (status === 'processing') setStatusMsg('Payment submitted. We are waiting for Paymob confirmation.');
    if (status === 'cancelled') setStatusMsg('Checkout cancelled. No charges were made.');

    fetchSubscription();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchSubscription() {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    // Only show the full-page loading state when we have nothing to show
    if (!data) setLoading(true);
    try {
      const res = await fetch('/api/billing/subscription');
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      setData(json.data);
      writeCache(json.data);
      setFetchError(null);
    } catch (e: unknown) {
      // If we have cached data, keep showing it — only surface error on blank state
      if (!data) {
        setFetchError(e instanceof Error ? e.message : 'Failed to load billing info');
      }
    } finally {
      setLoading(false);
      fetchingRef.current = false;
    }
  }

  async function startCheckout(planId: string) {
    if (upgradeLoading) return;

    try {
      setUpgradeLoading(planId);
      const res = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: planId.toLowerCase() }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      window.location.href = json.url;
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to start checkout');
    } finally {
      setUpgradeLoading(null);
    }
  }

  async function handlePortal() {
    try {
      setPortalLoading(true);
      const res = await fetch('/api/billing/portal', { method: 'POST' });
      const json = await res.json();
      if (!json.success) throw new Error(json.message);
      window.location.href = json.url;
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : 'Failed to open billing portal');
    } finally {
      setPortalLoading(false);
    }
  }

  if (loading) return <BillingSkeleton />;

  if (fetchError || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 p-6 text-red-700 dark:text-red-300">
        <AlertTriangle className="w-5 h-5 inline mr-2" />
        {fetchError ?? 'Could not load billing data.'}
      </div>
    );
  }

  const isExpired = data.state === 'EXPIRED';
  const currentPlanId = data.plan;

  return (
    <div className="space-y-8 max-w-5xl">

      {/* Status banner from payment redirect */}
      {statusMsg && (
        <div className={`rounded-xl border p-4 text-sm font-medium ${
          statusMsg.includes('successful')
            ? 'bg-green-50 border-green-200 text-green-800 dark:bg-green-950/30 dark:text-green-300'
            : 'bg-indigo-50 border-indigo-200 text-indigo-800 dark:bg-indigo-950/30 dark:text-indigo-300'
        }`}>
          {statusMsg}
        </div>
      )}

      {/* Expired warning */}
      {isExpired && (
        <div className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/30 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-red-800 dark:text-red-300">Subscription expired</p>
            <p className="text-sm text-red-700 dark:text-red-400 mt-0.5">
              New orders and drivers are blocked. Upgrade to restore access.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[var(--text)]">Billing &amp; Plans</h1>
          <p className="text-[var(--muted)] mt-1">
            Currently on{' '}
            <span className="font-semibold text-[var(--text)]">{data.planMeta.displayName}</span>
            {' \u00b7 '}
            <span className={`font-semibold ${isExpired ? 'text-red-500' : 'text-green-600'}`}>
              {data.state}
            </span>
          </p>
        </div>
        {data.hasActiveSubscription && (
          <button
            onClick={handlePortal}
            disabled={portalLoading}
            className="flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-sm font-medium text-[var(--text)] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <CreditCard className="w-4 h-4" />
            {portalLoading ? 'Opening\u2026' : 'Manage Subscription'}
            <ExternalLink className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Usage */}
      <div className="bg-[var(--card)] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
        <h2 className="font-semibold text-[var(--text)] text-lg">Current Usage</h2>
        <UsageBar label="Orders"   current={data.usage.orders}   limit={data.limits.maxOrders}   />
        <UsageBar label="Drivers"  current={data.usage.drivers}  limit={data.limits.maxDrivers}  />
        <UsageBar label="Branches" current={data.usage.branches} limit={data.limits.maxBranches} />
      </div>

      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {data.availablePlans.map((plan) => {
          const isActive      = plan.id === currentPlanId;
          const isUpgrading   = upgradeLoading === plan.id;
          const isSelectable  = !isActive && plan.id !== 'FREE' && upgradeLoading === null;

          return (
            <div
              key={plan.id}
              onClick={isSelectable ? () => { void startCheckout(plan.id); } : undefined}
              className={`relative rounded-2xl border-2 p-6 flex flex-col bg-[var(--card)] transition-all ${
                plan.id === 'PRO'
                  ? 'border-indigo-500 shadow-lg shadow-indigo-100 dark:shadow-indigo-900/20'
                  : isActive
                  ? 'border-green-500'
                  : 'border-slate-200 dark:border-slate-700'
              } ${isSelectable ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-lg' : ''}`}
            >
              {plan.id === 'PRO' && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-indigo-500 text-white text-xs font-bold rounded-full whitespace-nowrap">
                  Most Popular
                </div>
              )}

              {isActive && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300 text-xs font-bold rounded-full mb-3 self-start">
                  <Check className="w-3 h-3" /> Current Plan
                </div>
              )}

              <div className="flex items-center gap-2 mb-1">
                {plan.id === 'FREE'  && <Zap className="w-5 h-5 text-slate-400"  />}
                {plan.id === 'BASIC' && <Zap className="w-5 h-5 text-cyan-500"   />}
                {plan.id === 'PRO'   && <Zap className="w-5 h-5 text-indigo-500" />}
                <h2 className="text-xl font-bold text-[var(--text)]">{plan.displayName}</h2>
              </div>

              <div className="mb-4">
                <span className="text-3xl font-bold text-[var(--text)]">
                  {plan.priceUsd === 0 ? '$0' : `$${plan.priceUsd}`}
                </span>
                <span className="text-[var(--muted)] text-sm"> / month</span>
              </div>

              <ul className="space-y-2 mb-6 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <Check className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                    <span className="text-[var(--text)]">{f}</span>
                  </li>
                ))}
              </ul>

              {isActive ? (
                <button disabled className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-[var(--muted)] text-sm font-semibold rounded-lg cursor-not-allowed">
                  Current Plan
                </button>
              ) : plan.id === 'FREE' ? (
                <button disabled className="w-full px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-[var(--muted)] text-sm font-semibold rounded-lg cursor-not-allowed">
                  Downgrade
                </button>
              ) : (
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    void startCheckout(plan.id);
                  }}
                  disabled={isUpgrading}
                  className={`w-full px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 ${
                    plan.id === 'PRO'
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-cyan-600 hover:bg-cyan-700 text-white'
                  }`}
                >
                  {isUpgrading ? 'Redirecting\u2026' : `Upgrade to ${plan.displayName}`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-xl p-5">
        <p className="text-blue-800 dark:text-blue-200 text-sm">
          <span className="font-semibold">Secure payments via Paymob.</span>{' '}
          Cancel or change your plan anytime. Limits are updated instantly after payment.
        </p>
      </div>
    </div>
  );
}
