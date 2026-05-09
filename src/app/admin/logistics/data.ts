export type VehicleType = "CAR" | "VAN" | "TRUCK";
export type FleetStatus = "AVAILABLE" | "IN_SERVICE" | "MAINTENANCE";
export type DriverStatus = "ACTIVE" | "INACTIVE";
export type LedgerType = "CREDIT" | "DEBIT";

export interface FleetVehicle {
  id: string;
  label: string;
  type: VehicleType;
  plateNumber: string;
  status: FleetStatus;
  contractId: string | null;
  driverId: string | null;
}

export interface OutsourcedDriver {
  id: string;
  name: string;
  phone: string;
  ownVehicleType: VehicleType;
  status: DriverStatus;
  contractId: string | null;
}

export interface ContractCompany {
  id: string;
  name: string;
  code: string;
  ratePerDelivery: number;
  active: boolean;
  fleetIds: string[];
  driverIds: string[];
}

export interface LogisticsLedgerEntry {
  id: string;
  contractId: string;
  type: LedgerType;
  amount: number;
  note: string;
  date: string;
  status: "PENDING" | "PAID";
}

export const LOGISTICS_FLEET_KEY = "logistics_module_fleet_v1";
export const LOGISTICS_DRIVERS_KEY = "logistics_module_outsourced_drivers_v1";
export const LOGISTICS_CONTRACTS_KEY = "logistics_module_contracts_v1";
export const LOGISTICS_LEDGER_KEY = "logistics_module_ledger_v1";
export const SHIPPING_ORDERS_KEY = "logistics_demo_orders_v1";
export const SHIPPING_DRIVERS_KEY = "logistics_demo_drivers_v1";
export const SELECTED_ORG_KEY = "org";

export interface ShippingOrderRecord {
  id: string;
  status: string;
  amount: number;
  outsourcedDriverCompany?: string | null;
  driverId?: string | null;
  driverName?: string | null;
}

export interface ShippingDriverRecord {
  id: string;
  name: string;
  status?: string;
  outsourced?: boolean;
  company?: string;
  vehicleType?: string;
}

export const MOCK_CONTRACTS: ContractCompany[] = [
  {
    id: "ctr_1",
    name: "Amazon",
    code: "AMZ-EG",
    ratePerDelivery: 42,
    active: true,
    fleetIds: ["veh_2"],
    driverIds: ["odr_1"],
  },
  {
    id: "ctr_2",
    name: "Noon",
    code: "NON-EG",
    ratePerDelivery: 37,
    active: true,
    fleetIds: ["veh_4"],
    driverIds: ["odr_2", "odr_3"],
  },
  {
    id: "ctr_3",
    name: "Jumia",
    code: "JUM-EG",
    ratePerDelivery: 35,
    active: false,
    fleetIds: [],
    driverIds: [],
  },
];

export const MOCK_FLEET: FleetVehicle[] = [
  {
    id: "veh_1",
    label: "City Runner 01",
    type: "CAR",
    plateNumber: "CRO-1245",
    status: "AVAILABLE",
    contractId: null,
    driverId: null,
  },
  {
    id: "veh_2",
    label: "Metro Van 12",
    type: "VAN",
    plateNumber: "MVN-9321",
    status: "IN_SERVICE",
    contractId: "ctr_1",
    driverId: "drv_1",
  },
  {
    id: "veh_3",
    label: "Cargo Truck 07",
    type: "TRUCK",
    plateNumber: "CTK-7088",
    status: "MAINTENANCE",
    contractId: null,
    driverId: null,
  },
  {
    id: "veh_4",
    label: "Speed Van 03",
    type: "VAN",
    plateNumber: "SVN-3314",
    status: "IN_SERVICE",
    contractId: "ctr_2",
    driverId: "drv_3",
  },
];

export const MOCK_OUTSOURCED_DRIVERS: OutsourcedDriver[] = [
  {
    id: "odr_1",
    name: "Mostafa Adel",
    phone: "01002223331",
    ownVehicleType: "VAN",
    status: "ACTIVE",
    contractId: "ctr_1",
  },
  {
    id: "odr_2",
    name: "Ahmed Salah",
    phone: "01002223332",
    ownVehicleType: "CAR",
    status: "ACTIVE",
    contractId: "ctr_2",
  },
  {
    id: "odr_3",
    name: "Khaled Hany",
    phone: "01002223333",
    ownVehicleType: "TRUCK",
    status: "ACTIVE",
    contractId: "ctr_2",
  },
  {
    id: "odr_4",
    name: "Walid Tarek",
    phone: "01002223334",
    ownVehicleType: "CAR",
    status: "INACTIVE",
    contractId: null,
  },
];

export const MOCK_LEDGER: LogisticsLedgerEntry[] = [
  {
    id: "led_1",
    contractId: "ctr_1",
    type: "CREDIT",
    amount: 24500,
    note: "Weekly delivery revenue",
    date: "2026-04-10T08:00:00.000Z",
    status: "PAID",
  },
  {
    id: "led_2",
    contractId: "ctr_2",
    type: "DEBIT",
    amount: 9200,
    note: "Outsourced driver payout",
    date: "2026-04-12T10:30:00.000Z",
    status: "PENDING",
  },
  {
    id: "led_3",
    contractId: "ctr_2",
    type: "CREDIT",
    amount: 18750,
    note: "Bulk transport settlement",
    date: "2026-04-14T12:15:00.000Z",
    status: "PENDING",
  },
];

export function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }

    const parsed: unknown = JSON.parse(raw);

    if (Array.isArray(fallback)) {
      return (Array.isArray(parsed) ? parsed : fallback) as T;
    }

    if (fallback !== null && typeof fallback === "object") {
      return (parsed !== null && typeof parsed === "object" ? parsed : fallback) as T;
    }

    return (typeof parsed === typeof fallback ? parsed : fallback) as T;
  } catch {
    return fallback;
  }
}

export function writeLocal<T>(key: string, value: T) {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(key, JSON.stringify(value));
}

export function fleetStatusCycle(status: FleetStatus): FleetStatus {
  if (status === "AVAILABLE") return "IN_SERVICE";
  if (status === "IN_SERVICE") return "MAINTENANCE";
  return "AVAILABLE";
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function normalizeVehicleType(value: string): VehicleType {
  const v = value.trim().toUpperCase();
  if (v.includes("TRUCK")) return "TRUCK";
  if (v.includes("VAN")) return "VAN";
  return "CAR";
}

export function readSelectedOrganization(): string {
  if (typeof window === "undefined") {
    return "Company A";
  }
  return localStorage.getItem(SELECTED_ORG_KEY) || "Company A";
}

export function readShippingOrdersForLogistics(): ShippingOrderRecord[] {
  return readLocal<ShippingOrderRecord[]>(SHIPPING_ORDERS_KEY, []);
}

export function readShippingDriversForLogistics(): ShippingDriverRecord[] {
  return readLocal<ShippingDriverRecord[]>(SHIPPING_DRIVERS_KEY, []);
}

export function mapShippingOutsourcedDriversToLogistics(
  shippingDrivers: ShippingDriverRecord[]
): OutsourcedDriver[] {
  return shippingDrivers
    .filter((driver) => Boolean(driver.outsourced))
    .map((driver) => ({
      id: `odr_sync_${driver.id}`,
      name: driver.name,
      phone: "",
      ownVehicleType: normalizeVehicleType(driver.vehicleType || "CAR"),
      status: driver.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
      contractId: null,
    }));
}
