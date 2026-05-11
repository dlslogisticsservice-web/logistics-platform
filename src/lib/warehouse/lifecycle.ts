export const WAREHOUSE_LIFECYCLE_STATUSES = [
  'PENDING_RECEIPT',
  'RECEIVED_AT_WAREHOUSE',
  'SORTING',
  'READY_FOR_DISPATCH',
  'RETURNED_TO_WAREHOUSE',
] as const;

export type WarehouseLifecycleStatus = (typeof WAREHOUSE_LIFECYCLE_STATUSES)[number];

const WAREHOUSE_STATUS_ALIASES: Record<string, WarehouseLifecycleStatus> = {
  IN_WAREHOUSE: 'RECEIVED_AT_WAREHOUSE',
  RECEIVED: 'RECEIVED_AT_WAREHOUSE',
  DISPATCHED: 'READY_FOR_DISPATCH',
  SORTED: 'SORTING',
  RETURNED: 'RETURNED_TO_WAREHOUSE',
};

export const WAREHOUSE_STATUS_LABELS: Record<WarehouseLifecycleStatus, string> = {
  PENDING_RECEIPT: 'Pending receipt',
  RECEIVED_AT_WAREHOUSE: 'Received at warehouse',
  SORTING: 'Sorting',
  READY_FOR_DISPATCH: 'Ready for dispatch',
  RETURNED_TO_WAREHOUSE: 'Returned to warehouse',
};

export const WAREHOUSE_STATUS_FLOW: Record<WarehouseLifecycleStatus, WarehouseLifecycleStatus[]> = {
  PENDING_RECEIPT: ['RECEIVED_AT_WAREHOUSE', 'RETURNED_TO_WAREHOUSE'],
  RECEIVED_AT_WAREHOUSE: ['SORTING', 'READY_FOR_DISPATCH'],
  SORTING: ['READY_FOR_DISPATCH'],
  READY_FOR_DISPATCH: [],
  RETURNED_TO_WAREHOUSE: ['RECEIVED_AT_WAREHOUSE', 'SORTING', 'READY_FOR_DISPATCH'],
};

function normalizeWarehouseStatusKey(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]+/g, '_');
}

export function normalizeWarehouseStatus(value: string): WarehouseLifecycleStatus {
  const normalized = normalizeWarehouseStatusKey(value);
  if ((WAREHOUSE_LIFECYCLE_STATUSES as readonly string[]).includes(normalized)) {
    return normalized as WarehouseLifecycleStatus;
  }

  return WAREHOUSE_STATUS_ALIASES[normalized] ?? 'PENDING_RECEIPT';
}

export function isWarehouseLifecycleStatus(value: string): boolean {
  const normalized = normalizeWarehouseStatusKey(value);
  return normalized in WAREHOUSE_STATUS_ALIASES || (WAREHOUSE_LIFECYCLE_STATUSES as readonly string[]).includes(normalized);
}

export function canTransitionWarehouseStatus(currentStatus: string, nextStatus: string): boolean {
  const normalizedCurrent = normalizeWarehouseStatus(currentStatus);
  const normalizedNext = normalizeWarehouseStatus(nextStatus);

  if (normalizedCurrent === normalizedNext) {
    return false;
  }

  return (WAREHOUSE_STATUS_FLOW[normalizedCurrent] ?? []).includes(normalizedNext);
}

export function getWarehouseStatusLabel(value: string): string {
  return WAREHOUSE_STATUS_LABELS[normalizeWarehouseStatus(value)];
}