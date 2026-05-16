'use client';

import { useEffect, useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, DollarSign, Package, Truck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type OrdersPerDayItem = {
  date: string;
  totalOrders: number;
  deliveredOrders: number;
};

type EarningsPerDayItem = {
  date: string;
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
  totalProfit: number;
};

type DriverPerformanceItem = {
  driverId: string;
  totalOrders: number;
  deliveredOrders: number;
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
  totalProfit: number;
};

type AdvancedReportResponse = {
  totalOrders: number;
  deliveredOrders: number;
  activeDrivers: number;
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
  totalProfit: number;
  ordersPerDay: OrdersPerDayItem[];
  earningsPerDay: EarningsPerDayItem[];
  driverPerformance: DriverPerformanceItem[];
};

const DEFAULT_DATA: AdvancedReportResponse = {
  totalOrders: 0,
  deliveredOrders: 0,
  activeDrivers: 0,
  totalCOD: 0,
  totalCommission: 0,
  totalDriverEarnings: 0,
  totalProfit: 0,
  ordersPerDay: [],
  earningsPerDay: [],
  driverPerformance: [],
};

function toMajor(amountMinor: number) {
  return Number((amountMinor / 100).toFixed(2));
}

function formatMoney(amountMajor: number) {
  return amountMajor.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDateKey(dateKey: string) {
  const parsed = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateKey;
  }

  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
}

function KpiCard(props: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
  delayClass?: string;
}) {
  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/55 p-5 shadow-[0_10px_30px_rgba(2,6,23,0.35)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-slate-500/80 hover:shadow-[0_24px_50px_rgba(2,6,23,0.55)] ${props.delayClass || ''}`}
    >
      <div className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-gradient-to-br from-white/10 to-transparent blur-xl transition-opacity duration-300 group-hover:opacity-90" />
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300/85">{props.title}</p>
        <span className={`inline-flex rounded-lg p-2.5 ring-1 ring-white/10 ${props.iconBg}`}>{props.icon}</span>
      </div>
      <p className="text-3xl font-black tracking-tight text-white">{props.value}</p>
      <p className="mt-1.5 text-xs text-slate-400">{props.subtitle}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdvancedReportResponse>(DEFAULT_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch('/api/admin/reports/advanced', { cache: 'no-store' });
        const payload = (await response.json()) as
          | (Partial<AdvancedReportResponse> & { message?: string })
          | { success?: boolean; data?: Partial<AdvancedReportResponse>; message?: string };

        const resolvedData: Partial<AdvancedReportResponse> =
          payload && typeof payload === 'object' && 'data' in payload && payload.data
            ? (payload.data as Partial<AdvancedReportResponse>)
            : (payload as Partial<AdvancedReportResponse>);

        if (!response.ok) {
          throw new Error((payload as { message?: string })?.message || `HTTP ${response.status}`);
        }

        if (!mounted) {
          return;
        }

        setData({
          totalOrders: resolvedData.totalOrders ?? 0,
          deliveredOrders: resolvedData.deliveredOrders ?? 0,
          activeDrivers: resolvedData.activeDrivers ?? 0,
          totalCOD: resolvedData.totalCOD ?? 0,
          totalCommission: resolvedData.totalCommission ?? 0,
          totalDriverEarnings: resolvedData.totalDriverEarnings ?? 0,
          totalProfit: resolvedData.totalProfit ?? 0,
          ordersPerDay: resolvedData.ordersPerDay ?? [],
          earningsPerDay: resolvedData.earningsPerDay ?? [],
          driverPerformance: resolvedData.driverPerformance ?? [],
        });
      } catch (fetchError) {
        if (!mounted) {
          return;
        }

        setError(fetchError instanceof Error ? fetchError.message : 'Failed to load analytics dashboard.');
        setData(DEFAULT_DATA);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      mounted = false;
    };
  }, []);

  const ordersChartData = useMemo(
    () =>
      data.ordersPerDay
        .filter((item) => item && item.date)
        .map((item) => ({
          id: item.date,
          date: formatDateKey(item.date),
          totalOrders: item.totalOrders || 0,
          deliveredOrders: item.deliveredOrders || 0,
        })),
    [data.ordersPerDay]
  );

  const earningsChartData = useMemo(
    () =>
      data.earningsPerDay
        .filter((item) => item && item.date)
        .map((item) => ({
          id: item.date,
          date: formatDateKey(item.date),
          cod: toMajor(item.totalCOD || 0),
          commission: toMajor(item.totalCommission || 0),
          driverCost: toMajor(item.totalDriverEarnings || 0),
          profit: toMajor(item.totalProfit || 0),
        })),
    [data.earningsPerDay]
  );

  const topDrivers = useMemo(() => data.driverPerformance.slice(0, 6), [data.driverPerformance]);

  const totalProfitMajor = toMajor(data.totalProfit);
  const totalCodMajor = toMajor(data.totalCOD);
  const totalCommissionMajor = toMajor(data.totalCommission);
  const totalDriverEarningsMajor = toMajor(data.totalDriverEarnings);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050914] px-4 py-7 text-slate-100 md:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-28 top-[-72px] h-80 w-80 rounded-full bg-cyan-500/12 blur-3xl" />
        <div className="absolute right-[-120px] top-20 h-96 w-96 rounded-full bg-violet-500/10 blur-3xl" />
        <div className="absolute bottom-[-140px] left-1/3 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <section className="relative mx-auto w-full max-w-7xl space-y-6">
        <div className="animate-[fadeInUp_0.55s_ease-out] rounded-3xl border border-slate-700/60 bg-gradient-to-r from-slate-900/80 via-slate-900/70 to-slate-800/70 p-6 shadow-[0_20px_45px_rgba(2,6,23,0.5)] backdrop-blur-xl md:p-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-cyan-300">Enterprise Analytics</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-white md:text-[2.05rem]">Operational & Financial Dashboard</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300/90">Real-time performance snapshot powered by orders and transaction flows.</p>
        </div>

        {error ? (
          <div className="animate-[fadeInUp_0.6s_ease-out] rounded-2xl border border-rose-900/40 bg-rose-950/35 px-4 py-3 text-sm text-rose-300 backdrop-blur-sm">{error}</div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            title="Total Orders"
            value={loading ? '...' : data.totalOrders.toLocaleString()}
            subtitle="All recorded orders"
            icon={<Package size={18} className="text-cyan-200" />}
            iconBg="bg-cyan-500/20"
            delayClass="animate-[fadeInUp_0.45s_ease-out]"
          />
          <KpiCard
            title="Delivered Orders"
            value={loading ? '...' : data.deliveredOrders.toLocaleString()}
            subtitle="Completed deliveries"
            icon={<CheckCircle2 size={18} className="text-emerald-200" />}
            iconBg="bg-emerald-500/20"
            delayClass="animate-[fadeInUp_0.55s_ease-out]"
          />
          <KpiCard
            title="Active Drivers"
            value={loading ? '...' : data.activeDrivers.toLocaleString()}
            subtitle="Currently carrying active jobs"
            icon={<Truck size={18} className="text-indigo-200" />}
            iconBg="bg-indigo-500/20"
            delayClass="animate-[fadeInUp_0.65s_ease-out]"
          />
          <KpiCard
            title="Profit"
            value={loading ? '...' : `EGP ${formatMoney(totalProfitMajor)}`}
            subtitle="Commission minus driver earnings"
            icon={<DollarSign size={18} className="text-violet-200" />}
            iconBg="bg-violet-500/20"
            delayClass="animate-[fadeInUp_0.75s_ease-out]"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <div className="animate-[fadeInUp_0.8s_ease-out] rounded-2xl border border-slate-700/70 bg-slate-900/55 p-5 shadow-[0_14px_34px_rgba(2,6,23,0.4)] backdrop-blur-xl transition-all duration-300 hover:border-slate-500/70 hover:shadow-[0_22px_44px_rgba(2,6,23,0.5)] md:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-[0.17em] text-slate-300">Orders Per Day</h2>
              <BarChart3 size={18} className="text-cyan-300" />
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ordersChartData} barGap={8}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.35} />
                  <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '0.75rem',
                      color: '#e2e8f0',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="totalOrders" name="Total Orders" fill="#22d3ee" radius={[8, 8, 0, 0]} animationDuration={700} />
                  <Bar dataKey="deliveredOrders" name="Delivered" fill="#34d399" radius={[8, 8, 0, 0]} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="animate-[fadeInUp_0.9s_ease-out] rounded-2xl border border-slate-700/70 bg-slate-900/55 p-5 shadow-[0_14px_34px_rgba(2,6,23,0.4)] backdrop-blur-xl transition-all duration-300 hover:border-slate-500/70 hover:shadow-[0_22px_44px_rgba(2,6,23,0.5)] md:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-[0.17em] text-slate-300">Earnings Per Day (EGP)</h2>
              <span className="rounded-md bg-slate-800/80 px-2 py-1 text-[10px] font-medium tracking-wide text-slate-300 ring-1 ring-white/5">amountMinor / 100</span>
            </div>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={earningsChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.35} />
                  <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => `EGP ${formatMoney(Number(value) || 0)}`}
                    contentStyle={{
                      background: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '0.75rem',
                      color: '#e2e8f0',
                    }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="commission" name="Commission" stroke="#22d3ee" strokeWidth={2.4} dot={false} animationDuration={700} />
                  <Line type="monotone" dataKey="driverCost" name="Driver Cost" stroke="#f87171" strokeWidth={2.4} dot={false} animationDuration={900} />
                  <Line type="monotone" dataKey="profit" name="Profit" stroke="#34d399" strokeWidth={2.8} dot={false} animationDuration={1100} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="animate-[fadeInUp_1s_ease-out] rounded-2xl border border-slate-700/70 bg-slate-900/55 p-5 shadow-[0_14px_34px_rgba(2,6,23,0.4)] backdrop-blur-xl transition-all duration-300 hover:border-slate-500/70 hover:shadow-[0_22px_44px_rgba(2,6,23,0.5)] md:p-6 xl:col-span-2">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.17em] text-slate-300">Top Driver Performance</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-700/80 text-left text-xs uppercase tracking-[0.17em] text-slate-400">
                    <th className="py-3 pr-3">Driver</th>
                    <th className="py-3 pr-3">Total Orders</th>
                    <th className="py-3 pr-3">Delivered</th>
                    <th className="py-3 pr-3">Profit (EGP)</th>
                    <th className="py-3">Commission (EGP)</th>
                  </tr>
                </thead>
                <tbody>
                  {topDrivers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[var(--muted)]">
                        {loading ? 'Loading drivers...' : 'No driver performance data.'}
                      </td>
                    </tr>
                  ) : (
                    topDrivers.map((driver) => (
                      <tr key={driver.driverId} className="border-b border-slate-800/65 transition-colors duration-200 hover:bg-slate-800/30 last:border-b-0">
                        <td className="py-3 pr-3 font-medium text-slate-100">{driver.driverId}</td>
                        <td className="py-3 pr-3 text-slate-300">{driver.totalOrders}</td>
                        <td className="py-3 pr-3 text-slate-300">{driver.deliveredOrders}</td>
                        <td className="py-3 pr-3 text-emerald-300">{formatMoney(toMajor(driver.totalProfit))}</td>
                        <td className="py-3 text-slate-300">{formatMoney(toMajor(driver.totalCommission))}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="animate-[fadeInUp_1.1s_ease-out] rounded-2xl border border-slate-700/70 bg-slate-900/55 p-5 shadow-[0_14px_34px_rgba(2,6,23,0.4)] backdrop-blur-xl transition-all duration-300 hover:border-slate-500/70 hover:shadow-[0_22px_44px_rgba(2,6,23,0.5)] md:p-6">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.17em] text-slate-300">Financial Summary</h2>
            <div className="space-y-3.5">
              <div className="rounded-xl border border-cyan-400/20 bg-gradient-to-r from-cyan-500/15 to-cyan-400/5 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <p className="text-xs uppercase tracking-[0.12em] text-cyan-200/80">COD</p>
                <p className="mt-1 text-lg font-bold text-cyan-300">EGP {formatMoney(totalCodMajor)}</p>
              </div>
              <div className="rounded-xl border border-emerald-400/20 bg-gradient-to-r from-emerald-500/15 to-emerald-400/5 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <p className="text-xs uppercase tracking-[0.12em] text-emerald-200/80">Commission</p>
                <p className="mt-1 text-lg font-bold text-emerald-300">EGP {formatMoney(totalCommissionMajor)}</p>
              </div>
              <div className="rounded-xl border border-rose-400/20 bg-gradient-to-r from-rose-500/15 to-rose-400/5 px-4 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
                <p className="text-xs uppercase tracking-[0.12em] text-rose-200/80">Driver Cost</p>
                <p className="mt-1 text-lg font-bold text-rose-300">EGP {formatMoney(totalDriverEarningsMajor)}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <style jsx>{`
        @keyframes fadeInUp {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </main>
  );
}
