export {
  SHIPMENT_STATUS_FLOW,
  LEGACY_ORDER_STATUS_FLOW as LEGACY_STATUS_FLOW,
  STATUS_LABELS,
  getShipmentStatusLabel,
  isAssignableShipmentStatus,
  isDeliveredShipmentStatus,
  isDeliveryActiveShipmentStatus,
  isPendingDashboardShipmentStatus,
  isSupportedShipmentStatus,
  isTerminalShipmentStatus,
  isTransitDashboardShipmentStatus,
  normalizeShipmentStatus,
} from '@/modules/orders/shipment_status/constants';

export { isValidTransition, getAllowedNextStatuses } from '@/modules/orders/shipment_status/validator';

export type {
  LegacyOrderStatus as LegacyShipmentStatus,
  ShipmentStatus,
  OrderStatus,
} from '@/modules/orders/shipment_status/constants';