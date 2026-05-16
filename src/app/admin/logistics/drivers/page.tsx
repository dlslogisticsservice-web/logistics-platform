'use client';

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/components/I18nContext";
import BackButton from "@/components/admin/BackButton";
import { Button } from "@/components/ui/Button";
import {
  ContractCompany,
  LOGISTICS_CONTRACTS_KEY,
  LOGISTICS_DRIVERS_KEY,
  MOCK_CONTRACTS,
  MOCK_OUTSOURCED_DRIVERS,
  OutsourcedDriver,
  ShippingOrderRecord,
  mapShippingOutsourcedDriversToLogistics,
  readLocal,
  readShippingDriversForLogistics,
  readShippingOrdersForLogistics,
  writeLocal,
} from "../data";

export default function LogisticsDriversPage() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [drivers, setDrivers] = useState<OutsourcedDriver[]>([]);
  const [contracts] = useState<ContractCompany[]>(() => readLocal(LOGISTICS_CONTRACTS_KEY, MOCK_CONTRACTS));
  const [shippingIntegrated, setShippingIntegrated] = useState<OutsourcedDriver[]>([]);
  const [shippingOrders, setShippingOrders] = useState<ShippingOrderRecord[]>([]);
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    setDrivers(readLocal(LOGISTICS_DRIVERS_KEY, MOCK_OUTSOURCED_DRIVERS));
    setShippingIntegrated(mapShippingOutsourcedDriversToLogistics(readShippingDriversForLogistics()));
    setShippingOrders(readShippingOrdersForLogistics());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    writeLocal(LOGISTICS_DRIVERS_KEY, drivers);
  }, [drivers, mounted]);

  const metrics = useMemo(() => {
    const linkedOrderCount = shippingOrders.filter((order) => Boolean(order.outsourcedDriverCompany)).length;

    return {
      total: drivers.length,
      active: drivers.filter((d) => d.status === "ACTIVE").length,
      inactive: drivers.filter((d) => d.status === "INACTIVE").length,
      assigned: drivers.filter((d) => Boolean(d.contractId)).length,
      integratedShippingOutsourced: shippingIntegrated.length,
      linkedOrderCount,
    };
  }, [drivers, shippingIntegrated, shippingOrders]);

  const hasSyncCandidates = useMemo(() => {
    const signature = new Set(drivers.map((driver) => `${driver.name.toLowerCase()}::${driver.ownVehicleType}`));
    return shippingIntegrated.some(
      (driver) => !signature.has(`${driver.name.toLowerCase()}::${driver.ownVehicleType}`)
    );
  }, [drivers, shippingIntegrated]);

  const updateDriver = (driverId: string, updates: Partial<OutsourcedDriver>) => {
    setDrivers((prev) => prev.map((driver) => (driver.id === driverId ? { ...driver, ...updates } : driver)));
  };

  const syncOutsourcedFromShipping = () => {
    setDrivers((prev) => {
      const signature = new Set(prev.map((driver) => `${driver.name.toLowerCase()}::${driver.ownVehicleType}`));
      const additions = shippingIntegrated.filter(
        (driver) => !signature.has(`${driver.name.toLowerCase()}::${driver.ownVehicleType}`)
      );
      setActionMessage(additions.length ? `Added ${additions.length} outsourced driver(s) from shipping.` : "No new outsourced drivers to sync.");
      return [...prev, ...additions];
    });
  };

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <BackButton fallback="/admin/logistics" />
          <h1 className="text-2xl font-bold text-[var(--text)] mt-1">{t("logistics.drivers")}</h1>
          <p className="text-slate-500">{t("logistics.driversSubtitle")}</p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={syncOutsourcedFromShipping}
          disabled={!hasSyncCandidates}
        >
          {t("logistics.syncFromShipping")}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <MetricCard label={t("logistics.totalOutsourcedDrivers")} value={metrics.total} />
        <MetricCard label={t("logistics.statusActive")} value={metrics.active} accent="text-emerald-600" />
        <MetricCard label={t("logistics.statusInactive")} value={metrics.inactive} accent="text-indigo-600" />
        <MetricCard label={t("logistics.assignedToContracts")} value={metrics.assigned} accent="text-indigo-600" />
        <MetricCard label={t("logistics.integratedOutsourced")} value={metrics.integratedShippingOutsourced} accent="text-cyan-600" />
        <MetricCard label={t("logistics.linkedOrders")} value={metrics.linkedOrderCount} accent="text-sky-600" />
      </div>

      {actionMessage && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
          {actionMessage}
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="bg-[var(--bg)]/50 text-slate-500 border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">{t("drivers.title")}</th>
                <th className="px-4 py-3">{t("phone")}</th>
                <th className="px-4 py-3">{t("logistics.ownVehicle")}</th>
                <th className="px-4 py-3">{t("status")}</th>
                <th className="px-4 py-3">{t("logistics.assignedCompany")}</th>
                <th className="px-4 py-3">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {drivers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[var(--muted)]">
                    {t("noData")}
                  </td>
                </tr>
              ) : (
                drivers.map((driver) => (
                  <tr key={driver.id} className="hover:bg-[var(--hover-overlay)] transition-colors">
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{driver.name}</td>
                    <td className="px-4 py-3">{driver.phone || "-"}</td>
                    <td className="px-4 py-3">{driver.ownVehicleType}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${driver.status === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700"}`}>
                        {driver.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={driver.contractId || ""}
                        onChange={(e) => {
                          updateDriver(driver.id, { contractId: e.target.value || null });
                          setActionMessage(`${driver.name}: ${t("logistics.assignedCompany")} updated.`);
                        }}
                        className="rounded-md border border-[var(--border)] bg-transparent px-2 py-1 text-xs"
                      >
                        <option value="">{t("logistics.unassignedCompany")}</option>
                        {contracts.map((contract) => (
                          <option key={contract.id} value={contract.id}>
                            {contract.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          updateDriver(driver.id, {
                            status: driver.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                          });
                          setActionMessage(`${driver.name}: ${t("status")} updated.`);
                        }}
                      >
                        {t("logistics.toggleStatus")}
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
  );
}

function MetricCard({ label, value, accent }: { label: string; value: number; accent?: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${accent || "text-[var(--text)]"}`}>{value}</p>
    </div>
  );
}
