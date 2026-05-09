export {
  getShipmentStatusLabel,
  isAssignableShipmentStatus,
  isDeliveredShipmentStatus,
  isDeliveryActiveShipmentStatus,
  isSupportedShipmentStatus,
  isValidTransition,
  normalizeShipmentStatus,
  SHIPMENT_STATUS_FLOW,
  STATUS_LABELS,
  type ShipmentStatus,
} from '@/lib/orders/status';

export {
  appendShipmentLog,
  canTransitionShipmentStatus,
  createOrderStatusHistory,
} from '@/lib/shipping/workflow';

export {
  canTransitionStatus,
  isShipmentStatus,
  isShippingTransitionStatus,
} from '@/modules/orders/shipment_status/validator';
