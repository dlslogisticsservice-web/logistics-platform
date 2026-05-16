import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { normalizeShipmentStatus } from '@/modules/orders/shipment_status/constants';

const DELIVERED_FINANCE_FLOW = 'DELIVERED_FINANCE';
const DEFAULT_COMMISSION_BPS = 1000; // 10.00%
const DEFAULT_DRIVER_EARNING_BPS = 1000; // 10.00%
const MINOR_UNIT_SCALE = 100;

function toMinorUnits(amount: number): bigint {
  if (!Number.isFinite(amount)) {
    throw new Error('Invalid amount value.');
  }

  const rounded = Math.round(amount * MINOR_UNIT_SCALE);
  if (rounded < 0) {
    throw new Error('Negative amounts are not allowed.');
  }

  return BigInt(rounded);
}

function applyBps(amountMinor: bigint, bps: number): bigint {
  if (bps < 0) {
    throw new Error('Negative basis points are not allowed.');
  }

  return (amountMinor * BigInt(bps)) / 10000n;
}

function assertCurrencyMatch(walletCurrency: string, targetCurrency: string, ownerId: string) {
  if (walletCurrency !== targetCurrency) {
    throw new Error(
      `Currency mismatch for wallet owner ${ownerId}: expected ${targetCurrency}, found ${walletCurrency}.`
    );
  }
}

async function getOrCreateWallet(tx: Prisma.TransactionClient, params: {
  ownerId: string;
  ownerType: string;
  organizationId?: string | null;
  currency: string;
}) {
  const existing = await tx.wallet.findUnique({
    where: { ownerId: params.ownerId },
    select: { id: true, currency: true },
  });

  if (existing) {
    assertCurrencyMatch(existing.currency, params.currency, params.ownerId);
    return existing;
  }

  return tx.wallet.create({
    data: {
      ownerId: params.ownerId,
      ownerType: params.ownerType,
      organizationId: params.organizationId || null,
      currency: params.currency,
    },
    select: { id: true, currency: true },
  });
}

function getPlatformOwnerId(organizationId?: string | null) {
  return `PLATFORM:${organizationId || 'GLOBAL'}`;
}

export class FinanceService {
  static async processDeliveryFinance(orderId: string) {
    if (!orderId || !orderId.trim()) {
      throw new Error('Order ID is required.');
    }

    return prisma.$transaction(async (tx) => {
      try {
        await tx.financeExecutionLock.create({
          data: {
            orderId,
            flowType: DELIVERED_FINANCE_FLOW,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          return {
            processed: false,
            reason: 'ALREADY_PROCESSED',
          } as const;
        }

        throw error;
      }

      const order = await tx.order.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          status: true,
          codAmount: true,
          currency: true,
          merchantId: true,
          driverId: true,
          organizationId: true,
        },
      });

      if (!order) {
        throw new Error('Order not found.');
      }

      if (normalizeShipmentStatus(order.status || 'CREATED') !== 'DELIVERED') {
        return {
          processed: false,
          reason: 'ORDER_NOT_DELIVERED',
        } as const;
      }

      if (!order.merchantId) {
        return {
          processed: false,
          reason: 'MISSING_MERCHANT',
        } as const;
      }

      const currency = (order.currency || 'EGP').toUpperCase();
      const codMinor = toMinorUnits(order.codAmount || 0);

      if (codMinor === 0n) {
        return {
          processed: false,
          reason: 'ZERO_COD',
        } as const;
      }

      const commissionMinor = applyBps(codMinor, DEFAULT_COMMISSION_BPS);
      const driverEarningMinor = order.driverId
        ? applyBps(codMinor, DEFAULT_DRIVER_EARNING_BPS)
        : 0n;
      const merchantNetMinor = codMinor - commissionMinor - driverEarningMinor;

      if (commissionMinor < 0n || driverEarningMinor < 0n || merchantNetMinor < 0n) {
        throw new Error('Invalid computed financial values.');
      }

      const merchantWallet = await getOrCreateWallet(tx, {
        ownerId: order.merchantId,
        ownerType: 'MERCHANT',
        organizationId: order.organizationId,
        currency,
      });

      const platformWallet = await getOrCreateWallet(tx, {
        ownerId: getPlatformOwnerId(order.organizationId),
        ownerType: 'PLATFORM',
        organizationId: order.organizationId,
        currency,
      });

      const driverWallet = order.driverId
        ? await getOrCreateWallet(tx, {
          ownerId: order.driverId,
          ownerType: 'DRIVER',
          organizationId: order.organizationId,
          currency,
        })
        : null;

      if (merchantNetMinor > 0n) {
        await tx.transaction.create({
          data: {
            walletId: merchantWallet.id,
            userId: order.merchantId,
            orderId: order.id,
            amount: 0,
            amountMinor: merchantNetMinor,
            currency,
            type: 'CREDIT',
            phase: 'PENDING',
            status: 'COMPLETED',
            referenceType: 'COD',
            referenceId: order.id,
            description: 'Merchant pending COD after delivery commission split',
          },
        });

        await tx.wallet.update({
          where: { id: merchantWallet.id },
          data: {
            pendingMinor: {
              increment: merchantNetMinor,
            },
          },
        });
      }

      if (commissionMinor > 0n) {
        await tx.transaction.create({
          data: {
            walletId: platformWallet.id,
            orderId: order.id,
            amount: 0,
            amountMinor: commissionMinor,
            currency,
            type: 'CREDIT',
            phase: 'AVAILABLE',
            status: 'COMPLETED',
            referenceType: 'COMMISSION',
            referenceId: order.id,
            description: 'Platform commission recognized on delivered order',
          },
        });

        await tx.wallet.update({
          where: { id: platformWallet.id },
          data: {
            availableMinor: {
              increment: commissionMinor,
            },
          },
        });
      }

      if (driverWallet && driverEarningMinor > 0n) {
        await tx.transaction.create({
          data: {
            walletId: driverWallet.id,
            userId: order.driverId,
            orderId: order.id,
            amount: 0,
            amountMinor: driverEarningMinor,
            currency,
            type: 'CREDIT',
            phase: 'PENDING',
            status: 'COMPLETED',
            referenceType: 'DRIVER_EARNING',
            referenceId: order.id,
            description: 'Driver pending earning on delivered order',
          },
        });

        await tx.wallet.update({
          where: { id: driverWallet.id },
          data: {
            pendingMinor: {
              increment: driverEarningMinor,
            },
          },
        });
      }

      await tx.financeAuditLog.create({
        data: {
          actionType: 'DELIVERY_FINANCE',
          referenceId: order.id,
          userId: null,
          amountMinor: codMinor,
          currency,
          metadata: JSON.stringify({
            organizationId: order.organizationId,
            merchantId: order.merchantId,
            driverId: order.driverId,
            codMinor: codMinor.toString(),
            commissionMinor: commissionMinor.toString(),
            driverEarningMinor: driverEarningMinor.toString(),
            merchantNetMinor: merchantNetMinor.toString(),
          }),
        },
      });

      return {
        processed: true,
        orderId: order.id,
        currency,
        codMinor,
        commissionMinor,
        merchantNetMinor,
        driverEarningMinor,
      } as const;
    });
  }
}

export async function processDeliveryFinance(orderId: string) {
  return FinanceService.processDeliveryFinance(orderId);
}
