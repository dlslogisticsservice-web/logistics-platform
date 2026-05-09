import { ValidationError } from '@/lib/errors';

export function validateAssignDriver(input: any) {
  if (!input.orderId || typeof input.orderId !== 'string') {
    throw new ValidationError('Invalid orderId');
  }

  if (typeof input.driverId !== 'string') {
    throw new ValidationError('Invalid driverId');
  }
}

export function validateStatusUpdate(input: any) {
  const allowed = [
    'CREATED',
    'PICKUP_REQUESTED',
    'PICKED_UP',
    'IN_TRANSIT',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'FAILED',
    'RETURNED',
  ];

  if (!input.orderId) {
    throw new ValidationError('Missing orderId');
  }

  if (!allowed.includes(input.status)) {
    throw new ValidationError('Invalid status');
  }
}
