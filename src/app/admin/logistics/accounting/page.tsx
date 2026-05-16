'use client';

import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/components/I18nContext";
import BackButton from "@/components/admin/BackButton";
import { Button } from "@/components/ui/Button";
import {
  ContractCompany,
  LOGISTICS_CONTRACTS_KEY,
  LOGISTICS_LEDGER_KEY,
  LogisticsLedgerEntry,
  MOCK_CONTRACTS,
  MOCK_LEDGER,
  formatMoney,
  readLocal,
  readShippingOrdersForLogistics,
  writeLocal,
} from "../data";

const DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "UTC",
});

function formatDate(value: string): string {
  return DATE_FORMATTER.format(new Date(value));
}

export default function LogisticsAccountingPage() {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [ledger, setLedger] = useState<LogisticsLedgerEntry[]>([]);
  const [contracts] = useState<ContractCompany[]>(() => readLocal(LOGISTICS_CONTRACTS_KEY, MOCK_CONTRACTS));
  const [shippingCod, setShippingCod] = useState(0);

  useEffect(() => {
    setLedger(readLocal(LOGISTICS_LEDGER_KEY, MOCK_LEDGER));
    const shippingOrders = readShippingOrdersForLogistics();
    setShippingCod(shippingOrders.filter((order) => order.status === "DELIVERED").reduce((sum, order) => sum + Number(order.amount || 0), 0));
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    writeLocal(LOGISTICS_LEDGER_KEY, ledger);
  }, [ledger, mounted]);

  const metrics = useMemo(() => {
    const totalCredit = ledger.filter((entry) => entry.type === "CREDIT").reduce((sum, entry) => sum + entry.amount, 0);
    const totalDebit = ledger.filter((entry) => entry.type === "DEBIT").reduce((sum, entry) => sum + entry.amount, 0);
    const pending = ledger.filter((entry) => entry.status === "PENDING").length;
    return {
      totalCredit,
      totalDebit,
      balance: totalCredit - totalDebit,
      pending,
    };
  }, [ledger]);

  const markAsPaid = (id: string) => {
    setLedger((prev) => prev.map((entry) => (entry.id === id ? { ...entry, status: "PAID" } : entry)));
  };

  const getContractName = (contractId: string) => {
    return contracts.find((contract) => contract.id === contractId)?.name || "-";
  };

  if (!mounted) return null;

  return (
    <div className="space-y-6">
      <div>
        <BackButton fallback="/admin/logistics" />
        <h1 className="text-2xl font-bold text-[var(--text)] mt-1">{t("logistics.logisticsAccounting")}</h1>
        <p className="text-slate-500">{t("logistics.logisticsAccountingSubtitle")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard label={t("logistics.totalIncome")} value={`EGP ${formatMoney(metrics.totalCredit)}`} />
        <MetricCard label={t("logistics.totalPayouts")} value={`EGP ${formatMoney(metrics.totalDebit)}`} accent="text-rose-600" />
        <MetricCard label={t("logistics.balance")} value={`EGP ${formatMoney(metrics.balance)}`} accent="text-emerald-600" />
        <MetricCard label={t("logistics.pendingEntries")} value={`${metrics.pending}`} accent="text-indigo-600" />
      </div>

      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-900/10 p-4 text-sm">
        <p className="text-emerald-700 dark:text-emerald-300 font-semibold">{t("logistics.separateAccountingNote")}</p>
        <p className="text-emerald-700/90 dark:text-emerald-300/90 mt-1">
          {t("logistics.shippingReference")}: EGP {formatMoney(shippingCod)}
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="bg-[var(--bg)]/50 text-slate-500 border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">{t("date")}</th>
                <th className="px-4 py-3">{t("logistics.company")}</th>
                <th className="px-4 py-3">{t("logistics.entryType")}</th>
                <th className="px-4 py-3">{t("amount")}</th>
                <th className="px-4 py-3">{t("status")}</th>
                <th className="px-4 py-3">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[var(--muted)]">
                    {t("noData")}
                  </td>
                </tr>
              ) : (
                ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[var(--hover-overlay)]">
                    <td className="px-4 py-3">{formatDate(entry.date)}</td>
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{getContractName(entry.contractId)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${entry.type === "CREDIT" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                        {entry.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold">EGP {formatMoney(entry.amount)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${entry.status === "PAID" ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700"}`}>
                        {entry.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {entry.status === "PENDING" ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => markAsPaid(entry.id)}
                        >
                          {t("logistics.markPaid")}
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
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

function MetricCard({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-sm">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${accent || "text-[var(--text)]"}`}>{value}</p>
    </div>
  );
}
