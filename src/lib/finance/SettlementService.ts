import prisma from '@/lib/prisma';

type OwnerType = 'MERCHANT' | 'DRIVER';

type SettlementResult = {
  settled: boolean;
  ownerId: string;
  ownerType: OwnerType;
  transactionCount: number;
  settledAmountMinor: bigint;
};

function buildSettlementReferenceId(ownerType: OwnerType, ownerId: string) {
  return `SETTLEMENT:${ownerType}:${ownerId}:${Date.now()}`;
}

function logSettlement(params: {
  ownerId: string;
  ownerType: OwnerType;
  settled: boolean;
  transactionCount: number;
  settledAmountMinor: bigint;
}) {
  console.info('[SettlementService] settlement processed', {
    ownerId: params.ownerId,
    ownerType: params.ownerType,
    settled: params.settled,
    transactionCount: params.transactionCount,
    settledAmountMinor: params.settledAmountMinor.toString(),
  });
}

async function settleOwner(ownerId: string, ownerType: OwnerType): Promise<SettlementResult> {
  if (!ownerId || !ownerId.trim()) {
    throw new Error(`${ownerType} ID is required.`);
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { ownerId },
      select: {
        id: true,
        ownerType: true,
        currency: true,
        pendingMinor: true,
      },
    });

    if (!wallet || wallet.ownerType !== ownerType) {
      logSettlement({
        ownerId,
        ownerType,
        settled: false,
        transactionCount: 0,
        settledAmountMinor: 0n,
      });

      return {
        settled: false,
        ownerId,
        ownerType,
        transactionCount: 0,
        settledAmountMinor: 0n,
      };
    }

    const pendingTransactions = await tx.transaction.findMany({
      where: {
        walletId: wallet.id,
        phase: 'PENDING',
        type: 'CREDIT',
        status: 'COMPLETED',
        amountMinor: {
          gt: 0,
        },
      },
      select: {
        id: true,
        amountMinor: true,
        walletId: true,
        type: true,
        phase: true,
      },
    });

    if (pendingTransactions.length === 0) {
      logSettlement({
        ownerId,
        ownerType,
        settled: false,
        transactionCount: 0,
        settledAmountMinor: 0n,
      });

      return {
        settled: false,
        ownerId,
        ownerType,
        transactionCount: 0,
        settledAmountMinor: 0n,
      };
    }

    const settledAmountMinor = pendingTransactions.reduce(
      (sum, txItem) => sum + txItem.amountMinor,
      0n
    );

    const hasInvalidTransaction = pendingTransactions.some(
      (txItem) =>
        txItem.walletId !== wallet.id ||
        txItem.phase !== 'PENDING' ||
        txItem.type !== 'CREDIT' ||
        txItem.amountMinor <= 0n
    );

    if (hasInvalidTransaction) {
      throw new Error(`Invalid settlement transaction set for ${ownerType} ${ownerId}.`);
    }

    if (settledAmountMinor < 0n) {
      throw new Error('Invalid pending transaction total.');
    }

    if (wallet.pendingMinor < settledAmountMinor) {
      throw new Error(
        `Wallet pendingMinor is lower than pending transactions total for ${ownerType} ${ownerId}.`
      );
    }

    await tx.wallet.update({
      where: { id: wallet.id },
      data: {
        pendingMinor: {
          decrement: settledAmountMinor,
        },
        availableMinor: {
          increment: settledAmountMinor,
        },
      },
    });

    await tx.transaction.updateMany({
      where: {
        id: {
          in: pendingTransactions.map((txItem) => txItem.id),
        },
        walletId: wallet.id,
        phase: 'PENDING',
        type: 'CREDIT',
      },
      data: {
        phase: 'AVAILABLE',
      },
    });

    await tx.financeAuditLog.create({
      data: {
        actionType: 'SETTLEMENT',
        referenceId: buildSettlementReferenceId(ownerType, ownerId),
        userId: null,
        amountMinor: settledAmountMinor,
        currency: wallet.currency,
        metadata: JSON.stringify({
          ownerId,
          ownerType,
          transactionCount: pendingTransactions.length,
          transactionIds: pendingTransactions.map((txItem) => txItem.id),
          settledAmountMinor: settledAmountMinor.toString(),
        }),
      },
    });

    logSettlement({
      ownerId,
      ownerType,
      settled: true,
      transactionCount: pendingTransactions.length,
      settledAmountMinor,
    });

    return {
      settled: true,
      ownerId,
      ownerType,
      transactionCount: pendingTransactions.length,
      settledAmountMinor,
    };
  });
}

export class SettlementService {
  static async settleMerchant(merchantId: string): Promise<SettlementResult> {
    return settleOwner(merchantId, 'MERCHANT');
  }

  static async settleDriver(driverId: string): Promise<SettlementResult> {
    return settleOwner(driverId, 'DRIVER');
  }
}

export async function settleMerchant(merchantId: string): Promise<SettlementResult> {
  return SettlementService.settleMerchant(merchantId);
}

export async function settleDriver(driverId: string): Promise<SettlementResult> {
  return SettlementService.settleDriver(driverId);
}
