'use client';

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/components/I18nContext";
import BackButton from "@/components/admin/BackButton";
import { Button } from "@/components/ui/Button";
import {
  ContractCompany,
  FleetVehicle,
  LOGISTICS_CONTRACTS_KEY,
  LOGISTICS_FLEET_KEY,
  MOCK_CONTRACTS,
  MOCK_FLEET,
  ShippingDriverRecord,
  SHIPPING_DRIVERS_KEY,
  fleetStatusCycle,
  readLocal,
  writeLocal,
} from "../data";

export default function LogisticsFleetPage() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [fleet, setFleet] = useState<FleetVehicle[]>([]);
  const [drivers, setDrivers] = useState<ShippingDriverRecord[]>([]);
  const [actionMessage, setActionMessage] = useState("");
  const [contracts] = useState<ContractCompany[]>(() => readLocal(LOGISTICS_CONTRACTS_KEY, MOCK_CONTRACTS));

  useEffect(() => {
    setFleet(readLocal(LOGISTICS_FLEET_KEY, MOCK_FLEET));
    setDrivers(readLocal(SHIPPING_DRIVERS_KEY, [] as ShippingDriverRecord[]));

    const refresh = () => {
      setFleet(readLocal(LOGISTICS_FLEET_KEY, MOCK_FLEET));
      setDrivers(readLocal(SHIPPING_DRIVERS_KEY, [] as ShippingDriverRecord[]));
    };

    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    setMounted(true);

    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    writeLocal(LOGISTICS_FLEET_KEY, fleet);
  }, [fleet, mounted]);

  const metrics = useMemo(() => {
    return {
      total: fleet.length,
      inService: fleet.filter((v) => v.status === "IN_SERVICE").length,
      available: fleet.filter((v) => v.status === "AVAILABLE").length,
      maintenance: fleet.filter((v) => v.status === "MAINTENANCE").length,
    };
  }, [fleet]);

  const updateVehicle = (vehicleId: string, updates: Partial<FleetVehicle>) => {
    setFleet((prev) => prev.map((vehicle) => (vehicle.id === vehicleId ? { ...vehicle, ...updates } : vehicle)));
  };

  const getDriverLabel = (driverId: string | null) => {
    if (!driverId) return "-";
    const found = drivers.find((driver) => driver.id === driverId);
    return found?.name || "-";
  };

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div>
        <BackButton fallback="/admin/logistics" />
        <h1 className="text-2xl font-bold text-[var(--text)] mt-1">{t("logistics.fleet")}</h1>
        <p className="text-slate-500">{t("logistics.fleetSubtitle")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard label={t("logistics.totalFleet")} value={metrics.total} />
        <MetricCard label={t("logistics.statusInService")} value={metrics.inService} accent="text-indigo-600" />
        <MetricCard label={t("logistics.statusAvailable")} value={metrics.available} accent="text-emerald-600" />
        <MetricCard label={t("logistics.statusMaintenance")} value={metrics.maintenance} accent="text-indigo-600" />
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
                <th className="px-4 py-3">{t("logistics.vehicle")}</th>
                <th className="px-4 py-3">{t("logistics.vehicleType")}</th>
                <th className="px-4 py-3">{t("logistics.plateNumber")}</th>
                <th className="px-4 py-3">{t("status")}</th>
                <th className="px-4 py-3">{t("logistics.assignedCompany")}</th>
                <th className="px-4 py-3">{t("orders.assignedDriver")}</th>
                <th className="px-4 py-3">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {fleet.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-[var(--muted)]">
                    {t("noData")}
                  </td>
                </tr>
              ) : (
                fleet.map((vehicle) => (
                  <tr key={vehicle.id} className="hover:bg-[var(--hover-overlay)] transition-colors">
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{vehicle.label}</td>
                    <td className="px-4 py-3">{vehicle.type}</td>
                    <td className="px-4 py-3 font-mono">{vehicle.plateNumber}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${vehicle.status === "IN_SERVICE" ? "bg-indigo-100 text-indigo-700" : vehicle.status === "MAINTENANCE" ? "bg-indigo-100 text-indigo-700" : "bg-emerald-100 text-emerald-700"}`}>
                        {vehicle.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={vehicle.contractId || ""}
                        onChange={(e) => {
                          updateVehicle(vehicle.id, { contractId: e.target.value || null });
                          setActionMessage(`${vehicle.label}: ${t("logistics.assignedCompany")} updated.`);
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
                      <select
                        value={vehicle.driverId || ""}
                        onChange={(e) => {
                          updateVehicle(vehicle.id, { driverId: e.target.value || null });
                          setActionMessage(`${vehicle.label}: driver assignment updated.`);
                        }}
                        className="rounded-md border border-[var(--border)] bg-transparent px-2 py-1 text-xs"
                      >
                        <option value="">{t("orders.unassigned")}</option>
                        {drivers.map((driver) => (
                          <option key={driver.id} value={driver.id}>
                            {driver.name}
                          </option>
                        ))}
                      </select>
                      {vehicle.driverId && (
                        <p className="mt-1 text-xs text-[var(--muted)]">{getDriverLabel(vehicle.driverId)}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          updateVehicle(vehicle.id, { status: fleetStatusCycle(vehicle.status) });
                          setActionMessage(`${vehicle.label}: status updated.`);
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
