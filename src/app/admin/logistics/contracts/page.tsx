'use client';

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/components/I18nContext";
import BackButton from "@/components/admin/BackButton";
import { Button } from "@/components/ui/Button";
import {
  ContractCompany,
  FleetVehicle,
  LOGISTICS_CONTRACTS_KEY,
  LOGISTICS_DRIVERS_KEY,
  LOGISTICS_FLEET_KEY,
  MOCK_CONTRACTS,
  MOCK_FLEET,
  MOCK_OUTSOURCED_DRIVERS,
  OutsourcedDriver,
  readLocal,
  readSelectedOrganization,
  writeLocal,
} from "../data";

export default function LogisticsContractsPage() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [contracts, setContracts] = useState<ContractCompany[]>([]);
  const [fleet, setFleet] = useState<FleetVehicle[]>([]);
  const [drivers, setDrivers] = useState<OutsourcedDriver[]>([]);

  const [selectedContract, setSelectedContract] = useState("");
  const [selectedFleet, setSelectedFleet] = useState("");
  const [selectedDriver, setSelectedDriver] = useState("");
  const [selectedOrg, setSelectedOrg] = useState("Company A");

  useEffect(() => {
    setContracts(readLocal(LOGISTICS_CONTRACTS_KEY, MOCK_CONTRACTS));
    setFleet(readLocal(LOGISTICS_FLEET_KEY, MOCK_FLEET));
    setDrivers(readLocal(LOGISTICS_DRIVERS_KEY, MOCK_OUTSOURCED_DRIVERS));
    setSelectedOrg(readSelectedOrganization());
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    writeLocal(LOGISTICS_CONTRACTS_KEY, contracts);
    writeLocal(LOGISTICS_FLEET_KEY, fleet);
    writeLocal(LOGISTICS_DRIVERS_KEY, drivers);
  }, [contracts, fleet, drivers, mounted]);

  const metrics = useMemo(() => {
    return {
      totalContracts: contracts.length,
      activeContracts: contracts.filter((contract) => contract.active).length,
      fleetAssigned: fleet.filter((vehicle) => Boolean(vehicle.contractId)).length,
      driversAssigned: drivers.filter((driver) => Boolean(driver.contractId)).length,
    };
  }, [contracts, fleet, drivers]);

  const assignFleetToContract = () => {
    if (!selectedContract || !selectedFleet) return;

    setFleet((prev) =>
      prev.map((vehicle) =>
        vehicle.id === selectedFleet ? { ...vehicle, contractId: selectedContract } : vehicle
      )
    );
    setSelectedFleet("");
  };

  const assignDriverToContract = () => {
    if (!selectedContract || !selectedDriver) return;

    setDrivers((prev) =>
      prev.map((driver) =>
        driver.id === selectedDriver ? { ...driver, contractId: selectedContract } : driver
      )
    );
    setSelectedDriver("");
  };

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div>
        <BackButton fallback="/admin/logistics" />
        <h1 className="text-2xl font-bold text-[var(--text)] mt-1">{t("logistics.contracts")}</h1>
        <p className="text-slate-500">{t("logistics.contractsSubtitle")}</p>
        <p className="text-xs text-slate-500 mt-1">{t("organization")}: {selectedOrg}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard label={t("logistics.totalContracts")} value={metrics.totalContracts} />
        <MetricCard label={t("logistics.activeContracts")} value={metrics.activeContracts} accent="text-emerald-600" />
        <MetricCard label={t("logistics.fleetAssigned")} value={metrics.fleetAssigned} accent="text-indigo-600" />
        <MetricCard label={t("logistics.driversAssigned")} value={metrics.driversAssigned} accent="text-cyan-600" />
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select
          value={selectedContract}
          onChange={(e) => setSelectedContract(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
        >
          <option value="">{t("logistics.selectContract")}</option>
          {contracts.map((contract) => (
            <option key={contract.id} value={contract.id}>
              {contract.name}
            </option>
          ))}
        </select>

        <select
          value={selectedFleet}
          onChange={(e) => setSelectedFleet(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
        >
          <option value="">{t("logistics.selectVehicle")}</option>
          {fleet.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.label}
            </option>
          ))}
        </select>

        <select
          value={selectedDriver}
          onChange={(e) => setSelectedDriver(e.target.value)}
          className="rounded-lg border border-[var(--border)] bg-transparent px-3 py-2 text-sm"
        >
          <option value="">{t("logistics.selectDriver")}</option>
          {drivers.map((driver) => (
            <option key={driver.id} value={driver.id}>
              {driver.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <Button
            variant="primary"
            size="sm"
            onClick={assignFleetToContract}
            disabled={!selectedContract || !selectedFleet}
          >
            {t("logistics.assignFleet")}
          </Button>
          <Button
            variant="success"
            size="sm"
            onClick={assignDriverToContract}
            disabled={!selectedContract || !selectedDriver}
          >
            {t("logistics.assignDriver")}
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="bg-[var(--bg)]/50 text-slate-500 border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">{t("logistics.company")}</th>
                <th className="px-4 py-3">{t("logistics.contractCode")}</th>
                <th className="px-4 py-3">{t("status")}</th>
                <th className="px-4 py-3">{t("logistics.fleetAssigned")}</th>
                <th className="px-4 py-3">{t("logistics.driversAssigned")}</th>
                <th className="px-4 py-3">{t("logistics.ratePerDelivery")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {contracts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[var(--muted)]">
                    {t("noData")}
                  </td>
                </tr>
              ) : (
                contracts.map((contract) => (
                  <tr key={contract.id} className="hover:bg-[var(--hover-overlay)]">
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{contract.name}</td>
                    <td className="px-4 py-3 font-mono">{contract.code}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${contract.active ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700"}`}>
                        {contract.active ? t("logistics.statusActive") : t("logistics.statusInactive")}
                      </span>
                    </td>
                    <td className="px-4 py-3">{fleet.filter((vehicle) => vehicle.contractId === contract.id).length}</td>
                    <td className="px-4 py-3">{drivers.filter((driver) => driver.contractId === contract.id).length}</td>
                    <td className="px-4 py-3">EGP {contract.ratePerDelivery}</td>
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
