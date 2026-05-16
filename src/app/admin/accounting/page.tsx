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

const HISTORY_STORAGE_KEY = "logistics_settlement_history_v1";
const DRIVER_SETTLED_STORAGE_KEY = "logistics_accounting_driver_settled_orders_v1";
const MERCHANT_SETTLED_STORAGE_KEY = "logistics_accounting_merchant_settled_orders_v1";

function loadSettledIds(key: string): Set<string> {
  if (typeof window === "undefined") {
    return new Set<string>();
  }

  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return new Set<string>();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.map((id) => String(id)));
    }
  } catch {
    // Keep silent and default to empty set.
  }

  return new Set<string>();
}

function saveSettledIds(key: string, values: Set<string>) {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(key, JSON.stringify(Array.from(values)));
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
  const [orders, setOrders] = useState<LogisticsOrder[]>([]);
  const [merchants, setMerchants] = useState<Array<{ id: string; name: string }>>([]);
  const [settlementHistory, setSettlementHistory] = useState<SettlementHistoryItem[]>(loadHistory);
  const [driverSettledIds, setDriverSettledIds] = useState<Set<string>>(() => loadSettledIds(DRIVER_SETTLED_STORAGE_KEY));
  const [merchantSettledIds, setMerchantSettledIds] = useState<Set<string>>(() => loadSettledIds(MERCHANT_SETTLED_STORAGE_KEY));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");

  const fetchAllOrders = async () => {
    let cursor: string | null = null;
    const allOrders: any[] = [];

    for (let i = 0; i < 50; i += 1) {
      const url = cursor
        ? `/api/orders?pageSize=50&cursor=${encodeURIComponent(cursor)}`
        : "/api/orders?pageSize=50";
      const response = await fetch(url, { cache: "no-store" });
      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to load orders");
      }

      const rows = Array.isArray(payload?.data) ? payload.data : [];
      allOrders.push(...rows);

      if (!payload?.nextCursor) {
        break;
      }

      cursor = String(payload.nextCursor);
    }

    return allOrders;
  };

  const hydrateData = async () => {
    setLoading(true);
    setError("");
    try {
      const [ordersRows, merchantsResponse] = await Promise.all([
        fetchAllOrders(),
        fetch("/api/merchants", { cache: "no-store" }),
      ]);

      const merchantsPayload = await merchantsResponse.json();
      if (!merchantsResponse.ok || !merchantsPayload?.success) {
        throw new Error(merchantsPayload?.message || "Failed to load merchants");
      }

      const merchantRows = Array.isArray(merchantsPayload?.data) ? merchantsPayload.data : [];
      const merchantList = merchantRows.map((merchant: any) => ({
        id: String(merchant.id),
        name: String(merchant.companyName || merchant.name || merchant.contactName || merchant.id),
      }));
      const merchantNameById = new Map(merchantList.map((merchant) => [merchant.id, merchant.name]));

      const nextDriverSettled = loadSettledIds(DRIVER_SETTLED_STORAGE_KEY);
      const nextMerchantSettled = loadSettledIds(MERCHANT_SETTLED_STORAGE_KEY);
      setDriverSettledIds(nextDriverSettled);
      setMerchantSettledIds(nextMerchantSettled);
      setMerchants(merchantList);

      const mappedOrders: LogisticsOrder[] = ordersRows.map((order: any) => {
        const id = String(order?.id);
        const status = String(order?.status || "PENDING") as ShipmentStatus;
        const codAmount = Number(order?.codAmount || 0);
        const isDelivered = status === "DELIVERED";

        return {
          id,
          trackingId: String(order?.trackingId || id),
          customer: String(order?.customerName || order?.customer || "-"),
          address: String(order?.deliveryAddress || order?.address || "-"),
          status,
          driverId: order?.driverId ? String(order.driverId) : order?.driver?.id ? String(order.driver.id) : null,
          driverName: order?.driver?.name ? String(order.driver.name) : order?.driverName ? String(order.driverName) : null,
          merchantId: String(order?.merchantId || order?.merchant?.id || ""),
          merchantName: String(
            order?.merchant?.companyName ||
            order?.merchant?.name ||
            merchantNameById.get(String(order?.merchantId || "")) ||
            "Unknown Merchant"
          ),
          amount: Number.isFinite(codAmount) ? codAmount : 0,
          codCollected: isDelivered ? (Number.isFinite(codAmount) ? codAmount : 0) : 0,
          createdAt: String(order?.createdAt || new Date().toISOString()),
          outsourcedDriverCompany: order?.outsourcedDriverCompany || null,
          driverSettled: nextDriverSettled.has(id),
          merchantSettled: nextMerchantSettled.has(id),
        };
      });

      setOrders(mappedOrders);
    } catch (loadError: any) {
      setOrders([]);
      setMerchants([]);
      setError(String(loadError?.message || "Failed to load accounting data"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setMounted(true);
    void hydrateData();

    const refresh = () => {
      void hydrateData();
      setSettlementHistory(loadHistory());
      setDriverSettledIds(loadSettledIds(DRIVER_SETTLED_STORAGE_KEY));
      setMerchantSettledIds(loadSettledIds(MERCHANT_SETTLED_STORAGE_KEY));
    };

    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(settlementHistory));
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
    const grouped = merchants.reduce<Record<string, BalanceRow>>((acc, merchant) => {
      acc[merchant.id] = { id: merchant.id, name: merchant.name, cod: 0, pending: 0, settled: 0, orders: 0 };
      return acc;
    }, {});

    orders.forEach((order) => {
      const key = order.merchantId || `merchant_name_${order.merchantName}`;
      if (!grouped[key]) {
        grouped[key] = { id: key, name: order.merchantName, cod: 0, pending: 0, settled: 0, orders: 0 };
      }
      grouped[key].orders += 1;
      grouped[key].cod += order.codCollected;

      if (order.codCollected > 0) {
        if (order.merchantSettled) {
          grouped[key].settled += order.codCollected;
        } else {
          grouped[key].pending += order.codCollected;
        }
      }
    });

    return Object.values(grouped).sort((a, b) => b.pending - a.pending || b.cod - a.cod);
  }, [orders, merchants]);

  const settleDriver = (driverName: string) => {
    const settledOrderIds: string[] = [];

    setOrders((prev) => {
      let amount = 0;
      let ordersCount = 0;

      const updated = prev.map((order) => {
        if (order.driverName === driverName && order.codCollected > 0 && !order.driverSettled) {
          amount += order.codCollected;
          ordersCount += 1;
          settledOrderIds.push(order.id);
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

    if (settledOrderIds.length > 0) {
      const nextSettledIds = new Set(driverSettledIds);
      settledOrderIds.forEach((id) => nextSettledIds.add(id));
      setDriverSettledIds(nextSettledIds);
      saveSettledIds(DRIVER_SETTLED_STORAGE_KEY, nextSettledIds);
    }
  };

  const settleMerchant = (merchantName: string) => {
    const settledOrderIds: string[] = [];

    setOrders((prev) => {
      let amount = 0;
      let ordersCount = 0;

      const updated = prev.map((order) => {
        if (order.merchantName === merchantName && order.codCollected > 0 && !order.merchantSettled) {
          amount += order.codCollected;
          ordersCount += 1;
          settledOrderIds.push(order.id);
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

    if (settledOrderIds.length > 0) {
      const nextSettledIds = new Set(merchantSettledIds);
      settledOrderIds.forEach((id) => nextSettledIds.add(id));
      setMerchantSettledIds(nextSettledIds);
      saveSettledIds(MERCHANT_SETTLED_STORAGE_KEY, nextSettledIds);
    }
  };

  const refreshData = () => {
    void hydrateData();
    setSettlementHistory([]);
    setDriverSettledIds(new Set<string>());
    setMerchantSettledIds(new Set<string>());
    saveSettledIds(DRIVER_SETTLED_STORAGE_KEY, new Set<string>());
    saveSettledIds(MERCHANT_SETTLED_STORAGE_KEY, new Set<string>());
    setActionMessage("Accounting data refreshed.");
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
        <Button variant="ghost" size="sm" onClick={refreshData}>
          {t("orders.refresh") || "Refresh"}
        </Button>
      </div>

      {loading && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900/40 dark:text-slate-300">
          Loading accounting data...
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
          {error}
        </div>
      )}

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
          <p className="text-2xl font-bold text-indigo-600 mt-1">EGP {metrics.pendingDriverSettlements.toLocaleString()}</p>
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
                {driverRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--muted)]">
                      {t("accounting.noSettlements")}
                    </td>
                  </tr>
                ) : (
                  driverRows.map((row, index) => (
                    <tr key={`${row.id}-${index}`} className="hover:bg-[var(--hover-overlay)] transition-colors">
                      <td className="px-4 py-3 font-medium text-[var(--text)]">{row.name}</td>
                      <td className="px-4 py-3">EGP {row.cod.toLocaleString()}</td>
                      <td className="px-4 py-3 text-indigo-600 font-semibold">EGP {row.pending.toLocaleString()}</td>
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
                  ))
                )}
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
                {merchantRows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[var(--muted)]">
                      {t("accounting.noSettlements")}
                    </td>
                  </tr>
                ) : (
                  merchantRows.map((row, index) => (
                    <tr key={`${row.id}-${index}`} className="hover:bg-[var(--hover-overlay)] transition-colors">
                      <td className="px-4 py-3 font-medium text-[var(--text)]">{row.name}</td>
                      <td className="px-4 py-3">EGP {row.cod.toLocaleString()}</td>
                      <td className="px-4 py-3 text-indigo-600 font-semibold">EGP {row.pending.toLocaleString()}</td>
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
                  ))
                )}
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