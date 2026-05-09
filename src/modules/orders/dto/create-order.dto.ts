import { z } from 'zod';

export const createOrderSchema = z.object({
  customerName: z.string().min(2, 'Customer name is required'),
  customerPhone: z.string().min(5, 'Valid phone is required'),
  address: z.string().min(5, 'Delivery address is required'),
  COD: z.coerce.number().min(0).default(0),
  merchantId: z.string().min(1).optional(),
  notes: z.string().optional(),
});

export type CreateOrderDto = z.infer<typeof createOrderSchema>;
