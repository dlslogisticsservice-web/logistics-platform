'use client';

import { useEffect, useMemo, useState } from "react";
import { Boxes, FileText, Receipt, Truck } from "lucide-react";
import BackButton from "@/components/admin/BackButton";
import { useTranslation } from "@/components/I18nContext";
import {
  LOGISTICS_CONTRACTS_KEY,
  LOGISTICS_DRIVERS_KEY,
  LOGISTICS_FLEET_KEY,
  LOGISTICS_LEDGER_KEY,
  ContractCompany,
  FleetVehicle,
  LogisticsLedgerEntry,
  OutsourcedDriver,
  MOCK_CONTRACTS,
  MOCK_FLEET,
  MOCK_LEDGER,
  MOCK_OUTSOURCED_DRIVERS,
  readSelectedOrganization,
  readShippingDriversForLogistics,
  readShippingOrdersForLogistics,
  readLocal,
} from "./data";

export default function LogisticsPage() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [fleet, setFleet] = useState<FleetVehicle[]>([]);
  const [drivers, setDrivers] = useState<OutsourcedDriver[]>([]);
  const [contracts, setContracts] = useState<ContractCompany[]>([]);
  const [ledger, setLedger] = useState<LogisticsLedgerEntry[]>([]);
  const [selectedOrg, setSelectedOrg] = useState("Company A");
  const [shippingOrders, setShippingOrders] = useState(0);
  const [shippingOutsourcedDrivers, setShippingOutsourcedDrivers] = useState(0);

  useEffect(() => {
    setFleet(readLocal(LOGISTICS_FLEET_KEY, MOCK_FLEET));
    setDrivers(readLocal(LOGISTICS_DRIVERS_KEY, MOCK_OUTSOURCED_DRIVERS));
    setContracts(readLocal(LOGISTICS_CONTRACTS_KEY, MOCK_CONTRACTS));
    setLedger(readLocal(LOGISTICS_LEDGER_KEY, MOCK_LEDGER));
    setSelectedOrg(readSelectedOrganization());

    const integratedOrders = readShippingOrdersForLogistics();
    const integratedDrivers = readShippingDriversForLogistics();
    setShippingOrders(integratedOrders.length);
    setShippingOutsourcedDrivers(integratedDrivers.filter((d) => Boolean(d.outsourced)).length);
    setMounted(true);
  }, []);

  const summary = useMemo(() => {
    const activeFleet = fleet.filter((v) => v.status === "IN_SERVICE").length;
    const activeContracts = contracts.filter((c) => c.active).length;
    const activeDrivers = drivers.filter((d) => d.status === "ACTIVE").length;
    const pendingLedger = ledger.filter((l) => l.status === "PENDING").length;

    return {
      totalFleet: fleet.length,
      activeFleet,
      activeContracts,
      activeDrivers,
      pendingLedger,
    };
  }, [fleet, contracts, drivers, ledger]);

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <BackButton fallback="/admin" />
          <h1 className="text-2xl font-bold text-[var(--text)] mt-1">{t("logistics.module")}</h1>
          <p className="text-slate-500">{t("logistics.dashboardSubtitle")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-[var(--muted)]">{t("logistics.totalFleet")}</p>
          <p className="text-3xl font-bold text-[var(--text)] mt-2">{summary.totalFleet}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-[var(--muted)]">{t("logistics.activeFleet")}</p>
          <p className="text-3xl font-bold text-indigo-600 mt-2">{summary.activeFleet}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-[var(--muted)]">{t("logistics.activeContracts")}</p>
          <p className="text-3xl font-bold text-cyan-600 mt-2">{summary.activeContracts}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-[var(--muted)]">{t("logistics.pendingEntries")}</p>
          <p className="text-3xl font-bold text-indigo-600 mt-2">{summary.pendingLedger}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <a href="/admin/logistics/fleet" className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm transition-colors hover:border-indigo-500 dark:border-slate-800 dark:bg-slate-900">
          <Truck className="text-indigo-600 mb-3" size={22} />
          <h2 className="font-semibold text-[var(--text)]">{t("logistics.fleet")}</h2>
          <p className="text-sm text-slate-500 mt-1">{t("logistics.fleetSubtitle")}</p>
        </a>

        <a href="/admin/logistics/drivers" className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm transition-colors hover:border-indigo-500 dark:border-slate-800 dark:bg-slate-900">
          <Boxes className="text-indigo-600 mb-3" size={22} />
          <h2 className="font-semibold text-[var(--text)]">{t("logistics.drivers")}</h2>
          <p className="text-sm text-slate-500 mt-1">{t("logistics.driversSubtitle")}</p>
        </a>

        <a href="/admin/logistics/contracts" className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm transition-colors hover:border-indigo-500 dark:border-slate-800 dark:bg-slate-900">
          <FileText className="text-indigo-600 mb-3" size={22} />
          <h2 className="font-semibold text-[var(--text)]">{t("logistics.contracts")}</h2>
          <p className="text-sm text-slate-500 mt-1">{t("logistics.contractsSubtitle")}</p>
        </a>

        <a href="/admin/logistics/accounting" className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm transition-colors hover:border-indigo-500 dark:border-slate-800 dark:bg-slate-900">
          <Receipt className="text-indigo-600 mb-3" size={22} />
          <h2 className="font-semibold text-[var(--text)]">{t("logistics.logisticsAccounting")}</h2>
          <p className="text-sm text-slate-500 mt-1">{t("logistics.logisticsAccountingSubtitle")}</p>
        </a>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-semibold text-[var(--text)]">{t("logistics.quickHealth")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 text-sm">
          <div className="rounded-lg bg-[var(--input-bg-alt)]/50 p-3">
            <p className="text-slate-500">{t("logistics.outsourcedDrivers")}</p>
            <p className="font-bold text-[var(--text)]">{summary.activeDrivers}</p>
          </div>
          <div className="rounded-lg bg-[var(--input-bg-alt)]/50 p-3">
            <p className="text-slate-500">{t("logistics.contracts")}</p>
            <p className="font-bold text-[var(--text)]">{contracts.length}</p>
          </div>
          <div className="rounded-lg bg-[var(--input-bg-alt)]/50 p-3">
            <p className="text-slate-500">{t("logistics.fleet")}</p>
            <p className="font-bold text-[var(--text)]">{fleet.length}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-[var(--card)] p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-semibold text-[var(--text)]">{t("logistics.integrationTitle")}</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 text-sm">
          <div className="rounded-lg bg-[var(--input-bg-alt)]/50 p-3">
            <p className="text-slate-500">{t("orders")}</p>
            <p className="font-bold text-[var(--text)]">{shippingOrders}</p>
          </div>
          <div className="rounded-lg bg-[var(--input-bg-alt)]/50 p-3">
            <p className="text-slate-500">{t("logistics.integratedOutsourced")}</p>
            <p className="font-bold text-[var(--text)]">{shippingOutsourcedDrivers}</p>
          </div>
          <div className="rounded-lg bg-[var(--input-bg-alt)]/50 p-3">
            <p className="text-slate-500">{t("organizations")}</p>
            <p className="font-bold text-[var(--text)]">{selectedOrg}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
