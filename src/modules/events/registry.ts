import { ShipmentEventType, ShipmentEventHandler } from './types';
import { handleOrderCreated } from './handlers/orderCreated.handler';

const registry: Record<ShipmentEventType, ShipmentEventHandler[]> = {
  ORDER_CREATED: [handleOrderCreated],
  ORDER_ASSIGNED: [],
  OUT_FOR_DELIVERY: [],
  DELIVERED: [],
  FAILED: [],
};

export function getHandlersForEvent(type: ShipmentEventType): ShipmentEventHandler[] {
  return registry[type] || [];
}
