'use client';

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "@/components/I18nContext";
import { type ShipmentStatus } from "@/lib/orders/status";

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

interface SettlementHistoryItem {
  id: string;
  settledAt: string;
  entityType: "DRIVER" | "MERCHANT";
  entityName: string;
  amount: number;
  ordersCount: number;
}

interface BalanceRow {
  id: string;
  name: string;
  cod: number;
  pending: number;
  settled: number;
  orders: number;
}

const ORDERS_STORAGE_KEY = "logistics_demo_orders_v1";
const HISTORY_STORAGE_KEY = "logistics_settlement_history_v1";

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
    createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1002",
    trackingId: "TRK-1002",
    customer: "Sara Nabil",
    address: "Dokki, Giza",
    status: "IN_TRANSIT",
    driverId: "drv_2",
    driverName: "Ali Mostafa",
    merchantId: "mer_2",
    merchantName: "Fresh Basket",
    amount: 180,
    codCollected: 0,
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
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
    createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    outsourcedDriverCompany: "Swift Outsource",
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1004",
    trackingId: "TRK-1004",
    customer: "Mona Fawzy",
    address: "Zayed, Giza",
    status: "ASSIGNED",
    driverId: "drv_4",
    driverName: "Kareem Hany",
    merchantId: "mer_3",
    merchantName: "HomePlus",
    amount: 210,
    codCollected: 0,
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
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
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: true,
    merchantSettled: false,
  },
  {
    id: "ord_1006",
    trackingId: "TRK-1006",
    customer: "Noha Emad",
    address: "Maadi, Cairo",
    status: "PENDING",
    driverId: null,
    driverName: null,
    merchantId: "mer_4",
    merchantName: "TechHive",
    amount: 980,
    codCollected: 0,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
  },
  {
    id: "ord_1007",
    trackingId: "TRK-1007",
    customer: "Hana Salah",
    address: "Heliopolis, Cairo",
    status: "IN_TRANSIT",
    driverId: "drv_3",
    driverName: "Omar Khaled",
    merchantId: "mer_3",
    merchantName: "HomePlus",
    amount: 540,
    codCollected: 0,
    createdAt: new Date().toISOString(),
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
      return (parsed as LogisticsOrder[]).map((order) => ({
        ...order,
        driverSettled: Boolean(order.driverSettled),
        merchantSettled: Boolean(order.merchantSettled),
      }));
    }
  } catch (error) {
    console.warn("[Accounting] Could not read orders. Falling back to mock data.", error);
  }

  localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(MOCK_ORDERS));
  return MOCK_ORDERS;
}

function loadHistory(): SettlementHistoryItem[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const seenIds = new Set<string>();
      return parsed.map((item, index) => {
        const row = item as SettlementHistoryItem;
        const baseId = typeof row.id === "string" && row.id.trim() ? row.id.trim() : "settlement";
        let nextId = baseId;
        let suffix = index;

        while (seenIds.has(nextId)) {
          nextId = `${baseId}-${suffix}`;
          suffix += 1;
        }

        seenIds.add(nextId);
        return { ...row, id: nextId };
      });
    }
  } catch (error) {
    console.warn("[Accounting] Could not read settlement history.", error);
  }

  return [];
}

export default function AccountingPage() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [orders, setOrders] = useState<LogisticsOrder[]>(loadOrders);
  const [settlementHistory, setSettlementHistory] = useState<SettlementHistoryItem[]>(loadHistory);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    setMounted(true);

    const refresh = () => {
      setOrders(loadOrders());
      setSettlementHistory(loadHistory());
    };

    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    console.log("[Accounting] Orders persisted:", orders.length);
  }, [orders]);

  useEffect(() => {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(settlementHistory));
    console.log("[Accounting] Settlement history persisted:", settlementHistory.length);
  }, [settlementHistory]);

  const metrics = useMemo(() => {
    const totalCodCollected = orders.reduce((sum, order) => sum + order.codCollected, 0);
    const pendingDriverSettlements = orders
      .filter((order) => order.codCollected > 0 && !order.driverSettled)
      .reduce((sum, order) => sum + order.codCollected, 0);
    const pendingMerchantSettlements = orders
      .filter((order) => order.codCollected > 0 && !order.merchantSettled)
      .reduce((sum, order) => sum + order.codCollected, 0);
    const settledAmount = settlementHistory.reduce((sum, row) => sum + row.amount, 0);
    const unsettledAmount = pendingDriverSettlements + pendingMerchantSettlements;

    return {
      totalCodCollected,
      pendingDriverSettlements,
      pendingMerchantSettlements,
      settledAmount,
      unsettledAmount,
    };
  }, [orders, settlementHistory]);

  const driverRows = useMemo(() => {
    const grouped = orders.reduce<Record<string, BalanceRow>>((acc, order) => {
      if (!order.driverName) {
        return acc;
      }
      const key = order.driverId || `driver_name_${order.driverName}`;
      if (!acc[key]) {
        acc[key] = { id: key, name: order.driverName, cod: 0, pending: 0, settled: 0, orders: 0 };
      }
      acc[key].orders += 1;
      acc[key].cod += order.codCollected;

      if (order.codCollected > 0) {
        if (order.driverSettled) {
          acc[key].settled += order.codCollected;
        } else {
          acc[key].pending += order.codCollected;
        }
      }
      return acc;
    }, {});

    return Object.values(grouped).sort((a, b) => b.pending - a.pending || b.cod - a.cod);
  }, [orders]);

  const merchantRows = useMemo(() => {
    const grouped = orders.reduce<Record<string, BalanceRow>>((acc, order) => {
      const key = order.merchantId || `merchant_name_${order.merchantName}`;
      if (!acc[key]) {
        acc[key] = { id: key, name: order.merchantName, cod: 0, pending: 0, settled: 0, orders: 0 };
      }
      acc[key].orders += 1;
      acc[key].cod += order.codCollected;

      if (order.codCollected > 0) {
        if (order.merchantSettled) {
          acc[key].settled += order.codCollected;
        } else {
          acc[key].pending += order.codCollected;
        }
      }
      return acc;
    }, {});

    return Object.values(grouped).sort((a, b) => b.pending - a.pending || b.cod - a.cod);
  }, [orders]);

  const settleDriver = (driverName: string) => {
    console.log("[Accounting] Settling driver balance:", driverName);

    setOrders((prev) => {
      let amount = 0;
      let ordersCount = 0;

      const updated = prev.map((order) => {
        if (order.driverName === driverName && order.codCollected > 0 && !order.driverSettled) {
          amount += order.codCollected;
          ordersCount += 1;
          return { ...order, driverSettled: true };
        }
        return order;
      });

      if (amount > 0) {
        setSettlementHistory((history) => [
          {
            id: buildSettlementId("DRIVER", driverName, history.length),
            settledAt: new Date().toISOString(),
            entityType: "DRIVER",
            entityName: driverName,
            amount,
            ordersCount,
          },
          ...history,
        ]);
        setActionMessage(`Driver ${driverName} settled for EGP ${amount.toLocaleString()}.`);
      }

      return updated;
    });
  };

  const settleMerchant = (merchantName: string) => {
    console.log("[Accounting] Settling merchant balance:", merchantName);

    setOrders((prev) => {
      let amount = 0;
      let ordersCount = 0;

      const updated = prev.map((order) => {
        if (order.merchantName === merchantName && order.codCollected > 0 && !order.merchantSettled) {
          amount += order.codCollected;
          ordersCount += 1;
          return { ...order, merchantSettled: true };
        }
        return order;
      });

      if (amount > 0) {
        setSettlementHistory((history) => [
          {
            id: buildSettlementId("MERCHANT", merchantName, history.length),
            settledAt: new Date().toISOString(),
            entityType: "MERCHANT",
            entityName: merchantName,
            amount,
            ordersCount,
          },
          ...history,
        ]);
        setActionMessage(`Merchant ${merchantName} settled for EGP ${amount.toLocaleString()}.`);
      }

      return updated;
    });
  };

  const resetDemoData = () => {
    console.log("[Accounting] Resetting accounting demo data.");
    setOrders(MOCK_ORDERS);
    setSettlementHistory([]);
    setActionMessage("Accounting demo data reset.");
  };

  if (!mounted) {
    return null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text)]">{t("accounting.title")}</h1>
          <p className="text-[var(--muted)] mt-1">{t("accounting.subtitle")}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={resetDemoData}>
          {t("accounting.resetDemo")}
        </Button>
      </div>

      {actionMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300">
          {actionMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl ds-card p-4">
          <p className="text-xs text-[var(--muted)]">{t("accounting.totalCodCollected")}</p>
          <p className="text-2xl font-bold text-[var(--text)] mt-1">EGP {metrics.totalCodCollected.toLocaleString()}</p>
        </div>
        <div className="rounded-xl ds-card p-4">
          <p className="text-xs text-[var(--muted)]">{t("accounting.pendingDriverSettlements")}</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">EGP {metrics.pendingDriverSettlements.toLocaleString()}</p>
        </div>
        <div className="rounded-xl ds-card p-4">
          <p className="text-xs text-[var(--muted)]">{t("accounting.pendingMerchantSettlements")}</p>
          <p className="text-2xl font-bold text-cyan-600 mt-1">EGP {metrics.pendingMerchantSettlements.toLocaleString()}</p>
        </div>
        <div className="rounded-xl ds-card p-4">
          <p className="text-xs text-[var(--muted)]">{t("accounting.settledAmount")}</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">EGP {metrics.settledAmount.toLocaleString()}</p>
        </div>
        <div className="rounded-xl ds-card p-4">
          <p className="text-xs text-[var(--muted)]">{t("accounting.unsettledAmount")}</p>
          <p className="text-2xl font-bold text-rose-600 mt-1">EGP {metrics.unsettledAmount.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="ds-table-container rounded-2xl">
          <div className="ds-table-header px-4 py-3">
            <h2 className="font-semibold text-[var(--text)]">{t("accounting.driverBalances")}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="ds-table-header text-left">
                <tr>
                  <th className="px-4 py-3">{t("drivers.title")}</th>
                  <th className="px-4 py-3">{t("accounting.totalCod")}</th>
                  <th className="px-4 py-3">{t("accounting.pending")}</th>
                  <th className="px-4 py-3">{t("accounting.settled")}</th>
                  <th className="px-4 py-3">{t("accounting.action")}</th>
                </tr>
              </thead>
              <tbody>
                {driverRows.map((row, index) => (
                  <tr key={`${row.id}-${index}`} className="hover:bg-[var(--hover-overlay)] transition-colors">
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{row.name}</td>
                    <td className="px-4 py-3">EGP {row.cod.toLocaleString()}</td>
                    <td className="px-4 py-3 text-amber-600 font-semibold">EGP {row.pending.toLocaleString()}</td>
                    <td className="px-4 py-3 text-emerald-600 font-semibold">EGP {row.settled.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => settleDriver(row.name)}
                        disabled={row.pending === 0}
                      >
                        {t("accounting.settle")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ds-table-container rounded-2xl">
          <div className="ds-table-header px-4 py-3">
            <h2 className="font-semibold text-[var(--text)]">{t("accounting.merchantBalances")}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="ds-table-header text-left">
                <tr>
                  <th className="px-4 py-3">{t("logistics.merchants")}</th>
                  <th className="px-4 py-3">{t("accounting.totalCod")}</th>
                  <th className="px-4 py-3">{t("accounting.pending")}</th>
                  <th className="px-4 py-3">{t("accounting.settled")}</th>
                  <th className="px-4 py-3">{t("accounting.action")}</th>
                </tr>
              </thead>
              <tbody>
                {merchantRows.map((row, index) => (
                  <tr key={`${row.id}-${index}`} className="hover:bg-[var(--hover-overlay)] transition-colors">
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{row.name}</td>
                    <td className="px-4 py-3">EGP {row.cod.toLocaleString()}</td>
                    <td className="px-4 py-3 text-amber-600 font-semibold">EGP {row.pending.toLocaleString()}</td>
                    <td className="px-4 py-3 text-emerald-600 font-semibold">EGP {row.settled.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => settleMerchant(row.name)}
                        disabled={row.pending === 0}
                      >
                        {t("accounting.settle")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="ds-table-container rounded-2xl">
        <div className="ds-table-header px-4 py-3">
          <h2 className="font-semibold text-[var(--text)]">{t("accounting.settlementHistory")}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="ds-table-header text-left">
              <tr>
                <th className="px-4 py-3">{t("orders.date")}</th>
                <th className="px-4 py-3">{t("accounting.type")}</th>
                <th className="px-4 py-3">{t("accounting.entity")}</th>
                <th className="px-4 py-3">{t("orders.title")}</th>
                <th className="px-4 py-3">{t("orders.amount")}</th>
              </tr>
            </thead>
            <tbody>
              {settlementHistory.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[var(--muted)]">{t("accounting.noSettlements")}</td>
                </tr>
              ) : (
                settlementHistory.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--hover-overlay)] transition-colors">
                    <td className="px-4 py-3">{new Date(row.settledAt).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${row.entityType === "DRIVER" ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700"}`}>
                        {row.entityType}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{row.entityName}</td>
                    <td className="px-4 py-3">{row.ordersCount}</td>
                    <td className="px-4 py-3 font-semibold">EGP {row.amount.toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function buildSettlementId(
  entityType: SettlementHistoryItem["entityType"],
  entityName: string,
  historyLength: number
) {
  const normalizedName = entityName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "entity";
  const stamp = new Date().toISOString().replace(/[^0-9]/g, "");
  return `stl_${entityType.toLowerCase()}_${normalizedName}_${stamp}_${historyLength + 1}`;
}