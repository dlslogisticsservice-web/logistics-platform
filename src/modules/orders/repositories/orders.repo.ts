import prisma from '@/lib/prisma';
import type { Prisma } from '@prisma/client';

export const OrdersRepo = {
  create(data: Prisma.OrderCreateInput) {
    return prisma.order.create({ data });
  },

  findMany(args: Prisma.OrderFindManyArgs) {
    return prisma.order.findMany(args);
  },

  findById(id: string, args?: Omit<Prisma.OrderFindUniqueArgs, 'where'>) {
    return prisma.order.findUnique({
      where: { id },
      ...(args ?? {}),
    });
  },

  update(id: string, data: Prisma.OrderUpdateInput) {
    return prisma.order.update({
      where: { id },
      data,
    });
  },
};
