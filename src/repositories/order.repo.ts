import type { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';

export class OrderRepository {

  /**
   * Universal safe order lookup inside or outside a transaction
   */
  async findByIdOrTracking(client: Prisma.TransactionClient, orderId: string, args?: Omit<Prisma.OrderFindFirstArgs, 'where'>) {
    const id = String(orderId ?? '').trim();
    if (!id) return null;

    return client.order.findFirst({
      where: {
        OR: [
          { id },
          { trackingId: id }
        ]
      },
      include: { driver: true },
      ...args,
    });
  }

  /**
   * Find driver by ID
   */
  async findDriverById(driverId: string) {
    return prisma.driver.findUnique({
      where: { id: driverId },
    });
  }

  /**
   * Update order status
   */
  async updateStatus(
    tx: Prisma.TransactionClient,
    orderId: string,
    currentStatus: string,
    nextStatus: string
  ) {
    return tx.order.updateMany({
      where: { id: orderId, status: currentStatus },
      data: { status: nextStatus },
    });
  }

  /**
   * Update driver status
   */
  async updateDriverStatus(
    tx: Prisma.TransactionClient,
    driverId: string,
    status: string
  ) {
    return tx.driver.update({
      where: { id: driverId },
      data: { status },
    });
  }

  /**
   * Update order data (Generic)
   */
  async updateOrder(
    tx: Prisma.TransactionClient,
    orderId: string,
    data: Prisma.OrderUpdateInput
  ) {
    return tx.order.update({
      where: { id: orderId },
      data,
      include: { driver: true },
    });
  }

  /**
   * Get Order Timeline
   */
  async getOrderTimeline(orderId: string) {
    return prisma.orderTimeline.findMany({
      where: { orderId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        status: true,
        note: true,
        createdAt: true,
        description: true,
        timestamp: true,
      },
    });
  }

  /**
   * List orders with pagination
   */
  async listOrders(params: { skip?: number; take?: number; cursor?: string; where?: Prisma.OrderWhereInput }) {
    const { skip = 0, take = 50, cursor, where } = params;
    
    const query: Prisma.OrderFindManyArgs = {
      take,
      skip: cursor ? skip + 1 : skip,
      where,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        trackingId: true,
        status: true,
        customerName: true,
        customerPhone: true,
        deliveryAddress: true,
        codAmount: true,
        createdAt: true,
        driverId: true,
        driver: {
          select: { id: true, name: true, status: true }
        },
        merchant: {
          select: { id: true, companyName: true }
        }
      }
    };

    if (cursor) {
      query.cursor = { id: cursor };
    }

    return prisma.order.findMany(query);
  }

  /**
   * Create new order
   */
  async createOrder(data: Prisma.OrderCreateInput) {
    return prisma.order.create({
      data,
    });
  }

  /**
   * Import bulk orders with batching
   */
  async importBulkOrders(data: Prisma.OrderCreateManyInput[], batchSize = 5000) {
    const results = { count: 0 };
    
    // Chunking to handle 100k+ rows efficiently without overflowing memory
    for (let i = 0; i < data.length; i += batchSize) {
      const chunk = data.slice(i, i + batchSize);
      const res = await prisma.order.createMany({
        data: chunk,
        skipDuplicates: true,
      });
      results.count += res.count;
    }
    
    return results;
  }
}

export const orderRepo = new OrderRepository();
