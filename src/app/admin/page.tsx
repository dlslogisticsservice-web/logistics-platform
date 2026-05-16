'use client';

import { useEffect, useMemo, useState } from "react";
import { DollarSign, Moon, Package, Store, Sun, Truck } from "lucide-react";
import { useTranslation } from "@/components/I18nContext";
import { getSafeKey } from "@/lib/utils/keys";
import {
  isDeliveredShipmentStatus,
  isPendingDashboardShipmentStatus,
  isTransitDashboardShipmentStatus,
  normalizeShipmentStatus,
  type ShipmentStatus,
} from "@/lib/orders/status";

interface LogisticsOrder {
  id: string;
  trackingId: string;
  customer: string;
  address: string;
  status: ShipmentStatus;
  driverId: string | null;
  driverName: string | null;
  merchantId: string;
  merchantName: string;
  amount: number;
  codCollected: number;
  createdAt: string;
  outsourcedDriverCompany?: string | null;
  driverSettled: boolean;
  merchantSettled: boolean;
}

const ORDERS_STORAGE_KEY = "logistics_demo_orders_v1";
const THEME_STORAGE_KEY = "logistics_admin_theme";
const DAY_LABEL_FORMATTER = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC",
});
const NUMBER_FORMATTER = new Intl.NumberFormat("en-US");

const MOCK_ORDERS: LogisticsOrder[] = [
  {
    id: "ord_1001",
    trackingId: "TRK-1001",
    customer: "Mahmoud Adel",
    address: "Nasr City, Cairo",
    status: "DELIVERED",
    driverId: "drv_1",
    driverName: "Ahmed Hassan",
    merchantId: "mer_1",
    merchantName: "Nile Store",
    amount: 320,
    codCollected: 320,
    createdAt: "2026-04-10T09:00:00.000Z",
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1002",
    trackingId: "TRK-1002",
    customer: "Sara Nabil",
    address: "Dokki, Giza",
    status: "OUT_FOR_DELIVERY",
    driverId: "drv_2",
    driverName: "Ali Mostafa",
    merchantId: "mer_2",
    merchantName: "Fresh Basket",
    amount: 180,
    codCollected: 0,
    createdAt: "2026-04-11T11:00:00.000Z",
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1003",
    trackingId: "TRK-1003",
    customer: "Youssef Tarek",
    address: "Smouha, Alexandria",
    status: "PICKED_UP",
    driverId: "drv_3",
    driverName: "Omar Khaled",
    merchantId: "mer_1",
    merchantName: "Nile Store",
    amount: 450,
    codCollected: 0,
    createdAt: "2026-04-12T08:30:00.000Z",
    outsourcedDriverCompany: "Swift Outsource",
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1004",
    trackingId: "TRK-1004",
    customer: "Mona Fawzy",
    address: "Zayed, Giza",
    status: "PICKUP_REQUESTED",
    driverId: "drv_4",
    driverName: "Kareem Hany",
    merchantId: "mer_3",
    merchantName: "HomePlus",
    amount: 210,
    codCollected: 0,
    createdAt: "2026-04-13T13:00:00.000Z",
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1005",
    trackingId: "TRK-1005",
    customer: "Ibrahim Samir",
    address: "Agouza, Giza",
    status: "DELIVERED",
    driverId: "drv_1",
    driverName: "Ahmed Hassan",
    merchantId: "mer_2",
    merchantName: "Fresh Basket",
    amount: 290,
    codCollected: 290,
    createdAt: "2026-04-14T10:00:00.000Z",
    outsourcedDriverCompany: null,
    driverSettled: true,
    merchantSettled: false,
  },
  {
    id: "ord_1006",
    trackingId: "TRK-1006",
    customer: "Noha Emad",
    address: "Maadi, Cairo",
    status: "CREATED",
    driverId: null,
    driverName: null,
    merchantId: "mer_4",
    merchantName: "TechHive",
    amount: 980,
    codCollected: 0,
    createdAt: "2026-04-15T12:00:00.000Z",
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1007",
    trackingId: "TRK-1007",
    customer: "Hana Salah",
    address: "Heliopolis, Cairo",
    status: "OUT_FOR_DELIVERY",
    driverId: "drv_3",
    driverName: "Omar Khaled",
    merchantId: "mer_3",
    merchantName: "HomePlus",
    amount: 540,
    codCollected: 0,
    createdAt: "2026-04-16T14:00:00.000Z",
    outsourcedDriverCompany: "Swift Outsource",
    driverSettled: false,
    merchantSettled: false,
  },
];

function loadOrders(): LogisticsOrder[] {
  if (typeof window === "undefined") {
    return MOCK_ORDERS;
  }

  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(MOCK_ORDERS));
      return MOCK_ORDERS;
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as LogisticsOrder[];
    }

    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(MOCK_ORDERS));
    return MOCK_ORDERS;
  } catch (error) {
    console.warn("[Dashboard] Failed to read localStorage, fallback to mock data.", error);
    return MOCK_ORDERS;
  }
}

function formatDayLabel(date: Date): string {
  return DAY_LABEL_FORMATTER.format(date);
}

function formatDateUTC(value: string): string {
  return DATE_FORMATTER.format(new Date(value));
}

function formatNumber(value: number): string {
  return NUMBER_FORMATTER.format(value);
}

function mapApiOrderToDashboardOrder(order: any): LogisticsOrder {
  const id = String(order?.id || order?.trackingId || `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const trackingId = String(order?.trackingId || id);
  const amount = Number(order?.codAmount ?? order?.amount ?? 0);

  return {
    id,
    trackingId,
    customer: String(order?.customerName || order?.customer || "Unknown Customer"),
    address: String(order?.deliveryAddress || order?.address || ""),
    status: normalizeShipmentStatus(String(order?.status || "CREATED")),
    driverId: order?.driverId || order?.driver?.id || null,
    driverName: order?.driver?.name || order?.driverName || null,
    merchantId: String(order?.merchantId || order?.merchant?.id || ""),
    merchantName: String(order?.merchant?.companyName || order?.merchant?.name || order?.merchantName || "Unknown Merchant"),
    amount: Number.isFinite(amount) ? amount : 0,
    codCollected: isDeliveredShipmentStatus(String(order?.status || "")) ? (Number.isFinite(amount) ? amount : 0) : 0,
    createdAt: String(order?.createdAt || new Date().toISOString()),
    outsourcedDriverCompany: order?.outsourcedDriverCompany || null,
    driverSettled: Boolean(order?.driverSettled),
    merchantSettled: Boolean(order?.merchantSettled),
  };
}

function getStatusTranslationKey(status: ShipmentStatus): string {
  const normalized = normalizeShipmentStatus(status);
  if (normalized === "OUT_FOR_DELIVERY") return "dashboard.inTransit";
  if (normalized === "PICKED_UP") return "orders.pickedUp";
  if (normalized === "PICKUP_REQUESTED") return "orders.assigned";
  if (normalized === "DELIVERED") return "dashboard.delivered";
  return "dashboard.pending";
}

export default function DashboardPage() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<LogisticsOrder[]>(loadOrders);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);
  const [anchorIso, setAnchorIso] = useState("2026-04-16T00:00:00.000Z");

  useEffect(() => {
    setAnchorIso(new Date().toISOString());
    setMounted(true);
  }, []);

  useEffect(() => {
    const savedTheme = typeof window !== "undefined" ? localStorage.getItem(THEME_STORAGE_KEY) : null;
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
      return;
    }

    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(prefersDark ? "dark" : "light");
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    localStorage.setItem(THEME_STORAGE_KEY, theme);
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  useEffect(() => {
    let isMounted = true;

    const hydrateOrdersFromApi = async () => {
      try {
        const res = await fetch("/api/orders", { cache: "no-store" });
        const json = await res.json();

        if (!isMounted) {
          return;
        }

        if (res.ok && json?.success && Array.isArray(json?.data)) {
          setOrders(json.data.map((order: any) => mapApiOrderToDashboardOrder(order)));
          return;
        }

        setOrders(loadOrders());
      } catch {
        if (isMounted) {
          setOrders(loadOrders());
        }
      }
    };

    const refreshFromStorage = () => {
      void hydrateOrdersFromApi();
    };

    void hydrateOrdersFromApi();
    window.addEventListener("focus", refreshFromStorage);
    window.addEventListener("storage", refreshFromStorage);

    return () => {
      isMounted = false;
      window.removeEventListener("focus", refreshFromStorage);
      window.removeEventListener("storage", refreshFromStorage);
    };
  }, []);

  useEffect(() => {
    console.log("UI ORDERS:", orders);
  }, [orders]);

  const analytics = useMemo(() => {
    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((sum, order) => sum + order.amount, 0);

    const activeDrivers = new Set(
      orders.filter((order) => order.driverId).map((order) => order.driverId as string)
    ).size;

    const activeMerchants = new Set(orders.map((order) => order.merchantId)).size;

    const pending = orders.filter((order) => isPendingDashboardShipmentStatus(order.status)).length;
    const inTransit = orders.filter((order) => isTransitDashboardShipmentStatus(order.status)).length;
    const delivered = orders.filter((order) => isDeliveredShipmentStatus(order.status)).length;

    const dailyRevenue = Array.from({ length: 7 }).map((_, idx) => {
      const day = new Date(anchorIso);
      day.setUTCHours(0, 0, 0, 0);
      day.setUTCDate(day.getUTCDate() - (6 - idx));
      const dayKey = day.toISOString().slice(0, 10);

      const value = orders
        .filter((order) => order.createdAt.slice(0, 10) === dayKey)
        .reduce((sum, order) => sum + order.amount, 0);

      return {
        label: formatDayLabel(day),
        value,
      };
    });

    const dailyOrders = Array.from({ length: 7 }).map((_, idx) => {
      const day = new Date(anchorIso);
      day.setUTCHours(0, 0, 0, 0);
      day.setUTCDate(day.getUTCDate() - (6 - idx));
      const dayKey = day.toISOString().slice(0, 10);

      return {
        label: formatDayLabel(day),
        value: orders.filter((order) => order.createdAt.slice(0, 10) === dayKey).length,
      };
    });

    const statusDistribution = [
      { key: "dashboard.pending", value: pending, color: "bg-indigo-500" },
      { key: "dashboard.inTransit", value: inTransit, color: "bg-indigo-500" },
      { key: "dashboard.delivered", value: delivered, color: "bg-emerald-500" },
    ];

    const topDrivers = Object.values(
      orders.reduce<Record<string, { id: string; name: string; delivered: number; revenue: number }>>((acc, order) => {
        if (!order.driverId || !order.driverName) {
          return acc;
        }

        const key = order.driverId;
        if (!acc[key]) {
          acc[key] = { id: key, name: order.driverName, delivered: 0, revenue: 0 };
        }

        if (isDeliveredShipmentStatus(order.status)) {
          acc[key].delivered += 1;
          acc[key].revenue += order.amount;
        }

        return acc;
      }, {})
    )
      .sort((a, b) => b.delivered - a.delivered || b.revenue - a.revenue)
      .slice(0, 5);

    const topMerchants = Object.values(
      orders.reduce<Record<string, { id: string; name: string; volume: number; revenue: number }>>((acc, order) => {
        const key = order.merchantId;
        if (!acc[key]) {
          acc[key] = { id: key, name: order.merchantName, volume: 0, revenue: 0 };
        }

        acc[key].volume += 1;
        acc[key].revenue += order.amount;
        return acc;
      }, {})
    )
      .sort((a, b) => b.volume - a.volume || b.revenue - a.revenue)
      .slice(0, 5);

    const recentOrders = [...orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);

    return {
      totalOrders,
      totalRevenue,
      activeDrivers,
      activeMerchants,
      pending,
      inTransit,
      delivered,
      dailyRevenue,
      dailyOrders,
      statusDistribution,
      topDrivers,
      topMerchants,
      recentOrders,
    };
  }, [orders, anchorIso]);

  const maxRevenuePoint = Math.max(...analytics.dailyRevenue.map((item) => item.value), 1);
  const maxOrdersPoint = Math.max(...analytics.dailyOrders.map((item) => item.value), 1);
  const totalStatusPoints = Math.max(
    analytics.statusDistribution.reduce((sum, item) => sum + item.value, 0),
    1
  );

  const isDark = theme === "dark";

  if (!mounted) {
    return null;
  }

  return (
    <div className={`space-y-6 rounded-3xl p-4 md:p-6 ${"bg-[var(--bg)]"}`}>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className={`text-3xl font-bold ${"text-[var(--text)]"}`}>
            {t("dashboard.adminAnalyticsTitle")}
          </h1>
          <p className={`mt-1 ${"text-[var(--muted)]"}`}>
            {t("dashboard.adminAnalyticsSubtitle")}
          </p>
        </div>

        <button
          onClick={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
          className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
            "border-[var(--border)] bg-[var(--card)] text-[var(--text)] hover:bg-[var(--input-bg-alt)]"
          }`}
        >
          {isDark ? <Sun size={16} /> : <Moon size={16} />}
          {isDark ? t("layout.lightMode") : t("layout.darkMode")}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <div className="flex items-center justify-between">
            <p className={`text-sm ${"text-[var(--muted)]"}`}>{t("dashboard.totalOrders")}</p>
            <Package size={16} className={"text-[var(--muted)]"} />
          </div>
          <p className={`mt-2 text-3xl font-bold ${"text-[var(--text)]"}`}>{analytics.totalOrders}</p>
        </div>

        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <div className="flex items-center justify-between">
            <p className={`text-sm ${"text-[var(--muted)]"}`}>{t("dashboard.totalRevenue")}</p>
            <DollarSign size={16} className="text-emerald-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-emerald-600">EGP {formatNumber(analytics.totalRevenue)}</p>
        </div>

        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <div className="flex items-center justify-between">
            <p className={`text-sm ${"text-[var(--muted)]"}`}>{t("dashboard.activeDrivers")}</p>
            <Truck size={16} className="text-indigo-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-indigo-600">{analytics.activeDrivers}</p>
        </div>

        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <div className="flex items-center justify-between">
            <p className={`text-sm ${"text-[var(--muted)]"}`}>{t("dashboard.activeMerchants")}</p>
            <Store size={16} className="text-cyan-500" />
          </div>
          <p className="mt-2 text-3xl font-bold text-cyan-600">{analytics.activeMerchants}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="rounded-2xl border p-5 shadow-sm xl:col-span-2 border-[var(--border)] bg-[var(--card)]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className={`font-semibold ${"text-[var(--text)]"}`}>{t("dashboard.revenueOverTime")}</h2>
            <span className={`text-xs ${"text-[var(--muted)]"}`}>{t("dashboard.last7Days")}</span>
          </div>

          <div className="h-56 flex items-end gap-3">
            {analytics.dailyRevenue.map((item, idx) => {
              const height = Math.max((item.value / maxRevenuePoint) * 100, 6);
              return (
                <div key={getSafeKey(item, idx)} className="flex min-w-[28px] flex-1 flex-col items-center justify-end gap-2">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-indigo-600 to-cyan-500"
                    style={{ height: `${height}%` }}
                    title={`EGP ${formatNumber(item.value)}`}
                  />
                  <span className={`text-xs ${"text-[var(--muted)]"}`}>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <h2 className={`mb-4 font-semibold ${"text-[var(--text)]"}`}>{t("dashboard.statusDistribution")}</h2>
          <div className="space-y-4">
            {analytics.statusDistribution.map((entry, idx) => {
              const percent = Math.max(Math.round((entry.value / totalStatusPoints) * 100), 0);
              return (
                <div key={getSafeKey(entry, idx)}>
                  <div className="mb-1 flex items-center justify-between">
                    <span className={`text-sm font-medium ${"text-[var(--text)]"}`}>{t(entry.key)}</span>
                    <span className={`text-xs ${"text-[var(--muted)]"}`}>
                      {entry.value} ({percent}%)
                    </span>
                  </div>
                  <div className={`h-2 rounded-full ${"bg-[var(--border)]"}`}>
                    <div className={`h-2 rounded-full ${entry.color}`} style={{ width: `${percent}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className={`font-semibold ${"text-[var(--text)]"}`}>{t("dashboard.ordersPerDay")}</h2>
            <span className={`text-xs ${"text-[var(--muted)]"}`}>{t("dashboard.last7Days")}</span>
          </div>

          <div className="h-44 flex items-end gap-3">
            {analytics.dailyOrders.map((item, idx) => {
              const height = Math.max((item.value / maxOrdersPoint) * 100, 6);
              return (
                <div key={getSafeKey(item, idx)} className="flex min-w-[26px] flex-1 flex-col items-center justify-end gap-2">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-sky-500 to-blue-400"
                    style={{ height: `${height}%` }}
                    title={`${item.value} orders`}
                  />
                  <span className={`text-xs ${"text-[var(--muted)]"}`}>{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <h2 className={`mb-4 font-semibold ${"text-[var(--text)]"}`}>{t("dashboard.orderStatusSummary")}</h2>
          <div className="space-y-3">
            <div className={`flex items-center justify-between rounded-lg px-3 py-2 ${"bg-indigo-500/10"}`}>
              <span className="text-sm font-medium text-indigo-600">{t("dashboard.pending")}</span>
              <span className="font-bold text-indigo-700">{analytics.pending}</span>
            </div>
            <div className={`flex items-center justify-between rounded-lg px-3 py-2 ${"bg-[var(--primary)]/10"}`}>
              <span className="text-sm font-medium text-indigo-600">{t("dashboard.inTransit")}</span>
              <span className="font-bold text-indigo-700">{analytics.inTransit}</span>
            </div>
            <div className={`flex items-center justify-between rounded-lg px-3 py-2 ${"bg-emerald-500/10"}`}>
              <span className="text-sm font-medium text-emerald-600">{t("dashboard.delivered")}</span>
              <span className="font-bold text-emerald-700">{analytics.delivered}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border shadow-sm border-[var(--border)] bg-[var(--card)]">
        <div className="border-b px-5 py-4 border-[var(--border)]">
          <h2 className={`font-semibold ${"text-[var(--text)]"}`}>{t("dashboard.recentOrders")}</h2>
          <p className={`mt-1 text-sm ${"text-[var(--muted)]"}`}>
            {t("dashboard.recentOrdersSubtitle")}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-sm">
            <thead className={"bg-[var(--input-bg-alt)] text-[var(--muted)]"}>
              <tr>
                <th className="px-5 py-3 text-left font-medium">{t("dashboard.orderId")}</th>
                <th className="px-5 py-3 text-left font-medium">{t("orders.customer")}</th>
                <th className="px-5 py-3 text-left font-medium">{t("dashboard.merchant")}</th>
                <th className="px-5 py-3 text-left font-medium">{t("orders.status")}</th>
                <th className="px-5 py-3 text-left font-medium">{t("orders.amount")}</th>
                <th className="px-5 py-3 text-left font-medium">{t("dashboard.created")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {analytics.recentOrders.map((order, idx) => (
                <tr key={getSafeKey(order, idx)} className="hover:bg-[var(--hover-overlay)]">
                  <td className={`px-5 py-3 font-mono text-xs ${"text-[var(--muted)]"}`}>
                    {order.trackingId}
                  </td>
                  <td className={`px-5 py-3 font-medium ${"text-[var(--text)]"}`}>{order.customer}</td>
                  <td className={`px-5 py-3 ${"text-[var(--muted)]"}`}>{order.merchantName}</td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        order.status === "DELIVERED"
                          ? "bg-emerald-100 text-emerald-700"
                          : order.status === "OUT_FOR_DELIVERY"
                          ? "bg-indigo-100 text-indigo-700"
                          : "bg-indigo-100 text-indigo-700"
                      }`}
                    >
                      {t(getStatusTranslationKey(order.status))}
                    </span>
                  </td>
                  <td className="px-5 py-3 font-semibold text-emerald-600">EGP {formatNumber(order.amount)}</td>
                  <td className={`px-5 py-3 ${"text-[var(--muted)]"}`}>
                    {formatDateUTC(order.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <h2 className={`font-semibold mb-4 ${"text-[var(--text)]"}`}>{t("dashboard.topDrivers")}</h2>
          <div className="space-y-3">
            {analytics.topDrivers.length === 0 ? (
              <p className={`text-sm ${"text-[var(--muted)]"}`}>{t("dashboard.noDriverActivity")}</p>
            ) : (
              analytics.topDrivers.map((driver, idx) => (
                <div
                  key={getSafeKey(driver, idx)}
                  className="flex items-center justify-between rounded-lg border px-3 py-2 border-[var(--border)]"
                >
                  <div>
                    <p className={`font-medium ${"text-[var(--text)]"}`}>{driver.name}</p>
                    <p className={`text-xs ${"text-[var(--muted)]"}`}>
                      {t("dashboard.deliveredOrders")}: {driver.delivered}
                    </p>
                  </div>
                  <p className="font-semibold text-emerald-600">EGP {formatNumber(driver.revenue)}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className={`rounded-2xl border p-5 shadow-sm border-[var(--border)] bg-[var(--card)]`}>
          <h2 className={`font-semibold mb-4 ${"text-[var(--text)]"}`}>{t("dashboard.topMerchants")}</h2>
          <div className="space-y-3">
            {analytics.topMerchants.length === 0 ? (
              <p className={`text-sm ${"text-[var(--muted)]"}`}>{t("dashboard.noMerchantActivity")}</p>
            ) : (
              analytics.topMerchants.map((merchant, idx) => (
                <div
                  key={getSafeKey(merchant, idx)}
                  className="flex items-center justify-between rounded-lg border px-3 py-2 border-[var(--border)]"
                >
                  <div>
                    <p className={`font-medium ${"text-[var(--text)]"}`}>{merchant.name}</p>
                    <p className={`text-xs ${"text-[var(--muted)]"}`}>
                      {t("dashboard.orders")}: {merchant.volume}
                    </p>
                  </div>
                  <p className="font-semibold text-indigo-600">EGP {formatNumber(merchant.revenue)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
