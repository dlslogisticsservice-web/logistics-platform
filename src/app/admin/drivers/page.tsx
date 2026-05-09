'use client';

import { FormEvent, useEffect, useMemo, useState } from "react";
import { MapPin, MoreVertical, PhoneCall } from "lucide-react";
import { useOrg } from "@/context/OrgContext";
import { useTranslation } from "@/components/I18nContext";
import BackButton from "@/components/admin/BackButton";
import { isDeliveredShipmentStatus, isDeliveryActiveShipmentStatus, type ShipmentStatus } from "@/lib/orders/status";
import { Button } from "@/components/ui/Button";

type DriverStatus = "AVAILABLE" | "BUSY";

interface DriverRecord {
  id: string;
  name: string;
  status: DriverStatus;
  outsourced: boolean;
  company?: string;
  phone?: string;
  vehicleType?: string;
  deliveryFeePerOrder?: number;
  bonusPercentage?: number;
  baseSalary?: number;
}

interface OrderRecord {
  id: string;
  driverId: string | null;
  status: ShipmentStatus;
}

const DRIVERS_STORAGE_KEY = "logistics_demo_drivers_v1";
const ORDERS_STORAGE_KEY = "logistics_demo_orders_v1";

const MOCK_DRIVERS: DriverRecord[] = [
  { id: "drv_1", name: "Ahmed Hassan", status: "BUSY", outsourced: false, phone: "+20 109 000 1123", vehicleType: "MOTORCYCLE" },
  { id: "drv_2", name: "Ali Mostafa", status: "BUSY", outsourced: false, phone: "+20 102 222 3344", vehicleType: "CAR" },
  { id: "drv_3", name: "Omar Khaled", status: "BUSY", outsourced: true, company: "Swift Outsource", phone: "+20 101 555 6677", vehicleType: "TRUCK" },
  { id: "drv_4", name: "Kareem Hany", status: "AVAILABLE", outsourced: false, phone: "+20 111 888 9999", vehicleType: "VAN" },
  { id: "drv_5", name: "Mazen Adel", status: "AVAILABLE", outsourced: true, company: "Rapid Partner", phone: "+20 105 444 5566", vehicleType: "CAR" },
];

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(fallback) && !Array.isArray(parsed) ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

function createNextDriverId(existingDrivers: DriverRecord[]) {
  let cursor = existingDrivers.length + 1;
  let candidate = `drv_local_${cursor}`;

  while (existingDrivers.some((driver) => driver.id === candidate)) {
    cursor += 1;
    candidate = `drv_local_${cursor}`;
  }

  return candidate;
}

function getDriverAvatar(name: string) {
  const encoded = encodeURIComponent(name || "Driver");
  return `https://ui-avatars.com/api/?name=${encoded}&background=1A1D22&color=EFFF3A&bold=true`;
}

export default function DriversPage() {
  const { currentPlan } = useOrg();
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [drivers, setDrivers] = useState<DriverRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [actionMessage, setActionMessage] = useState("");
  const [addingDriver, setAddingDriver] = useState(false);
  const [newDriver, setNewDriver] = useState({ name: "", phone: "", vehicleType: "CAR" });

  useEffect(() => {
    const refresh = () => {
      setDrivers(readJson(DRIVERS_STORAGE_KEY, MOCK_DRIVERS));
      setOrders(readJson(ORDERS_STORAGE_KEY, [] as OrderRecord[]));
    };

    refresh();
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
    localStorage.setItem(DRIVERS_STORAGE_KEY, JSON.stringify(drivers));
  }, [drivers, mounted]);

  const handleAddDriver = () => {
    if (currentPlan === "free" && drivers.length >= 3) {
      alert(t("driverLimitReachedAlert"));
      return;
    }
    setAddingDriver((prev) => !prev);
  };

  const driverStats = useMemo(() => {
    return drivers.map((driver) => {
      const assignedOrders = orders.filter((order) => order.driverId === driver.id && isDeliveryActiveShipmentStatus(order.status)).length;
      const completedOrders = orders.filter((order) => order.driverId === driver.id && isDeliveredShipmentStatus(order.status)).length;
      const all = orders.filter((order) => order.driverId === driver.id).length;
      return {
        ...driver,
        assignedOrders,
        completedOrders,
        completionRate: all > 0 ? Math.round((completedOrders / all) * 100) : 0,
      };
    });
  }, [drivers, orders]);

  const toggleDriverAvailability = (driverId: string) => {
    setDrivers((prev) =>
      prev.map((driver) =>
        driver.id === driverId
          ? { ...driver, status: driver.status === "AVAILABLE" ? "BUSY" : "AVAILABLE" }
          : driver
      )
    );
    const selected = drivers.find((driver) => driver.id === driverId);
    if (selected) {
      setActionMessage(`${selected.name}: ${t("status")} updated.`);
    }
  };

  const createDriver = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newDriver.name.trim() || !newDriver.phone.trim()) {
      setActionMessage("Name and phone are required.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    let createdName = "";
    setDrivers((prev) => {
      const created: DriverRecord = {
        id: createNextDriverId(prev),
        name: newDriver.name.trim(),
        phone: newDriver.phone.trim(),
        vehicleType: newDriver.vehicleType,
        status: "AVAILABLE",
        outsourced: false,
        deliveryFeePerOrder: Number(formData.get("deliveryFeePerOrder")) || 45,
        bonusPercentage: Number(formData.get("bonusPercentage")) || 0,
        baseSalary: Number(formData.get("baseSalary")) || 0,
      };
      createdName = created.name;
      return [created, ...prev];
    });
    setNewDriver({ name: "", phone: "", vehicleType: "CAR" });
    setAddingDriver(false);
    setActionMessage(`${createdName} added.`);
  };

  const isFreePlan = currentPlan === "free";
  const addLimitReached = isFreePlan && drivers.length >= 3;
  const visibleDrivers = isFreePlan ? driverStats.slice(0, 3) : driverStats;
  const availableCount = visibleDrivers.filter((driver) => driver.status === "AVAILABLE").length;
  const busyCount = visibleDrivers.filter((driver) => driver.status === "BUSY").length;
  const assignedCount = visibleDrivers.reduce((sum, driver) => sum + driver.assignedOrders, 0);

  if (!mounted) return null;

  return (
    <div className="ds-page space-y-6">
      <div>
        <BackButton fallback="/admin" />
      </div>

      {/* 🟢 Header with Add Driver Button */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-white">
          {t("drivers")}
        </h1>
        <Button
          variant={addLimitReached ? 'ghost' : 'primary'}
          size="sm"
          onClick={handleAddDriver}
          disabled={addLimitReached}
          title={addLimitReached ? t("driverLimitReached") : ""}
        >
          + {t("addDriver")}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="ds-kpi">
          <div className="ds-label">Available Drivers</div>
          <div className="ds-value">{availableCount}</div>
          <div className="ds-trend">Ready to dispatch</div>
        </div>
        <div className="ds-kpi">
          <div className="ds-label">Busy Drivers</div>
          <div className="ds-value">{busyCount}</div>
          <div className="ds-trend">Active in delivery</div>
        </div>
        <div className="ds-kpi">
          <div className="ds-label">Assigned Orders</div>
          <div className="ds-value">{assignedCount}</div>
          <div className="ds-trend">Current workload</div>
        </div>
      </div>

      {actionMessage && (
        <div className="rounded-lg border px-4 py-2 text-sm" style={{borderColor:'var(--border)',background:'var(--card)',color:'var(--text-muted)'}}>
          {actionMessage}
        </div>
      )}

      {addingDriver && (
        <form onSubmit={createDriver} className="grid grid-cols-1 gap-3 ds-card p-5 md:grid-cols-4">
          <input
            value={newDriver.name}
            onChange={(e) => setNewDriver((prev) => ({ ...prev, name: e.target.value }))}
            placeholder={t("name")}
            className="rounded-lg border px-3 py-2 text-sm"
            style={{borderColor:'var(--border)',background:'var(--bg)',color:'var(--text)'}}
          />
          <input
            value={newDriver.phone}
            onChange={(e) => setNewDriver((prev) => ({ ...prev, phone: e.target.value }))}
            placeholder={t("phone")}
            className="rounded-lg border px-3 py-2 text-sm"
            style={{borderColor:'var(--border)',background:'var(--bg)',color:'var(--text)'}}
          />
          <select
            value={newDriver.vehicleType}
            onChange={(e) => setNewDriver((prev) => ({ ...prev, vehicleType: e.target.value }))}
            className="rounded-lg border px-3 py-2 text-sm"
            style={{borderColor:'var(--border)',background:'var(--bg)',color:'var(--text)'}}
          >
            <option value="CAR">CAR</option>
            <option value="VAN">VAN</option>
            <option value="TRUCK">TRUCK</option>
          </select>
          <Button type="submit" variant="primary" size="sm">
            Save Driver
          </Button>
          {/* Salary settings */}
          <div style={{ gridColumn:"1/-1", marginTop: 4, padding: 14, background: "var(--input-bg-alt)", borderRadius: 12, border: "1px solid var(--border)" }}>
            <p style={{ margin:"0 0 10px", fontWeight:700, fontSize:13, color:"var(--text)" }}>💵 إعدادات الراتب</p>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10 }}>
              <div>
                <label style={{ display:"block", fontSize:11, color:"var(--muted)", marginBottom:4, fontWeight:600 }}>سعر الأوردر (EGP)</label>
                <input type="number" name="deliveryFeePerOrder" defaultValue={45} min={0}
                  style={{ width:"100%", background:"var(--input-bg)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 10px", color:"var(--text)", fontSize:13, boxSizing:"border-box" as const }} />
              </div>
              <div>
                <label style={{ display:"block", fontSize:11, color:"var(--muted)", marginBottom:4, fontWeight:600 }}>نسبة البونص %</label>
                <input type="number" name="bonusPercentage" defaultValue={0} min={0} max={100}
                  style={{ width:"100%", background:"var(--input-bg)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 10px", color:"var(--text)", fontSize:13, boxSizing:"border-box" as const }} />
              </div>
              <div>
                <label style={{ display:"block", fontSize:11, color:"var(--muted)", marginBottom:4, fontWeight:600 }}>راتب أساسي (EGP)</label>
                <input type="number" name="baseSalary" defaultValue={0} min={0}
                  style={{ width:"100%", background:"var(--input-bg)", border:"1px solid var(--border)", borderRadius:8, padding:"8px 10px", color:"var(--text)", fontSize:13, boxSizing:"border-box" as const }} />
              </div>
            </div>
          </div>
        </form>
      )}

      {/* 🟢 Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">

        {visibleDrivers.map((driver, i) => (
          <div
            key={`${driver.id}-${i}`}
            className="ds-card space-y-4 p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getDriverAvatar(driver.name)}
                  alt={driver.name}
                  className="h-11 w-11 rounded-full border border-[#2f3540]"
                />
                <div className="min-w-0">
                  <h2 className="font-bold text-lg text-white truncate">{driver.name}</h2>
                  <p className="text-[#9CA3AF] text-sm truncate">{driver.phone}</p>
                </div>
              </div>
              <Button variant="ghost" size="icon" title="More actions">
                <MoreVertical size={16} />
              </Button>
            </div>

            {/* 🟢 Status */}
            <div className="flex justify-between text-sm">
              <span className="text-[#9CA3AF]">
                {t("status")}
              </span>
              <span className={`font-medium ${driver.status === "AVAILABLE" ? "text-[#22C55E]" : "text-[#F59E0B]"}`}>
                {driver.status}
              </span>
            </div>

            {/* 🟢 Vehicle */}
            <div className="flex justify-between text-sm">
              <span className="text-[#9CA3AF]">
                {t("vehicle")}
              </span>
              <span className="font-medium text-white">
                {driver.vehicleType || "-"}
              </span>
            </div>

            {/* 🟢 Orders */}
            <div className="flex justify-between text-sm">
              <span className="text-[#9CA3AF]">
                {t("orders")}
              </span>
              <span className="font-medium text-white">
                {driver.assignedOrders}
              </span>
            </div>

            <div className="flex justify-between text-sm">
              <span className="text-[#9CA3AF]">Completion</span>
              <span className="font-medium text-white">{driver.completionRate}%</span>
            </div>

            <div className="mt-1 flex items-center gap-2">
              <a
                href={`tel:${driver.phone || ""}`}
                className="rounded-xl border border-[#2e3540] p-2 text-[#9CA3AF] hover:text-white hover:border-[#465066] ds-fade"
                title="Call driver"
              >
                <PhoneCall size={14} />
              </a>
              <a
                href="/admin/tracking"
                className="rounded-xl border p-2 ds-fade"
                style={{borderColor:'var(--border)',color:'var(--text-muted)'}}
                title="View on map"
              >
                <MapPin size={14} />
              </a>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => toggleDriverAvailability(driver.id)}
              >
                {driver.status === "AVAILABLE" ? "Mark Busy" : "Mark Available"}
              </Button>
              <a href="/admin/driver-settlements" className="flex-1 rounded-xl bg-[#EFFF3A] py-2 text-center text-sm font-semibold text-[#171b12] transition hover:brightness-105">
                {t("settleDriver")}
              </a>
            </div>
          </div>
        ))}

      </div>

      {isFreePlan && (
        <div className="mt-6 rounded-2xl border p-5 shadow-sm" style={{borderColor:'color-mix(in srgb, var(--warning) 40%, var(--border))',background:'color-mix(in srgb, var(--warning) 10%, var(--card))'}}>
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-[#facc15]">
                {t("upgradeRequired")}
              </h3>
              <div className="mt-2 text-sm text-[#f6e08a]">
                <p>{t("freePlanDriversLimit")}</p>
              </div>
              <div className="mt-4">
                <div className="-mx-2 -my-1.5 flex">
                  <Button type="button" variant="primary" size="sm">
                    {t("upgradeToPro")}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}