export const LEGACY_ORDER_STATUS_FLOW = ['PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'] as const;

export const SHIPMENT_STATUS_FLOW = [
  'CREATED',
  'PICKUP_REQUESTED',
  'HANDED_TO_DRIVER',
  'PICKUP_CONFIRMED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'FAILED_DELIVERY',
  'DELIVERY_REJECTED',
  'RETURNED',
] as const;

export type LegacyOrderStatus = (typeof LEGACY_ORDER_STATUS_FLOW)[number];
export type ShipmentStatus = (typeof SHIPMENT_STATUS_FLOW)[number];
export type OrderStatus = LegacyOrderStatus | ShipmentStatus;
