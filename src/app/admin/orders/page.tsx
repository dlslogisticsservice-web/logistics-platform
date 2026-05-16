'use client';

import { ChangeEvent, FormEvent, Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RotateCw, Truck, Upload, Download, Clock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import BackButton from "@/components/admin/BackButton";
import { useTranslation } from "@/components/I18nContext";
import { fetchWithClientCache, invalidateClientCache } from "@/lib/http/clientCache";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import {
  getShipmentStatusLabel,
  getAllowedNextStatuses,
  isAssignableShipmentStatus,
  isDeliveredShipmentStatus,
  isDeliveryActiveShipmentStatus,
  isSupportedShipmentStatus,
  isValidTransition,
  normalizeShipmentStatus,
  LEGACY_STATUS_FLOW,
  STATUS_LABELS,
  type ShipmentStatus,
} from "@/lib/orders/status";
import { SHIPMENT_STATUS_FLOW } from "@/modules/orders/shipment_status/constants";

interface StatusHistoryEntry {
  status: string;
  timestamp?: string;
  createdAt?: string;
  note?: string | null;
}

interface Driver {
  id: string;
  name: string;
  status: "AVAILABLE" | "BUSY";
  outsourced: boolean;
  company?: string;
}

interface Merchant {
  id: string;
  name: string;
  companyName?: string | null;
  shippingStatus?: string | null;
  isActive?: boolean;
}

interface LogisticsOrder {
  id: string;
  trackingId: string;
  latitude?: number | null;
  longitude?: number | null;
  orderType?: string;
  zone?: string;
  city?: string;
  customer: string;
  customerPhone: string;
  address: string;
  status: ShipmentStatus;
  merchantId: string;
  merchantName: string;
  amount: number;
  codCollected: number;
  createdAt: string;
  outsourcedDriverCompany?: string | null;
  driverSettled: boolean;
  merchantSettled: boolean;
  organizationId?: string;
  organizationName?: string;
  notes?: string;
  manualOverride?: boolean;
  manualOverrideAt?: string | null;
  statusHistory?: StatusHistoryEntry[];
  driver?: {
    id?: string;
    name?: string | null;
  } | null;
}

interface BulkImportError {
  row: number;
  reason: string;
  data?: Record<string, unknown>;
  parsedData?: Record<string, unknown>;
  rawData?: Record<string, unknown>;
}

interface BulkImportSummary {
  successCount: number;
  failedCount: number;
  totalCount: number;
}

interface ApiOrderRecord {
  id?: string;
  trackingId?: string;
  latitude?: number | null;
  longitude?: number | null;
  zone?: string;
  city?: string;
  area?: string;
  governorate?: string;
  customerName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  status?: string;
  driverId?: string | null;
  driver?: { id?: string; name?: string | null } | null;
  merchantId?: string;
  merchant?: { id?: string; companyName?: string | null; name?: string | null } | null;
  codAmount?: number;
  amount?: number;
  createdAt?: string;
  notes?: string;
  manualOverride?: boolean;
  manualOverrideAt?: string | null;
}

type AutoAssignInsight = {
  label: string;
  etaMinutes: number;
  load: number;
  cluster: string;
};

const MANUAL_OVERRIDE_CAPACITY_LIMIT = 25;

function pseudoCoordinate(seed: string, axis: "lat" | "lng"): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }

  const normalized = Math.abs(hash % 1000) / 1000;
  if (axis === "lat") {
    return 30.0 + normalized * 0.2;
  }
  return 31.1 + normalized * 0.3;
}

function mapApiOrderToLogisticsOrder(order: ApiOrderRecord): LogisticsOrder {
  const id = order.id || order.trackingId || `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const trackingId = order.trackingId || id;
  const amount = Number(order.codAmount ?? order.amount ?? 0);

  return {
    id,
    trackingId,
    latitude: Number.isFinite(Number(order.latitude)) ? Number(order.latitude) : null,
    longitude: Number.isFinite(Number(order.longitude)) ? Number(order.longitude) : null,
    zone: String(order.zone || order.area || order.governorate || ""),
    city: String(order.city || order.governorate || ""),
    customer: String(order.customerName || "Unknown Customer"),
    customerPhone: String(order.customerPhone || ""),
    address: String(order.deliveryAddress || ""),
    status: normalizeShipmentStatus(String(order.status || "CREATED")),
    merchantId: order.merchantId || order.merchant?.id || "",
    merchantName: String(order.merchant?.name || order.merchant?.companyName || (order as any).merchantName || ""),
    amount: Number.isFinite(amount) ? amount : 0,
    codCollected: isDeliveredShipmentStatus(String(order.status || "")) ? (Number.isFinite(amount) ? amount : 0) : 0,
    createdAt: order.createdAt || new Date().toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
    notes: String(order.notes || ""),
    manualOverride: Boolean(order.manualOverride),
    manualOverrideAt: typeof order.manualOverrideAt === "string" ? order.manualOverrideAt : null,
    driver: order.driver ? { id: String(order.driver.id || ""), name: order.driver.name || null } : null,
  };
}

const STATUS_FLOW: ShipmentStatus[] = [...SHIPMENT_STATUS_FLOW];

const MOCK_DRIVERS: Driver[] = [
  { id: "drv_1", name: "Ahmed Hassan", status: "BUSY", outsourced: false },
  { id: "drv_2", name: "Ali Mostafa", status: "BUSY", outsourced: false },
  { id: "drv_3", name: "Omar Khaled", status: "BUSY", outsourced: true, company: "Swift Outsource" },
  { id: "drv_4", name: "Kareem Hany", status: "AVAILABLE", outsourced: false },
  { id: "drv_5", name: "Mazen Adel", status: "AVAILABLE", outsourced: true, company: "Rapid Partner" },
];

const MOCK_ORDERS: LogisticsOrder[] = [
  {
    id: "ord_1001",
    trackingId: "TRK-1001",
    customer: "Mahmoud Adel",
    customerPhone: "01012345670",
    address: "Nasr City, Cairo",
    status: "DELIVERED",
    merchantId: "mer_1",
    merchantName: "Nile Store",
    amount: 320,
    codCollected: 320,
    createdAt: new Date(Date.now() - 6 * 86400000).toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
    driver: { id: "drv_1", name: "Ahmed Hassan" },
  },
  {
    id: "ord_1002",
    trackingId: "TRK-1002",
    customer: "Sara Nabil",
    customerPhone: "01012345671",
    address: "Dokki, Giza",
    status: "OUT_FOR_DELIVERY",
    merchantId: "mer_2",
    merchantName: "Fresh Basket",
    amount: 180,
    codCollected: 0,
    createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
    driver: { id: "drv_2", name: "Ali Mostafa" },
  },
  {
    id: "ord_1003",
    trackingId: "TRK-1003",
    customer: "Youssef Tarek",
    customerPhone: "01012345672",
    address: "Smouha, Alexandria",
    status: "PICKED_UP",
    merchantId: "mer_1",
    merchantName: "Nile Store",
    amount: 450,
    codCollected: 0,
    createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    outsourcedDriverCompany: "Swift Outsource",
    driverSettled: false,
    merchantSettled: false,
    driver: { id: "drv_3", name: "Omar Khaled" },
  },
  {
    id: "ord_1004",
    trackingId: "TRK-1004",
    customer: "Mona Fawzy",
    customerPhone: "01012345673",
    address: "Zayed, Giza",
    status: "PICKUP_REQUESTED",
    merchantId: "mer_3",
    merchantName: "HomePlus",
    amount: 210,
    codCollected: 0,
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: false,
    merchantSettled: false,
    driver: { id: "drv_4", name: "Kareem Hany" },
  },
  {
    id: "ord_1005",
    trackingId: "TRK-1005",
    customer: "Ibrahim Samir",
    customerPhone: "01012345674",
    address: "Agouza, Giza",
    status: "DELIVERED",
    merchantId: "mer_2",
    merchantName: "Fresh Basket",
    amount: 290,
    codCollected: 290,
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    outsourcedDriverCompany: null,
    driverSettled: true,
    merchantSettled: false,
    driver: { id: "drv_1", name: "Ahmed Hassan" },
  },
  {
    id: "ord_1006",
    trackingId: "TRK-1006",
    customer: "Noha Emad",
    customerPhone: "01012345675",
    address: "Maadi, Cairo",
    status: "CREATED",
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
    customerPhone: "01012345676",
    address: "Heliopolis, Cairo",
    status: "OUT_FOR_DELIVERY",
    merchantId: "mer_3",
    merchantName: "HomePlus",
    amount: 540,
    codCollected: 0,
    createdAt: new Date().toISOString(),
    outsourcedDriverCompany: "Swift Outsource",
    driverSettled: false,
    merchantSettled: false,
    driver: { id: "drv_3", name: "Omar Khaled" },
    statusHistory: [{ status: 'DELIVERED', timestamp: new Date(Date.now() - 6 * 86400000).toISOString() }],
  },
];

function deriveDriverStatuses(drivers: Driver[], orders: LogisticsOrder[]): Driver[] {
  return drivers.map((driver) => {
    const hasActiveOrder = orders.some(
      (order) => order.driver?.id === driver.id && isDeliveryActiveShipmentStatus(order.status)
    );
    return { ...driver, status: hasActiveOrder ? "BUSY" : "AVAILABLE" };
  });
}

function pickValue(row: Record<string, unknown>, keys: string[]): string {
  const rowKeys = Object.keys(row);
  const match = rowKeys.find((k) => keys.includes(k.trim().toLowerCase()));
  if (!match) return "";
  const value = row[match];
  return typeof value === "string" ? value.trim() : String(value ?? "").trim();
}

function normalizeLocalizedDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (char) => String(char.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (char) => String(char.charCodeAt(0) - 0x06F0))
    .replace(/[٫٬]/g, (char) => (char === '٫' ? '.' : ','));
}

function normalizeFormPhone(value: string): string {
  const digitsOnly = normalizeLocalizedDigits(value).replace(/[^\d+]/g, '');
  return digitsOnly
    .replace(/^\+20/, '0')
    .replace(/^20(\d{9,10})$/, '0$1');
}

function parseLocalizedAmount(value: string): number {
  const normalized = normalizeLocalizedDigits(value)
    .replace(/,/g, '')
    .trim();

  if (!normalized) {
    return Number.NaN;
  }

  return Number(normalized);
}

function mapApiMerchantToOption(record: Record<string, unknown>): Merchant | null {
  const id = String(record.id || '').trim();
  if (!id) {
    return null;
  }

  return {
    id,
    name: String(record.name || record.companyName || id).trim(),
    companyName: typeof record.companyName === 'string' ? record.companyName : null,
    shippingStatus: typeof record.shippingStatus === 'string' ? record.shippingStatus : null,
    isActive: typeof record.isActive === 'boolean' ? record.isActive : true,
  };
}

function isSelectableMerchant(merchant: Merchant): boolean {
  return merchant.isActive !== false && String(merchant.shippingStatus || 'ACTIVE').toUpperCase() === 'ACTIVE';
}

function hasAnyHeader(row: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(row).some((k) => keys.includes(k.trim().toLowerCase()));
}

function resolveMerchant(merchantName: string, merchants: Merchant[]) {
  const normalized = merchantName.trim().toLowerCase();
  const existing = merchants.find((merchant) => merchant.name.trim().toLowerCase() === normalized);
  if (existing) {
    return { merchantId: existing.id, merchantName: existing.name };
  }

  if (!merchantName.trim()) {
    return { merchantId: "mer_import", merchantName: "Imported Merchant" };
  }

  return {
    merchantId: `mer_import_${merchantName.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
    merchantName: merchantName.trim(),
  };
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
}

function buildTimelineSummary(status: ShipmentStatus, createdAt: string) {
  const currentStatus = normalizeShipmentStatus(status);
  const currentIndex = STATUS_FLOW.indexOf(currentStatus);
  const completed = STATUS_FLOW.slice(0, currentIndex + 1).map((s) => getShipmentStatusLabel(s)).join(" > ");
  const created = formatDateTime(createdAt);

  return created
    ? `Flow: ${completed}. Created: ${created}. Current: ${STATUS_LABELS[currentStatus]}.`
    : `Flow: ${completed}. Current: ${STATUS_LABELS[currentStatus]}.`;
}

function normalizeOrderType(value: string): string {
  const normalized = value.trim();
  return normalized || "STANDARD";
}

function parseRowsToOrders(
  rows: Record<string, unknown>[],
  merchants: Merchant[]
): { orders: LogisticsOrder[]; invalidRows: number; missingColumns: string[] } {
  if (rows.length === 0) {
    return { orders: [], invalidRows: 0, missingColumns: [] };
  }

  const firstRow = rows[0];
  const requiredColumns = [
    { label: "Order ID", keys: ["order id", "order_id", "tracking id", "tracking_id", "id"] },
    { label: "Customer Name", keys: ["customer name", "customer", "customer_name"] },
    { label: "Phone", keys: ["phone", "customer phone", "customer_phone"] },
    { label: "Address", keys: ["address", "delivery address", "delivery_address"] },
    { label: "Merchant", keys: ["merchant", "merchant name", "merchant_name"] },
    { label: "Amount", keys: ["amount", "cod", "cod amount", "cod_amount"] },
    { label: "Status", keys: ["status"] },
    { label: "Date", keys: ["date", "created at", "created_at", "order date", "order_date"] },
  ];

  const missingColumns = requiredColumns
    .filter((column) => !hasAnyHeader(firstRow, column.keys))
    .map((column) => column.label);

  if (missingColumns.length > 0) {
    return { orders: [], invalidRows: 0, missingColumns };
  }

  const now = Date.now();
  let invalidRows = 0;

  const orders = rows
    .map((row, index) => {
      const orderId = pickValue(row, ["order id", "order_id", "tracking id", "tracking_id", "id"]);
      const customerName = pickValue(row, ["customer name", "customer", "customer_name", "customername"]);
      const phone = pickValue(row, ["phone", "customer phone", "customer_phone"]);
      const address = pickValue(row, ["address", "delivery address", "delivery_address"]);
      const merchantRaw = pickValue(row, ["merchant", "merchant name", "merchant_name", "merchantname"]);
      const orderTypeRaw = pickValue(row, ["order type", "order_type", "type", "shipmenttype"]);
      const amountRaw = pickValue(row, ["amount", "cod", "cod amount", "cod_amount"]);
      const statusRaw = pickValue(row, ["status"]);
      const dateRaw = pickValue(row, ["date", "created at", "created_at", "order date", "order_date"]);
      const organizationId = pickValue(row, ["organization id", "organization_id", "org_id", "organizationid"]);
      const organizationName = pickValue(row, ["organization name", "organization_name", "org_name", "organizationname"]);
      const merchantIdImport = pickValue(row, ["merchant id", "merchant_id", "merchantid"]);
      const notes = pickValue(row, ["notes", "note", "comment"]);
      const amount = Number(amountRaw);
      const parsedDate = new Date(dateRaw);

      if (
        !orderId ||
        !customerName ||
        !phone ||
        phone.replace(/\D/g, "").length < 8 ||
        !address ||
        !merchantRaw ||
        Number.isNaN(amount) ||
        amount <= 0 ||
        !isSupportedShipmentStatus(statusRaw || "CREATED") ||
        Number.isNaN(parsedDate.getTime())
      ) {
        invalidRows += 1;
        return null;
      }

      const status = normalizeShipmentStatus(statusRaw || "CREATED");
      const merchant = resolveMerchant(merchantRaw, merchants);

      return {
        id: `ord_import_${now}_${index}`,
        trackingId: orderId,
        orderType: normalizeOrderType(orderTypeRaw),
        customer: customerName,
        customerPhone: phone,
        address,
        status,
        merchantId: merchantIdImport || merchant.merchantId,
        merchantName: merchant.merchantName,
        amount,
        codCollected: isDeliveredShipmentStatus(status) ? amount : 0,
        createdAt: parsedDate.toISOString(),
        outsourcedDriverCompany: null,
        driverSettled: false,
        merchantSettled: false,
        organizationId: organizationId || "",
        organizationName: organizationName || "",
        notes: notes || "",
      } as LogisticsOrder;
    })
    .filter((row): row is LogisticsOrder => row !== null);

  return { orders, invalidRows, missingColumns: [] };
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function AdminOrdersPage() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<LogisticsOrder[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [merchantsLoading, setMerchantsLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [importMessage, setImportMessage] = useState<string>("");
  const [importErrors, setImportErrors] = useState<BulkImportError[]>([]);
  const [importSummary, setImportSummary] = useState<BulkImportSummary | null>(null);
  const [retryingFailedRows, setRetryingFailedRows] = useState(false);
  const [actionMessage, setActionMessage] = useState<string>("");
  const [autoAssignInsightsByOrderId, setAutoAssignInsightsByOrderId] = useState<Record<string, AutoAssignInsight>>({});
  const [expandedTimeline, setExpandedTimeline] = useState<string | null>(null);
  const [timelineByOrderId, setTimelineByOrderId] = useState<Record<string, StatusHistoryEntry[]>>({});
  const [timelineLoadingOrderId, setTimelineLoadingOrderId] = useState<string | null>(null);
  const [newlyImportedIds, setNewlyImportedIds] = useState<Set<string>>(new Set());
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [assigningOrderId, setAssigningOrderId] = useState<string | null>(null);
  const [form, setForm] = useState({
    customer: "",
    customerPhone: "",
    address: "",
    merchantId: "",
    amount: "",
    status: "CREATED" as ShipmentStatus,
    driverId: "",
  });

  const fetchMerchants = useCallback(async () => {
    try {
      setMerchantsLoading(true);
      const response = await fetch('/api/merchants', { cache: 'no-store', credentials: 'same-origin' });
      const payload = await response.json();

      if (!response.ok || !payload?.success) {
        throw new Error(payload?.message || 'Failed to load merchants.');
      }

      const nextMerchants = Array.isArray(payload?.data)
        ? payload.data
            .map((record: Record<string, unknown>) => mapApiMerchantToOption(record))
            .filter((merchant: Merchant | null): merchant is Merchant => Boolean(merchant))
        : [];

      setMerchants(nextMerchants);
      setForm((prev) => {
        const nextMerchantId = nextMerchants.some((merchant) => merchant.id === prev.merchantId)
          ? prev.merchantId
          : (nextMerchants[0]?.id || '');

        return {
          ...prev,
          merchantId: nextMerchantId,
        };
      });
    } catch (error) {
      console.warn('[Orders] Merchant hydration failed:', error);
      setActionMessage((prev) => prev || 'Failed to load merchants.');
    } finally {
      setMerchantsLoading(false);
    }
  }, []);

  const fetchDrivers = useCallback(async () => {
    try {
      const payload = await fetchWithClientCache(
        "drivers:list",
        async () => {
          const res = await fetch("/api/drivers", { cache: "no-store" });
          const json = await res.json();
          return { ok: res.ok, json };
        },
        12_000
      );

      if (payload.ok && payload.json?.success && Array.isArray(payload.json?.data)) {
        const nextDrivers = payload.json.data.map((driver: { id: string; name: string; status?: string; vehicleType?: string | null }) => ({
          id: String(driver.id),
          name: String(driver.name || "Unknown Driver"),
          status: String(driver.status || "AVAILABLE") === "BUSY" ? "BUSY" : "AVAILABLE",
          outsourced: String(driver.vehicleType || "").toLowerCase() === "outsourced",
        }));
        setDrivers([...nextDrivers]);
      }
    } catch (error) {
      console.warn("[Orders] Driver hydration failed, keeping local data:", error);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const payload = await fetchWithClientCache(
        "orders:list",
        async () => {
          const res = await fetch("/api/orders", { cache: "no-store" });
          const data = await res.json();
          return { ok: res.ok, data };
        },
        8_000
      );

      if (!payload.ok) {
        return;
      }

      const rawOrders = Array.isArray(payload.data?.data) ? payload.data.data : [];
      const mappedOrders = (rawOrders as ApiOrderRecord[]).map(mapApiOrderToLogisticsOrder);
      setOrders(mappedOrders);
    } catch (error) {
      console.warn("[Orders] API hydration failed, keeping local data:", error);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const refreshData = useCallback(async () => {
    await Promise.all([fetchDrivers(), fetchOrders(), fetchMerchants()]);
  }, [fetchDrivers, fetchOrders, fetchMerchants]);

  const { debounced: debouncedRefreshData, cancel: cancelDebouncedRefresh } = useDebouncedCallback(() => {
    void refreshData();
  }, 250);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void refreshData();
    }, 0);

    const refresh = () => {
      debouncedRefreshData();
    };

    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      window.clearTimeout(initialTimer);
      cancelDebouncedRefresh();
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [refreshData, debouncedRefreshData, cancelDebouncedRefresh]);

  useEffect(() => {
    console.log("ORDERS DRIVER:", orders.map((o) => ({
      id: o.id,
      driver: o.driver?.name,
    })));
  }, [orders]);

  const fetchOrderTimeline = async (orderId: string) => {
    setTimelineLoadingOrderId(orderId);

    try {
      const response = await fetch(`/api/orders/${orderId}/timeline`, { cache: "no-store" });
      if (!response.ok) {
        return;
      }

      const payload = await response.json();
      const timelineRows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];

      const normalizedTimeline: StatusHistoryEntry[] = timelineRows
        .map((row: any) => {
          const rawTime = typeof row?.time === "string"
            ? row.time
            : typeof row?.createdAt === "string"
              ? row.createdAt
              : row?.time || row?.createdAt
                ? String(row.time || row.createdAt)
                : "";
          if (!row?.status || !rawTime) {
            return null;
          }

          return {
            status: normalizeShipmentStatus(String(row.status)),
            createdAt: rawTime,
            timestamp: rawTime,
            note: row?.note ?? null,
          };
        })
        .filter((entry: StatusHistoryEntry | null): entry is StatusHistoryEntry => entry !== null);

      if (normalizedTimeline.length > 0) {
        setTimelineByOrderId((prev) => ({
          ...prev,
          [orderId]: normalizedTimeline,
        }));
      }
    } catch {
      // Keep UI non-blocking; local history fallback remains available.
    } finally {
      setTimelineLoadingOrderId((prev) => (prev === orderId ? null : prev));
    }
  };

  const driverLoad = useMemo(() => {
    const statsByDriverId = new Map<string, { total: number; assigned: number; completed: number }>();

    for (const order of orders) {
      const driverId = order.driver?.id;
      if (!driverId) continue;

      const prev = statsByDriverId.get(driverId) ?? { total: 0, assigned: 0, completed: 0 };
      prev.total += 1;
      if (isDeliveryActiveShipmentStatus(order.status)) prev.assigned += 1;
      if (isDeliveredShipmentStatus(order.status)) prev.completed += 1;
      statsByDriverId.set(driverId, prev);
    }

    return drivers.map((driver) => {
      const stats = statsByDriverId.get(driver.id) ?? { total: 0, assigned: 0, completed: 0 };
      return {
        ...driver,
        assignedOrders: stats.assigned,
        completedOrders: stats.completed,
        completionRate: stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0,
      };
    });
  }, [drivers, orders]);

  const driverLoadById = useMemo(() => {
    return new Map(driverLoad.map((driver) => [driver.id, driver.assignedOrders]));
  }, [driverLoad]);

  const merchantStats = useMemo(() => {
    return merchants.map((merchant) => {
      const merchantOrders = orders.filter((order) => order.merchantId === merchant.id);
      return {
        ...merchant,
        ordersCount: merchantOrders.length,
        revenue: merchantOrders.reduce((sum, order) => sum + order.amount, 0),
      };
    });
  }, [merchants, orders]);

  const displayedOrders = useMemo(
    () => [...orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders]
  );

  const orderKpis = useMemo(() => {
    const active = orders.filter((order) => isDeliveryActiveShipmentStatus(order.status)).length;
    const delivered = orders.filter((order) => isDeliveredShipmentStatus(order.status)).length;
    const manual = orders.filter((order) => Boolean(order.manualOverride)).length;
    return {
      total: orders.length,
      active,
      delivered,
      manual,
    };
  }, [orders]);

  const updateOrderStatus = async (orderId: string, status: ShipmentStatus) => {
    console.log("[Orders] Status update:", orderId, status);

    try {
      const response = await fetch("/api/orders/update-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderId, status }),
      });

      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        setActionMessage(payload?.message || "Failed to update status.");
        return;
      }

      invalidateClientCache("orders:");
      await fetchOrders();
      await fetchOrderTimeline(orderId);
      setActionMessage(`Order ${orderId} status updated to ${status}.`);
    } catch {
      setActionMessage("Failed to update status.");
    }
  };

  const autoAssignPending = async () => {
    console.log("🚀 Auto Assign Clicked");
    const pendingOrders = orders.filter((order) => isAssignableShipmentStatus(order.status));
    if (pendingOrders.length === 0) {
      setActionMessage("No pending orders available for auto-assign.");
      return;
    }

    const localAvailableDrivers = drivers.filter((driver) => driver.status === "AVAILABLE");

    const driverLoadById = new Map<string, number>();
    orders.forEach((order) => {
      if (!order.driver?.id) {
        return;
      }
      const current = driverLoadById.get(order.driver.id) || 0;
      driverLoadById.set(order.driver.id, current + 1);
    });

    try {
      const fetchDbDrivers = async () => {
        const response = await fetch("/api/drivers", { cache: "no-store" });
        const payload = await response.json();
        return Array.isArray(payload?.data) ? payload.data : [];
      };

      let dbDrivers = await fetchDbDrivers();
      if (dbDrivers.length === 0 && localAvailableDrivers.length > 0) {
        for (const localDriver of localAvailableDrivers) {
          await fetch("/api/drivers", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: localDriver.name,
              phone: `SIM-${localDriver.id}`,
              vehicleType: localDriver.outsourced ? "Outsourced" : "Car",
              status: "AVAILABLE",
            }),
          });
        }
        dbDrivers = await fetchDbDrivers();
      }

      if (dbDrivers.length === 0) {
        setActionMessage("No drivers found in database for auto-assign.");
        return;
      }

      const availableDbDrivers = dbDrivers.filter((driver: any) => String(driver.status || "") === "AVAILABLE");
      const dispatchDrivers = availableDbDrivers.length > 0 ? availableDbDrivers : dbDrivers;

      const response = await fetch("/api/dispatch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orders: pendingOrders.map((order) => ({
            id: order.id,
            lat: Number.isFinite(Number(order.latitude))
              ? Number(order.latitude)
              : pseudoCoordinate(order.trackingId || order.id, "lat"),
            lng: Number.isFinite(Number(order.longitude))
              ? Number(order.longitude)
              : pseudoCoordinate(order.address || order.id, "lng"),
            zone: String(order.zone || order.city || ""),
          })),
          drivers: dispatchDrivers.map((driver: any) => ({
            id: driver.id,
            name: driver.name,
            latitude: pseudoCoordinate(driver.id, "lat"),
            longitude: pseudoCoordinate(driver.id, "lng"),
            status: String(driver.status || ""),
            activeOrders: driverLoadById.get(driver.id) || 0,
            ordersCount: driverLoadById.get(driver.id) || 0,
            zone: String(driver.zone || driver.city || driver.governorate || ""),
          })),
        }),
      });

      const data = await response.json();
      invalidateClientCache("drivers:");
      invalidateClientCache("orders:");
      const assignments = Array.isArray(data?.assignments) ? data.assignments : [];
      const assignmentByOrderId = new Map<string, string>(
        assignments
          .filter((item: any) => item?.orderId && item?.driverId)
          .map((item: any) => [String(item.orderId), String(item.driverId)])
      );

      setOrders((prev) => {
        const nextOrders = prev.map((order) => {
          const nextDriverId = assignmentByOrderId.get(order.id);
          if (!nextDriverId) {
            return order;
          }

          const selected = dispatchDrivers.find((driver: any) => driver.id === nextDriverId);
          if (!selected) {
            return order;
          }

          return {
            ...order,
            status: "PICKUP_REQUESTED" as ShipmentStatus,
            outsourcedDriverCompany: selected.outsourced ? selected.company || "External" : null,
            manualOverride: false,
            manualOverrideAt: null,
            driver: {
              id: selected.id,
              name: selected.name,
            },
          };
        });

        setDrivers((prevDrivers) => deriveDriverStatuses(prevDrivers, nextOrders));
        return nextOrders;
      });

      const firstAssignedDriverId = assignments.find((item: any) => item?.driverId)?.driverId;
      const firstAssignedDriver = dispatchDrivers.find((driver: any) => driver.id === String(firstAssignedDriverId));

      setActionMessage(
        firstAssignedDriver?.name
          ? `Auto assigned to ${firstAssignedDriver.name}`
          : `${assignmentByOrderId.size} order(s) smart-assigned.`
      );
      await fetchDrivers();
      await fetchOrders();
    } catch (error) {
      console.error("[Orders] Auto-assign API failed:", error);
      setActionMessage("Auto-assign failed. Please try again.");
    }
  };

  const handleAutoAssign = async (orderId: string) => {
    setAssigningOrderId(orderId);
    try {
      const response = await fetch("/api/dispatch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ orderId }),
      });

      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        setActionMessage(payload?.message || payload?.error || "Auto assign failed.");
        return;
      }

      invalidateClientCache("drivers:");
      invalidateClientCache("orders:");
      const assignedDriver = payload?.driver;
      if (!assignedDriver?.id) {
        setActionMessage("Auto assign failed.");
        return;
      }

      const decision = payload?.decision;
      const insight: AutoAssignInsight | null = decision
        ? {
            label: String(decision.label || "Best match based on ETA & load"),
            etaMinutes: Math.max(1, Number(decision.etaMinutes || 0) || 0),
            load: Math.max(0, Number(decision.load || 0) || 0),
            cluster: String(decision.cluster || "Zone 1"),
          }
        : null;

      if (insight) {
        setAutoAssignInsightsByOrderId((prev) => ({
          ...prev,
          [orderId]: insight,
        }));
      }

      setOrders((prev) => {
        const nextOrders = prev.map((order) => {
          if (order.id !== orderId) {
            return order;
          }

          return {
            ...order,
            status: normalizeShipmentStatus(order.status) === "CREATED"
              ? "PICKUP_REQUESTED"
              : order.status,
            manualOverride: false,
            manualOverrideAt: null,
            driver: {
              id: String(assignedDriver.id),
              name: String(assignedDriver.name || "Unassigned"),
            },
          };
        });

        setDrivers((prevDrivers) => deriveDriverStatuses(prevDrivers, nextOrders));
        return nextOrders;
      });

      if (insight) {
        setActionMessage(
          `${insight.label}: Assigned to ${assignedDriver.name} (ETA: ${insight.etaMinutes} min, Load: ${insight.load} orders, Cluster: ${insight.cluster}).`
        );
      } else {
        setActionMessage(`Assigned to ${assignedDriver.name}`);
      }
      await fetchOrders();
      await fetchDrivers();
    } catch {
      setActionMessage("Auto assign failed.");
    } finally {
      setAssigningOrderId(null);
    }
  };

  const createOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedCustomer = form.customer.trim();
    const normalizedAddress = form.address.trim();
    const normalizedPhone = normalizeFormPhone(form.customerPhone);
    const normalizedPhoneDigits = normalizedPhone.replace(/\D/g, '');
    const amount = parseLocalizedAmount(form.amount);
    if (
      !normalizedCustomer ||
      !normalizedPhoneDigits ||
      normalizedPhoneDigits.length < 8 ||
      !normalizedAddress ||
      Number.isNaN(amount) ||
      amount <= 0
    ) {
      setActionMessage("Please enter valid customer, phone, address, and amount.");
      return;
    }

    const merchant = merchants.find((item) => item.id === form.merchantId) || null;
    if (!merchant) {
      setActionMessage('Please select a valid merchant.');
      return;
    }

    const selectedDriver = drivers.find((driver) => driver.id === form.driverId);
    const status = selectedDriver ? 'PICKUP_REQUESTED' : 'CREATED';

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customerName: normalizedCustomer,
          customerPhone: normalizedPhone,
          deliveryAddress: normalizedAddress,
          codAmount: amount,
          status,
          merchantId: merchant.id,
          driverId: selectedDriver?.id || undefined,
          notes: "",
          productName: "General Item",
          quantity: 1,
          deliveryType: "DELIVERY",
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload?.success) {
        setActionMessage(payload?.message || "Failed to create order.");
        return;
      }

      invalidateClientCache("orders:");
      const newOrder = mapApiOrderToLogisticsOrder(payload.data as ApiOrderRecord);
      console.log("NEW ORDER CREATED:", newOrder);

      await fetchOrders();
      setDrivers((prevDrivers) => deriveDriverStatuses(prevDrivers, [newOrder, ...orders]));
      setActionMessage(`Order ${newOrder.trackingId} created.`);
    } catch {
      setActionMessage("Failed to create order.");
      return;
    }

    setForm({
      customer: "",
      customerPhone: "",
      address: "",
      merchantId: merchant.id,
      amount: "",
      status: "CREATED",
      driverId: "",
    });
    setCreating(false);
  };

  const mergeImportedOrders = (imported: LogisticsOrder[], invalidRows: number) => {
    if (imported.length === 0) {
      setImportMessage(invalidRows > 0 ? `No valid rows imported. Invalid rows: ${invalidRows}.` : "No valid rows found in file.");
      return;
    }

    setOrders((prev) => {
      const byTracking = new Map(prev.map((order) => [order.trackingId, order]));
      imported.forEach((order) => {
        byTracking.set(order.trackingId, order);
      });
      return Array.from(byTracking.values());
    });

    const details = invalidRows > 0 ? ` Imported ${imported.length} rows, skipped ${invalidRows} invalid row(s).` : ` Imported ${imported.length} rows successfully.`;
    setImportMessage(details.trim());
  };

  const refreshOrdersAfterImport = async () => {
    invalidateClientCache("orders:");
    const res = await fetch("/api/orders", { cache: "no-store" });
    const data = await res.json();

    if (data.success && Array.isArray(data.data)) {
      const newOrders = (data.data as ApiOrderRecord[]).map(mapApiOrderToLogisticsOrder);
      const newIds = new Set(newOrders.map((o) => o.trackingId));
      setOrders((prev) => {
        const existingIds = new Set(prev.map((o) => o.trackingId));
        const brandNew = newOrders.filter((o) => !existingIds.has(o.trackingId));
        return [...brandNew, ...prev];
      });
      setNewlyImportedIds(newIds);
      setTimeout(() => setNewlyImportedIds(new Set()), 8000);
    }

    await fetchOrders();
    setTimeout(() => { void fetchOrders(); }, 500);
  };

  const submitBulkRows = async (rows: Record<string, unknown>[]) => {
    const response = await fetch("/api/orders/bulk", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify(rows),
      credentials: "same-origin",
    });

    const result = await response.json();
    const successCount = Number(result?.successCount || 0);
    const failedCount = Number(result?.failedCount || 0);
    const errors = Array.isArray(result?.errors) ? result.errors : [];

    setImportErrors(errors);
    setImportSummary({
      successCount,
      failedCount,
      totalCount: successCount + failedCount,
    });

    if (!response.ok) {
      const firstError = errors[0]?.reason || errors[0]?.message || "Import failed.";
      setImportMessage(`Import failed. ${firstError}`);
      return;
    }

    if (successCount > 0) {
      await refreshOrdersAfterImport();
    }

    if (successCount > 0 && failedCount > 0) {
      setImportMessage(`Imported ${successCount} orders. Failed ${failedCount} row(s).`);
      return;
    }

    if (successCount > 0) {
      setImportMessage(`Imported ${successCount} orders successfully.`);
      return;
    }

    if (failedCount > 0) {
      setImportMessage(`No rows imported. Failed ${failedCount} row(s).`);
      return;
    }

    setImportMessage("No valid rows found in file.");
  };

  const retryFailedRowsOnly = async () => {
    const failedRowsPayload = importErrors
      .map((error) => (error.rawData || error.data || error.parsedData || null) as Record<string, unknown> | null)
      .filter((row): row is Record<string, unknown> => Boolean(row));

    if (failedRowsPayload.length === 0) {
      setImportMessage("No failed rows available for retry.");
      return;
    }

    try {
      setRetryingFailedRows(true);
      setImportMessage(`Retrying ${failedRowsPayload.length} failed row(s)...`);
      await submitBulkRows(failedRowsPayload);
    } catch (error) {
      console.error("[Orders] Retry failed rows error:", error);
      setImportMessage("Retry failed. Please review failed rows and try again.");
    } finally {
      setRetryingFailedRows(false);
    }
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setImportMessage("Importing file...");
      setImportErrors([]);
      setImportSummary(null);

      let response: Response;
      const lowerFileName = file.name.toLowerCase();

      if (lowerFileName.endsWith(".json")) {
        // JSON mode: parse file first, then send application/json only.
        response = await new Promise<Response>((resolve, reject) => {
          const reader = new FileReader();

          reader.onload = async (e) => {
            try {
              const text = String(e?.target?.result || "");
              const parsedData = JSON.parse(text);

              const mappedData = (Array.isArray(parsedData) ? parsedData : [])
                .map((row: Record<string, unknown>) => {
                  const customerName =
                    row.customerName ||
                    row["Customer Name"] ||
                    row.name ||
                    "";

                  const customerPhone =
                    row.customerPhone ||
                    row.phone ||
                    row["Phone"] ||
                    "";

                  const deliveryAddress =
                    row.deliveryAddress ||
                    row.address ||
                    row["Address"] ||
                    "";

                  const merchantId = String(
                    row.merchantId ||
                    row["Merchant ID"] ||
                    row["merchant_id"] ||
                    ""
                  ).trim();

                  const codAmount = Number(
                    row.codAmount ||
                    row.COD ||
                    row.cod ||
                    row["COD Amount"] ||
                    row.amount ||
                    0
                  );

                  const city = String(row.city || row["City"] || "").trim();

                  const notesBase = String(row.notes || row["Notes"] || "").trim();
                  const deliveryNotes = String(row.deliveryNotes || row["Delivery Notes"] || '').trim();
                  const pickupDate = String(row.pickupDate || row["Pickup Date"] || '').trim();
                  const notes = [
                    notesBase,
                    deliveryNotes,
                    pickupDate ? `pickupDate: ${pickupDate}` : '',
                  ].filter(Boolean).join(' | ');

                  return {
                    customerName,
                    customerPhone,
                    deliveryAddress,
                    codAmount,
                    merchantId,
                    city,
                    notes,
                  };
                })
                .filter((row) =>
                  row.customerName &&
                  row.customerPhone &&
                  row.deliveryAddress &&
                  row.merchantId &&
                  !Number.isNaN(row.codAmount)
                );

              console.log("Mapped Data:", mappedData);

              const resp = await fetch("/api/orders/bulk", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Accept": "application/json",
                },
                body: JSON.stringify(mappedData),
                credentials: "same-origin",
              });

              resolve(resp);
            } catch (jsonError) {
              reject(jsonError);
            }
          };

          reader.onerror = () => reject(new Error("Failed to read JSON file."));
          reader.readAsText(file);
        });
      } else {
        // CSV/Excel fallback mode: send file as multipart form data.
        const formData = new FormData();
        formData.append("file", file);

        response = await fetch("/api/orders/bulk", {
          method: "POST",
          body: formData,
          credentials: "same-origin",
          headers: {
            "Accept": "application/json",
          },
        });
      }

      const result = await response.json();
      console.log("Bulk result:", result);
      const successCount = Number(result?.successCount || 0);
      const failedCount = Number(result?.failedCount || 0);
      const errors = Array.isArray(result?.errors) ? result.errors : [];

      setImportErrors(errors);
      setImportSummary({
        successCount,
        failedCount,
        totalCount: successCount + failedCount,
      });

      if (!response.ok) {
        const firstError = errors[0]?.reason || errors[0]?.message || "Import failed.";
        setImportMessage(`Import failed. ${firstError}`);
        return;
      }

      if (successCount > 0) {
        await refreshOrdersAfterImport();
      }

      if (successCount > 0 && failedCount > 0) {
        setImportMessage(`Imported ${successCount} orders. Failed ${failedCount} row(s).`);
        return;
      }

      if (successCount > 0) {
        setImportMessage(`Imported ${successCount} orders successfully.`);
        return;
      }

      if (failedCount > 0) {
        setImportMessage(`No rows imported. Failed ${failedCount} row(s).`);
        return;
      }

      setImportErrors([]);
      setImportMessage("No valid rows found in file.");
    } catch (error) {
      console.error("[Orders] Import failed:", error);
      setImportErrors([]);
      if (error instanceof SyntaxError) {
        setImportMessage("Import failed. Invalid JSON file.");
      } else {
        setImportMessage("Import failed. Please check file format.");
      }
    } finally {
      event.target.value = "";
    }
  };

  const exportOrders = async (event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();

    try {
      setImportMessage("Preparing Excel export...");
      const response = await fetch('/api/orders/export', {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json',
        },
        redirect: 'follow',
        cache: 'no-store',
      });

      const contentType = response.headers.get('content-type') || '';
      if (response.redirected || contentType.includes('text/html')) {
        const body = await response.text();
        console.error('[Orders] Export request redirected or returned HTML', {
          redirected: response.redirected,
          url: response.url,
          status: response.status,
          contentType,
          bodyPreview: body.slice(0, 400),
        });
        throw new Error('Export endpoint redirected unexpectedly.');
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[Orders] Export API failed', {
          status: response.status,
          statusText: response.statusText,
          body: errorText,
        });
        throw new Error(`Failed to export orders (HTTP ${response.status})`);
      }

      const blob = await response.blob();

      if (!blob || blob.size === 0) {
        console.warn('[Orders] Export returned empty file payload.');
        setImportMessage('Export completed: no data available for current filters.');
        return;
      }

      const disposition = response.headers.get('content-disposition') || '';
      const matched = disposition.match(/filename=([^;]+)/i);
      const filename = matched?.[1]?.replace(/"/g, '').trim() || `orders_export_${Date.now()}.xlsx`;

      downloadBlob(filename, blob);
      setImportMessage('Orders exported as Excel.');
    } catch (error) {
      console.error('[Orders] Export failed:', error instanceof Error ? error.message : error);
      setImportMessage('Failed to export orders.');
    }
  };

  const downloadTemplate = async (event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();

    try {
      setImportMessage('Preparing import template...');

      const response = await fetch('/api/orders/template', {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json',
        },
        redirect: 'follow',
        cache: 'no-store',
      });

      const contentType = response.headers.get('content-type') || '';
      if (response.redirected || contentType.includes('text/html')) {
        const body = await response.text();
        console.error('[Orders] Template request redirected or returned HTML', {
          redirected: response.redirected,
          url: response.url,
          status: response.status,
          contentType,
          bodyPreview: body.slice(0, 400),
        });
        throw new Error('Template endpoint redirected unexpectedly.');
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[Orders] Template API failed', {
          status: response.status,
          statusText: response.statusText,
          body: errorText,
        });
        throw new Error(`Failed to download template (HTTP ${response.status})`);
      }

      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Template download returned an empty file.');
      }

      const disposition = response.headers.get('content-disposition') || '';
      const matched = disposition.match(/filename=([^;]+)/i);
      const filename = matched?.[1]?.replace(/"/g, '').trim() || 'orders_template.xlsx';

      downloadBlob(filename, blob);
      setImportMessage('Template downloaded. Fill it and import the file.');
    } catch (error) {
      console.error('[Orders] Template download failed:', error instanceof Error ? error.message : error);
      setImportMessage('Failed to download template.');
    }
  };

  const statusBadgeClass = (status: ShipmentStatus) => {
    switch (normalizeShipmentStatus(status)) {
      case "CREATED":
        return "ds-status-created";
      case "PICKUP_REQUESTED":
        return "ds-status-pickup";
      case "PICKED_UP":
      case "IN_TRANSIT":
      case "OUT_FOR_DELIVERY":
        return "ds-status-transit";
      case "DELIVERED":
        return "ds-status-delivered";
      case "FAILED":
        return "bg-red-500/20 text-red-300";
      case "RETURNED":
        return "bg-indigo-500/20 text-indigo-300";
      default:
        return "ds-status-created";
    }
  };

  const timelineDotClass = (status: string) => {
    switch (normalizeShipmentStatus(status as ShipmentStatus)) {
      case "CREATED":        return "bg-slate-400";
      case "PICKUP_REQUESTED": return "bg-blue-500";
      case "PICKED_UP":     return "bg-sky-500";
      case "IN_TRANSIT":    return "bg-purple-500";
      case "OUT_FOR_DELIVERY": return "bg-indigo-500";
      case "DELIVERED":     return "bg-emerald-500";
      case "FAILED":        return "bg-rose-500";
      case "RETURNED":      return "bg-indigo-500";
      default:              return "bg-slate-400";
    }
  };

  return (
    <div className="ds-page space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <BackButton fallback="/admin" />
          <h1 className="text-2xl font-extrabold text-white mt-1">{t("orders.title")}</h1>
          <p className="text-[#9CA3AF]">{t("orders.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            id="orders-import-file"
            type="file"
            accept=".json,.csv,.xlsx,.xls"
            className="hidden"
            onChange={handleImportFile}
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => document.getElementById("orders-import-file")?.click()}
          >
            <Upload size={16} /> Import Orders
          </Button>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={(event) => void downloadTemplate(event)}
          >
            <Download size={16} /> Download Template
          </Button>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={(event) => void exportOrders(event)}
          >
            <Download size={16} /> Export Orders
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setCreating((prev) => !prev)}
          >
            <Plus size={16} /> {t("orders.createOrder")}
          </Button>
            <Button
            variant="ghost"
            size="sm"
              onClick={async () => {
                if (!confirm('Run Smart Auto-Dispatch? This will assign pending orders to the nearest available drivers.')) return;
                try {
                  const res = await fetch('/api/dispatch/auto', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ maxOrdersPerDriver: 5, dryRun: false }),
                  });
                  const data = await res.json();
                  alert(`✅ ${data.message}\n\nAssignments:\n${(data.assigned || []).map((a: any) => `• ${a.trackingId} → ${a.driverName} (${a.distanceKm}km)`).join('\n') || 'None'}`);
                  window.location.reload();
                } catch (err) {
                  alert('❌ Auto-dispatch failed. Check console.');
                }
              }}
            title="Automatically assign the best available driver to every unassigned pending order based on proximity, current load, and ETA."
          >
            <RotateCw size={16} /> Smart Dispatch
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="ds-kpi">
          <div className="ds-label">Total Orders</div>
          <div className="ds-value">{orderKpis.total}</div>
          <div className="ds-trend">+4.2% today</div>
        </div>
        <div className="ds-kpi">
          <div className="ds-label">Active</div>
          <div className="ds-value">{orderKpis.active}</div>
          <div className="ds-trend">Pickup + Transit</div>
        </div>
        <div className="ds-kpi">
          <div className="ds-label">Delivered</div>
          <div className="ds-value">{orderKpis.delivered}</div>
          <div className="ds-trend">Service completion</div>
        </div>
        <div className="ds-kpi">
          <div className="ds-label">Manual Overrides</div>
          <div className="ds-value">{orderKpis.manual}</div>
          <div className="ds-trend">Admin interventions</div>
        </div>
      </div>

      {importMessage && (
        <div className="rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/20 px-4 py-2 text-sm text-indigo-700 dark:text-indigo-300">
          {importMessage}
        </div>
      )}

      {importSummary && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-4 py-3">
            <div className="text-xs uppercase tracking-wide text-[var(--muted)]">Total Rows Processed</div>
            <div className="text-lg font-semibold text-[var(--text)]">{importSummary.totalCount}</div>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800 dark:bg-emerald-900/20">
            <div className="text-xs uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Success</div>
            <div className="text-lg font-semibold text-emerald-700 dark:text-emerald-300">{importSummary.successCount}</div>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 dark:border-rose-800 dark:bg-rose-900/20">
            <div className="text-xs uppercase tracking-wide text-rose-700 dark:text-rose-300">Failed</div>
            <div className="text-lg font-semibold text-rose-700 dark:text-rose-300">{importSummary.failedCount}</div>
          </div>
        </div>
      )}

      {importErrors.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-red-200 bg-red-50 shadow-sm dark:border-red-900 dark:bg-red-950/30">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-red-200 text-sm font-semibold text-red-700 dark:border-red-900 dark:text-red-300">
            <span>Bulk Import Errors ({importErrors.length})</span>
            <Button
              variant="danger"
              size="sm"
              onClick={retryFailedRowsOnly}
              loading={retryingFailedRows}
              disabled={retryingFailedRows}
            >
              Retry Failed Rows Only
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="bg-red-100/70 text-red-700 dark:bg-red-950/40 dark:text-red-300">
                <tr>
                  <th className="px-4 py-3">Row Number</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Customer Name</th>
                  <th className="px-4 py-3">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-200 dark:divide-red-900/60">
                {importErrors.map((error, index) => {
                  const errorData = error.parsedData || error.rawData || error.data || {};
                  const customer = String(
                    errorData.customerName ||
                    errorData["Customer Name"] ||
                    errorData.name ||
                    "-"
                  );
                  const phone = String(
                    errorData.customerPhone ||
                    errorData.phone ||
                    errorData["Phone"] ||
                    "-"
                  );

                  return (
                    <tr key={`${error.row}-${index}`} className="text-red-900 dark:text-red-200 bg-red-100/40 dark:bg-red-900/15">
                      <td className="px-4 py-3 font-semibold">Row {error.row}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-red-200/70 px-2 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-900/40 dark:text-red-200">
                          {error.reason || "Import failed"}
                        </span>
                      </td>
                      <td className="px-4 py-3">{customer}</td>
                      <td className="px-4 py-3">{phone}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {actionMessage && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300">
          {actionMessage}
        </div>
      )}

      {creating && (
        <form onSubmit={createOrder} className="grid grid-cols-1 gap-3 rounded-2xl border p-5 shadow-sm md:grid-cols-3" style={{borderColor:'var(--border)',background:'var(--card)'}}>
          <input
            value={form.customer}
            onChange={(e) => setForm((prev) => ({ ...prev, customer: e.target.value }))}
            placeholder={t("orders.customer")}
            className="rounded-lg border px-3 py-2 text-sm bg-transparent"
            style={{borderColor:'var(--border)',color:'var(--text)'}}
          />
          <input
            value={form.address}
            onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
            placeholder={t("orders.address")}
            className="rounded-lg border px-3 py-2 text-sm bg-transparent"
            style={{borderColor:'var(--border)',color:'var(--text)'}}
          />
          <input
            value={form.customerPhone}
            onChange={(e) => setForm((prev) => ({ ...prev, customerPhone: e.target.value }))}
            placeholder="Phone"
            className="rounded-lg border px-3 py-2 text-sm bg-transparent"
            style={{borderColor:'var(--border)',color:'var(--text)'}}
          />
          <input
            value={form.amount}
            onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
            placeholder={t("orders.amount")}
            type="number"
            min={1}
            className="rounded-lg border px-3 py-2 text-sm bg-transparent"
            style={{borderColor:'var(--border)',color:'var(--text)'}}
          />

          <select
            value={form.merchantId}
            onChange={(e) => setForm((prev) => ({ ...prev, merchantId: e.target.value }))}
            disabled={merchantsLoading || merchants.length === 0}
            className="rounded-lg border px-3 py-2 text-sm bg-transparent"
            style={{borderColor:'var(--border)',color:'var(--text)',background:'var(--card)'}}
          >
            {merchants.length === 0 && <option value="">No active merchants</option>}
            {merchants.map((merchant) => (
              <option key={merchant.id} value={merchant.id}>
                {merchant.companyName || merchant.name}
              </option>
            ))}
          </select>

          <select
            value={form.driverId ? "PICKUP_REQUESTED" : "CREATED"}
            disabled
            className="rounded-lg border px-3 py-2 text-sm bg-transparent"
            style={{borderColor:'var(--border)',color:'var(--text)',background:'var(--card)'}}
          >
            <option value={form.driverId ? "PICKUP_REQUESTED" : "CREATED"}>
              {getShipmentStatusLabel(form.driverId ? "PICKUP_REQUESTED" : "CREATED")}
            </option>
          </select>

          <select
            value={form.driverId}
            onChange={(e) => setForm((prev) => ({ ...prev, driverId: e.target.value }))}
            className="rounded-lg border px-3 py-2 text-sm bg-transparent"
            style={{borderColor:'var(--border)',color:'var(--text)',background:'var(--card)'}}
          >
            <option value="">{t("orders.unassignedDriver")}</option>
            {drivers.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.name} {driver.outsourced ? `(${driver.company})` : "(In-house)"}
              </option>
            ))}
          </select>

          <div className="flex justify-end gap-3 md:col-span-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCreating(false)}
            >
              {t("orders.cancel")}
            </Button>
            <Button type="submit" variant="success" size="sm">
              {t("orders.saveOrder")}
            </Button>
          </div>
        </form>
      )}

      <div className="ds-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ds-table text-sm text-left whitespace-nowrap">
            <thead className="border-b border-[#2A303A]">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">{t("orders.customer")}</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">{t("orders.address")}</th>
                <th className="px-4 py-3">{t("orders.status")}</th>
                <th className="px-4 py-3">{t("orders.assignedDriver")}</th>
                <th className="px-4 py-3">{t("orders.amount")}</th>
                <th className="px-4 py-3">{t("logistics.merchants")}</th>
                <th className="px-4 py-3">{t("orders.actions")}</th>
                <th className="px-4 py-3">Timeline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262b34]">
              {ordersLoading && orders.length === 0 ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="px-4 py-3"><div className="h-3 w-20 rounded bg-slate-700/60" /></td>
                    <td className="px-4 py-3"><div className="h-3 w-28 rounded bg-slate-700/60" /></td>
                    <td className="px-4 py-3"><div className="h-3 w-20 rounded bg-slate-700/40" /></td>
                    <td className="px-4 py-3"><div className="h-3 w-32 rounded bg-slate-700/40" /></td>
                    <td className="px-4 py-3"><div className="h-5 w-20 rounded-full bg-slate-700/50" /></td>
                    <td className="px-4 py-3"><div className="h-3 w-24 rounded bg-slate-700/40" /></td>
                    <td className="px-4 py-3"><div className="h-3 w-16 rounded bg-slate-700/40" /></td>
                    <td className="px-4 py-3"><div className="h-3 w-20 rounded bg-slate-700/40" /></td>
                    <td className="px-4 py-3"><div className="h-7 w-24 rounded bg-slate-700/50" /></td>
                    <td className="px-4 py-3"><div className="h-7 w-20 rounded bg-slate-700/40" /></td>
                  </tr>
                ))
              ) : displayedOrders.length > 0 ? displayedOrders.map((order) => (
                <Fragment key={order.id || order.trackingId}>
                {(() => {
                  const insight = autoAssignInsightsByOrderId[order.id];
                  const autoAssignTooltip = insight
                    ? `ETA: ${insight.etaMinutes} min\nLoad: ${insight.load} orders\nCluster: ${insight.cluster}`
                    : undefined;
                  return (
                <tr className={`ds-fade ${newlyImportedIds.has(order.trackingId) ? "ring-2 ring-inset ring-[#3B82F6] bg-[#111C34]" : ""}`}>
                  <td className="px-4 py-3 font-mono text-xs">
                    {order.trackingId}
                    {newlyImportedIds.has(order.trackingId) && (
                      <span className="ml-2 inline-block rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        NEW
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-medium text-white">{order.customer}</td>
                  <td className="px-4 py-3 text-[#9CA3AF]">{order.customerPhone || "-"}</td>
                  <td className="px-4 py-3 text-[#9CA3AF]">{order.address}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusBadgeClass(order.status)}`}>
                      {getShipmentStatusLabel(order.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Truck size={14} className="text-[#9CA3AF]" />
                      <span className="text-xs text-[#c7d0dc]">{order.driver?.name || "Unassigned"}</span>
                      {order.manualOverride && (
                        <span className="inline-flex rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-800">
                          Manual Override
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold">EGP {(order.amount ?? 0).toLocaleString()}</td>
                  <td className="px-4 py-3">{order.merchantName}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {(() => {
                        const currentNormalized = normalizeShipmentStatus(order.status);
                        const nextOptions = getAllowedNextStatuses(currentNormalized) as ShipmentStatus[];
                        const isTerminal = nextOptions.length === 0;

                        return (
                          <select
                            value={currentNormalized}
                            onChange={(e) => updateOrderStatus(order.id, e.target.value as ShipmentStatus)}
                            disabled={isTerminal}
                            className="rounded-md border px-2 py-1 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                            style={{borderColor:'var(--border)',background:'var(--bg)',color:'var(--text)'}}
                          >
                            <option value={currentNormalized}>
                              {getShipmentStatusLabel(currentNormalized)}
                            </option>
                            {nextOptions.map((status) => (
                              <option key={status} value={status}>
                                {getShipmentStatusLabel(status)}
                              </option>
                            ))}
                          </select>
                        );
                      })()}

                      <select
                        value={order.driver?.id || ""}
                        onChange={async (e) => {
                          const driverId = e.target.value;

                          try {

                            const response = await fetch("/api/orders/assign", {
                              method: "POST",
                              headers: {
                              "Content-Type": "application/json",
                              },
                              body: JSON.stringify({
                                orderId: order.id,
                                driverId,
                              }),
                            });

                            const payload = await response.json();
                            if (!response.ok || !payload?.success) {
                              setActionMessage(payload?.error || payload?.message || "Failed to update driver assignment.");
                              return;
                            }

                            const selectedDriver = drivers.find((driver) => driver.id === driverId) || null;
                            const previousDriverLabel = order.driver?.name || "Unassigned";
                            const nextDriverLabel = selectedDriver?.name || "Unassigned";
                            const capacityWarning = payload?.data?.capacityWarning as string | null | undefined;

                            setOrders((prev) => prev.map((current) => {
                              if (current.id !== order.id) {
                                return current;
                              }

                              return {
                                ...current,
                                status: driverId && normalizeShipmentStatus(current.status) === "CREATED"
                                  ? "PICKUP_REQUESTED"
                                  : current.status,
                                manualOverride: true,
                                manualOverrideAt: new Date().toISOString(),
                                driver: driverId
                                  ? {
                                      id: driverId,
                                      name: selectedDriver?.name || current.driver?.name || "Unassigned",
                                    }
                                  : null,
                              };
                            }));

                            setActionMessage(
                              capacityWarning || `Manual override saved: ${previousDriverLabel} -> ${nextDriverLabel}.`
                            );

                            await fetchOrders();
                            await fetchDrivers();
                          } catch {
                            setActionMessage("Failed to update driver assignment.");
                          }
                        }}
                        className="rounded-md border px-2 py-1 text-xs"
                        style={{borderColor:'var(--border)',background:'var(--bg)',color:'var(--text)'}}  
                      >
                        <option value="">Unassigned</option>
                        {drivers.map((driver) => (
                          <option key={driver.id} value={driver.id}>
                            {driver.name}
                            {(driverLoadById.get(driver.id) || 0) > MANUAL_OVERRIDE_CAPACITY_LIMIT
                              ? ` (${driverLoadById.get(driver.id)} active, over limit)`
                              : ''}
                          </option>
                        ))}
                      </select>

                      {!order.driver?.id && isAssignableShipmentStatus(order.status) && (
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleAutoAssign(order.id)}
                            loading={assigningOrderId === order.id}
                            disabled={assigningOrderId !== null}
                            title={autoAssignTooltip ?? 'Automatically pick the best available driver based on proximity, current load, and estimated arrival time.'}
                          >
                            ⚡ Smart Dispatch
                          </Button>
                          <span
                            className="text-[11px] font-medium text-emerald-700 cursor-help"
                            title="Driver scored by: shortest ETA to pickup → lowest current active-order load → nearest delivery cluster. The highest-scoring available driver is assigned."
                          >
                            Best Match ℹ️
                          </span>
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const nextExpanded = expandedTimeline === order.id ? null : order.id;
                        setExpandedTimeline(nextExpanded);

                        if (nextExpanded === order.id && !timelineByOrderId[order.id]) {
                          void fetchOrderTimeline(order.id);
                        }
                      }}
                      title="Toggle timeline"
                    >
                      <Clock size={12} />
                      {expandedTimeline === order.id ? "Hide" : "View Timeline"}
                    </Button>
                  </td>
                  <td className="px-4 py-3">
                    <a href={`/api/orders/label?orderId=${order.id}&template=1`} target="_blank"
                      style={{ display:"inline-flex", alignItems:"center", gap:4, color:"var(--muted)", fontSize:12, fontWeight:600, textDecoration:"none", padding:"4px 8px", borderRadius:6, border:"1px solid var(--border)", marginLeft:4 }}>
                      🖨️
                    </a>
                  </td>
                </tr>
                  );
                })()}
                {expandedTimeline === order.id && (
                  <tr key={`${order.id}-timeline`} style={{background:'color-mix(in srgb, var(--text) 4%, var(--bg))'}}>
                    <td colSpan={10} className="px-6 py-4">
                      <div className="flex items-center gap-2 mb-3">
                        <Clock size={14} style={{color:'var(--text-muted)'}} />
                        <span className="text-xs font-semibold uppercase tracking-wide" style={{color:'var(--text-muted)'}}>Status History</span>
                      </div>
                      {(() => {
                        const timelineEntries = timelineByOrderId[order.id] ?? order.statusHistory ?? [];

                        if (timelineLoadingOrderId === order.id && timelineEntries.length === 0) {
                          return <p className="text-xs" style={{color:'var(--text-muted)'}}>Loading history...</p>;
                        }

                        if (timelineEntries.length === 0) {
                          return <p className="text-xs" style={{color:'var(--text-muted)'}}>No history recorded yet.</p>;
                        }

                        return (
                          <ol className="relative border-l ml-2" style={{borderColor:'var(--border)'}}>
                            {timelineEntries.map((entry, idx) => {
                              const eventTime = entry.createdAt || entry.timestamp || "";
                              return (
                                <li key={`${entry.status}-${eventTime}-${idx}`} className="mb-4 ml-4 last:mb-0">
                                  <span className={`absolute -left-1.5 mt-1 h-3 w-3 rounded-full border-2 ${timelineDotClass(entry.status)}`} style={{borderColor:'var(--card)'}} />
                                  <p className="text-xs font-semibold" style={{color:'var(--text)'}}>
                                    {getShipmentStatusLabel(entry.status)}
                                  </p>
                                  <time className="text-[11px]" style={{color:'var(--text-muted)'}}>
                                    {eventTime ? new Date(eventTime).toLocaleString() : "-"}
                                  </time>
                                  {entry.note && (
                                    <p className="text-[11px] mt-0.5" style={{color:'var(--text-muted)'}}>{entry.note}</p>
                                  )}
                                  {order.driver?.name && (idx === timelineEntries.length - 1 || entry.note?.toLowerCase().includes("picked") || entry.note?.toLowerCase().includes("delivered") || entry.note?.toLowerCase().includes("failed")) && (
                                    <p className="text-[11px] mt-0.5" style={{color:'var(--text-muted)'}}>Driver: {order.driver.name}</p>
                                  )}
                                </li>
                              );
                            })}
                          </ol>
                        );
                      })()}
                    </td>
                  </tr>
                )}
                </Fragment>
              )) : (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center">
                    <div className="flex flex-col items-center gap-2" style={{color:'var(--text-muted)'}}>
                      <span className="text-3xl">📦</span>
                      <p className="text-sm font-semibold">No orders found.</p>
                      <p className="text-xs">Create a new order or adjust your filters.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="ds-card overflow-hidden">
          <div className="px-4 py-3 border-b" style={{borderColor:'var(--border)'}}>
            <h2 className="font-semibold" style={{color:'var(--text)'}}>{t("drivers.moduleTitle")}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="ds-table-header text-left">
                <tr>
                  <th className="px-4 py-3">{t("drivers.title")}</th>
                  <th className="px-4 py-3">{t("drivers.status")}</th>
                  <th className="px-4 py-3">{t("drivers.assignedOrders")}</th>
                  <th className="px-4 py-3">{t("drivers.performance")}</th>
                </tr>
              </thead>
              <tbody>
                {driverLoad.map((driver) => (
                  <tr key={driver.id} className="border-t" style={{borderColor:'var(--border)'}}>
                    <td className="px-4 py-3 font-medium" style={{color:'var(--text)'}}>
                      {driver.name}
                      <span className="ml-2 text-xs" style={{color:'var(--text-muted)'}}>
                        {driver.outsourced ? `Outsourced: ${driver.company}` : "In-house"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="px-2 py-1 rounded-full text-xs font-semibold"
                        style={driver.status === "AVAILABLE"
                          ? {background:'color-mix(in srgb, var(--success) 18%, transparent)',color:'var(--success)'}
                          : {background:'color-mix(in srgb, var(--warning) 18%, transparent)',color:'var(--warning)'}}
                      >
                        {driver.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">{driver.assignedOrders}</td>
                    <td className="px-4 py-3">{driver.completionRate}% delivered</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="ds-card overflow-hidden">
          <div className="px-4 py-3 border-b" style={{borderColor:'var(--border)'}}>
            <h2 className="font-semibold" style={{color:'var(--text)'}}>{t("logistics.merchantsModuleTitle")}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="ds-table-header text-left">
                <tr>
                  <th className="px-4 py-3">{t("logistics.merchant")}</th>
                  <th className="px-4 py-3">{t("logistics.ordersCount")}</th>
                  <th className="px-4 py-3">{t("dashboard.totalRevenue")}</th>
                </tr>
              </thead>
              <tbody>
                {merchantStats.map((merchant) => (
                  <tr key={merchant.id} className="border-t border-[var(--border)]">
                    <td className="px-4 py-3 font-medium text-[var(--text)]">{merchant.name}</td>
                    <td className="px-4 py-3">{merchant.ordersCount}</td>
                    <td className="px-4 py-3 font-semibold text-indigo-600">EGP {merchant.revenue.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
