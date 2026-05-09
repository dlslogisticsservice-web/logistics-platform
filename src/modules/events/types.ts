export type ShipmentEventType =
  | "ORDER_CREATED"
  | "ORDER_ASSIGNED"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "FAILED";

export interface ShipmentEventPayload {
  orderId: string;
  [key: string]: any;
}

export interface ShipmentEvent {
  type: ShipmentEventType;
  payload: ShipmentEventPayload;
}

export type ShipmentEventHandler = (event: ShipmentEvent) => Promise<void> | void;
