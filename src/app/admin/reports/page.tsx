'use client';

import { useEffect, useMemo, useState } from 'react';
import { DollarSign, HandCoins, ReceiptText, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

type FinanceReport = {
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
  totalPending: number;
  totalAvailable: number;
};

type ChartDataPoint = {
  date: string;
  totalCOD: number;
  totalCommission: number;
  totalDriverEarnings: number;
};

type TxType = 'COD' | 'COMMISSION' | 'DRIVER_EARNING';

type RecentTransactionRow = {
  date: string;
  type: TxType;
  amountMajor: number;
  phase: 'PENDING' | 'AVAILABLE';
  reference: 'COD' | 'COMMISSION' | 'DRIVER_EARNING';
};

function toMajorUnits(amountMinor: number) {
  return Number((amountMinor / 100).toFixed(2));
}

function formatMoneyMajor(amountMajor: number) {
  return `EGP ${amountMajor.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatMoneyMinor(amountMinor: number) {
  return formatMoneyMajor(toMajorUnits(amountMinor));
}

function formatDate(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateCompact(dateKey: string) {
  const date = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateKey;

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
  });
}

function percent(value: number, total: number) {
  if (!total) return 0;
  return Number(((value / total) * 100).toFixed(1));
}

function typeLabel(type: TxType) {
  if (type === 'COMMISSION') return 'Commission';
  if (type === 'DRIVER_EARNING') return 'Driver';
  return 'COD';
}

function phaseClass(phase: 'PENDING' | 'AVAILABLE') {
  if (phase === 'AVAILABLE') {
    return 'bg-emerald-500/20 text-emerald-300';
  }
  return 'bg-indigo-500/20 text-indigo-300';
}

function KpiCard(props: {
  icon: React.ReactNode;
  label: string;
  value: string;
  subtitle: string;
  accent: string;
}) {
  return (
    <div className="rounded-xl bg-slate-800 p-6 shadow-md transition-all duration-300 hover:-translate-y-1 hover:shadow-slate-900/40">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{props.label}</span>
        <span className={`inline-flex rounded-lg p-2 ${props.accent}`}>{props.icon}</span>
      </div>
      <div className="text-2xl font-extrabold tracking-tight text-white">{props.value}</div>
      <p className="mt-1 text-xs text-slate-400">{props.subtitle}</p>
    </div>
  );
}

function MiniTrendCard(props: {
  title: string;
  color: string;
  valueMinor: number;
  data: Array<{ date: string; value: number }>;
}) {
  return (
    <div className="rounded-xl bg-slate-800 p-4 shadow-md">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{props.title}</p>
        <p className="text-xs font-bold text-slate-300">{formatMoneyMinor(props.valueMinor)}</p>
      </div>
      <div className="h-20">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={props.data}>
            <Tooltip
              formatter={(value) => formatMoneyMajor(Number(value) || 0)}
              contentStyle={{
                backgroundColor: '#0f172a',
                border: '1px solid #334155',
                borderRadius: '0.75rem',
                color: '#e2e8f0',
              }}
              labelStyle={{ color: '#94a3b8' }}
            />
            <Line type="monotone" dataKey="value" stroke={props.color} strokeWidth={2.5} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function AdminReportsPage() {
  const [report, setReport] = useState<FinanceReport | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [reportRes, chartRes] = await Promise.all([
          fetch('/api/admin/reports/finance'),
          fetch('/api/admin/reports/finance/chart'),
        ]);

        const reportPayload = (await reportRes.json()) as FinanceReport & { message?: string };
        const chartPayload = (await chartRes.json()) as ChartDataPoint[];

        if (!reportRes.ok) {
          setError(reportPayload.message || 'Unable to load finance report.');
          return;
        }

        if (!chartRes.ok || !Array.isArray(chartPayload)) {
          setError('Unable to load chart data.');
          return;
        }

        setReport({
          totalCOD: reportPayload.totalCOD || 0,
          totalCommission: reportPayload.totalCommission || 0,
          totalDriverEarnings: reportPayload.totalDriverEarnings || 0,
          totalPending: reportPayload.totalPending || 0,
          totalAvailable: reportPayload.totalAvailable || 0,
        });
        setChartData(chartPayload);
      } catch (fetchError) {
        console.error('Dashboard load failed:', fetchError);
        setError('Unexpected error while loading dashboard.');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const data = report || {
    totalCOD: 0,
    totalCommission: 0,
    totalDriverEarnings: 0,
    totalPending: 0,
    totalAvailable: 0,
  };

  const netProfitMinor = data.totalCommission - data.totalDriverEarnings;

  const lineSeries = useMemo(
    () =>
      chartData
        .filter((item) => item && item.date)
        .map((item) => ({
          id: item.date,
          date: formatDateCompact(item.date),
          fullDate: formatDate(item.date),
          totalCOD: toMajorUnits(item.totalCOD || 0),
          totalCommission: toMajorUnits(item.totalCommission || 0),
          totalDriverEarnings: toMajorUnits(item.totalDriverEarnings || 0),
        })),
    [chartData]
  );

  const codMiniSeries = useMemo(
    () =>
      chartData
        .filter((item) => item && item.date)
        .map((item) => ({ id: item.date, date: formatDateCompact(item.date), value: toMajorUnits(item.totalCOD || 0) })),
    [chartData]
  );

  const commissionMiniSeries = useMemo(
    () =>
      chartData
        .filter((item) => item && item.date)
        .map((item) => ({ id: item.date, date: formatDateCompact(item.date), value: toMajorUnits(item.totalCommission || 0) })),
    [chartData]
  );

  const driverMiniSeries = useMemo(
    () =>
      chartData
        .filter((item) => item && item.date)
        .map((item) => ({ id: item.date, date: formatDateCompact(item.date), value: toMajorUnits(item.totalDriverEarnings || 0) })),
    [chartData]
  );

  const barSeries = useMemo(
    () =>
      chartData
        .filter((item) => item && item.date)
        .map((item) => ({
          id: item.date,
          date: formatDateCompact(item.date),
          earningsPerDay: toMajorUnits((item.totalCommission || 0) - (item.totalDriverEarnings || 0)),
          ordersCount: [item.totalCOD, item.totalCommission, item.totalDriverEarnings].filter((v) => v && v > 0).length,
        })),
    [chartData]
  );

  const areaSeries = useMemo(() => {
    let cumulative = 0;
    return chartData
      .filter((item) => item && item.date)
      .map((item) => {
        cumulative += toMajorUnits((item.totalCommission || 0) - (item.totalDriverEarnings || 0));
        return {
          id: item.date,
          date: formatDateCompact(item.date),
          growth: Number(cumulative.toFixed(2)),
        };
      });
  }, [chartData]);

  const donutData = useMemo(() => {
    const total = data.totalCOD + data.totalCommission + data.totalDriverEarnings;
    return {
      rows: [
        { id: 'cod', name: 'COD', value: percent(data.totalCOD, total), color: '#3b82f6' },
        { id: 'commission', name: 'Commission', value: percent(data.totalCommission, total), color: '#10b981' },
        { id: 'driver', name: 'Driver', value: percent(data.totalDriverEarnings, total), color: '#ef4444' },
      ],
    };
  }, [data.totalCOD, data.totalCommission, data.totalDriverEarnings]);

  const recentTransactions = useMemo<RecentTransactionRow[]>(() => {
    const rows = chartData.flatMap((item) => {
      const out: RecentTransactionRow[] = [];

      if (item.totalCOD > 0) {
        out.push({
          date: item.date,
          type: 'COD',
          amountMajor: toMajorUnits(item.totalCOD),
          phase: 'PENDING',
          reference: 'COD',
        });
      }

      if (item.totalCommission > 0) {
        out.push({
          date: item.date,
          type: 'COMMISSION',
          amountMajor: toMajorUnits(item.totalCommission),
          phase: 'AVAILABLE',
          reference: 'COMMISSION',
        });
      }

      if (item.totalDriverEarnings > 0) {
        out.push({
          date: item.date,
          type: 'DRIVER_EARNING',
          amountMajor: toMajorUnits(item.totalDriverEarnings),
          phase: 'PENDING',
          reference: 'DRIVER_EARNING',
        });
      }

      return out;
    });

    return rows.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  }, [chartData]);

  return (
    <div className="min-h-screen bg-slate-950 p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">Finance Analytics Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Professional overview of COD, revenue, cost, and growth performance.</p>
        </div>

        {loading ? (
          <div className="rounded-xl bg-slate-800 p-6 text-center text-slate-300 shadow-md">Loading dashboard...</div>
        ) : error ? (
          <div className="rounded-xl bg-rose-900/30 p-6 text-center text-rose-300 shadow-md">{error}</div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
              <KpiCard
                icon={<DollarSign className="text-blue-300" size={20} />}
                label="Total COD"
                value={formatMoneyMinor(data.totalCOD)}
                subtitle="Gross COD inflow"
                accent="bg-blue-500/20"
              />
              <KpiCard
                icon={<ReceiptText className="text-emerald-300" size={20} />}
                label="Total Commission"
                value={formatMoneyMinor(data.totalCommission)}
                subtitle="Revenue"
                accent="bg-emerald-500/20"
              />
              <KpiCard
                icon={<HandCoins className="text-rose-300" size={20} />}
                label="Driver Earnings"
                value={formatMoneyMinor(data.totalDriverEarnings)}
                subtitle="Cost"
                accent="bg-rose-500/20"
              />
              <KpiCard
                icon={<TrendingUp className="text-emerald-300" size={20} />}
                label="Net Profit"
                value={formatMoneyMinor(netProfitMinor)}
                subtitle="Commission - Driver"
                accent="bg-emerald-500/20"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="rounded-xl bg-slate-800 p-6 shadow-md">
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Distribution</h3>
                <p className="mb-4 text-xs text-[var(--muted)]">COD vs Commission vs Driver</p>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={donutData.rows} dataKey="value" nameKey="name" innerRadius={70} outerRadius={100} paddingAngle={3}>
                        {donutData.rows.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => `${(Number(value) || 0).toFixed(1)}%`}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem',
                          color: '#e2e8f0',
                        }}
                      />
                      <Legend wrapperStyle={{ color: '#cbd5e1' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl bg-slate-800 p-6 shadow-md xl:col-span-1">
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Main Trend</h3>
                <p className="mb-4 text-xs text-[var(--muted)]">COD, Commission, Driver over time</p>
                <div className="h-[320px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={lineSeries}>
                      <defs>
                        <linearGradient id="lineCOD" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#2563eb" />
                          <stop offset="100%" stopColor="#60a5fa" />
                        </linearGradient>
                        <linearGradient id="lineCommission" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#059669" />
                          <stop offset="100%" stopColor="#34d399" />
                        </linearGradient>
                        <linearGradient id="lineDriver" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#dc2626" />
                          <stop offset="100%" stopColor="#f87171" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem',
                          color: '#e2e8f0',
                        }}
                        formatter={(value) => formatMoneyMajor(Number(value) || 0)}
                        labelFormatter={(value, payload) =>
                          payload && payload[0] && payload[0].payload.fullDate ? payload[0].payload.fullDate : String(value)
                        }
                      />
                      <Legend />
                      <Line type="monotone" dataKey="totalCOD" stroke="url(#lineCOD)" strokeWidth={3} dot={false} name="COD" />
                      <Line
                        type="monotone"
                        dataKey="totalCommission"
                        stroke="url(#lineCommission)"
                        strokeWidth={3}
                        dot={false}
                        name="Commission"
                      />
                      <Line
                        type="monotone"
                        dataKey="totalDriverEarnings"
                        stroke="url(#lineDriver)"
                        strokeWidth={3}
                        dot={false}
                        name="Driver"
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="space-y-6">
                <MiniTrendCard title="COD Trend" color="#3b82f6" valueMinor={data.totalCOD} data={codMiniSeries} />
                <MiniTrendCard
                  title="Commission Trend"
                  color="#10b981"
                  valueMinor={data.totalCommission}
                  data={commissionMiniSeries}
                />
                <MiniTrendCard
                  title="Driver Trend"
                  color="#ef4444"
                  valueMinor={data.totalDriverEarnings}
                  data={driverMiniSeries}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="rounded-xl bg-slate-800 p-6 shadow-md">
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Earnings Per Day</h3>
                <p className="mb-4 text-xs text-[var(--muted)]">Net earnings by date</p>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <Tooltip
                        formatter={(value) => formatMoneyMajor((Number(value) || 0))}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem',
                          color: '#e2e8f0',
                        }}
                      />
                      <Bar dataKey="earningsPerDay" fill="#22c55e" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl bg-slate-800 p-6 shadow-md">
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Orders Count Per Day</h3>
                <p className="mb-4 text-xs text-[var(--muted)]">Derived from active daily finance streams</p>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={barSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <Tooltip
                        formatter={(value) => String(value)}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem',
                          color: '#e2e8f0',
                        }}
                      />
                      <Bar dataKey="ordersCount" fill="#60a5fa" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-xl bg-slate-800 p-6 shadow-md">
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Growth</h3>
                <p className="mb-4 text-xs text-[var(--muted)]">Cumulative net growth</p>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={areaSeries}>
                      <defs>
                        <linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22c55e" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#22c55e" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 12 }} tickLine={false} axisLine={false} />
                      <Tooltip
                        formatter={(value) => formatMoneyMajor((Number(value) || 0))}
                        contentStyle={{
                          backgroundColor: '#0f172a',
                          border: '1px solid #334155',
                          borderRadius: '0.75rem',
                          color: '#e2e8f0',
                        }}
                      />
                      <Area type="monotone" dataKey="growth" stroke="#22c55e" strokeWidth={2.5} fill="url(#growthFill)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-800 p-6 shadow-md">
              <h3 className="text-lg font-bold text-white">Recent Transactions</h3>
              <p className="mb-4 text-xs text-slate-400">Latest classified entries from finance streams</p>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-700 text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-slate-400">
                      <th className="px-3 py-3 font-semibold">Date</th>
                      <th className="px-3 py-3 font-semibold">Type</th>
                      <th className="px-3 py-3 font-semibold">Amount</th>
                      <th className="px-3 py-3 font-semibold">Phase</th>
                      <th className="px-3 py-3 font-semibold">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700">
                    {recentTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-8 text-center text-slate-400">
                          No recent transactions available.
                        </td>
                      </tr>
                    ) : (
                      recentTransactions.map((row, idx) => (
                        <tr key={`${row.date}-${row.type}-${idx}`} className="hover:bg-slate-700/30">
                          <td className="px-3 py-3 text-slate-300">{formatDate(row.date)}</td>
                          <td className="px-3 py-3">
                            <span className="inline-flex rounded-full bg-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-200">
                              {typeLabel(row.type)}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-semibold text-white">{formatMoneyMajor(row.amountMajor)}</td>
                          <td className="px-3 py-3">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${phaseClass(row.phase)}`}>
                              {row.phase}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-xs font-semibold tracking-wide text-slate-300">{row.reference}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
