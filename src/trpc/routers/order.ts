import { z } from 'zod';
import { router, publicProcedure } from '../server';
import { OrderService } from '@/services/order.service';

export const orderRouter = router({
  getAll: publicProcedure
    .input(
      z.object({
        cursor: z.string().nullish(),
        pageSize: z.number().min(1).max(100).nullish(),
        status: z.string().nullish(),
      })
    )
    .query(async ({ input }) => {
      return await OrderService.listOrders({
        cursor: input.cursor ?? undefined,
        pageSize: input.pageSize ?? undefined,
        status: input.status ?? undefined,
      });
    }),

  create: publicProcedure
    .input(
      z.object({
        merchantId: z.string(),
        organizationId: z.string(),
        customerName: z.string(),
        customerPhone: z.string(),
        deliveryAddress: z.string(),
        codAmount: z.number().positive(),
        productName: z.string(),
        orderCode: z.string().nullish(),
        city: z.string().nullish(),
        area: z.string().nullish(),
        landmark: z.string().nullish(),
        notes: z.string().nullish(),
      })
    )
    .mutation(async ({ input }) => {
      return await OrderService.createOrder(input);
    }),
});
