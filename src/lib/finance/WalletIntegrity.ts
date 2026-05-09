import prisma from '@/lib/prisma';

type WalletIntegrityIssue = {
  code:
    | 'WALLET_NOT_FOUND'
    | 'NEGATIVE_AVAILABLE_BALANCE'
    | 'NEGATIVE_PENDING_BALANCE'
    | 'AVAILABLE_MISMATCH'
    | 'PENDING_MISMATCH'
    | 'TOTAL_MISMATCH'
    | 'MISSING_TRANSACTION_FOR_WALLET_STATE';
  message: string;
};

type WalletIntegrityResult = {
  walletId: string;
  isValid: boolean;
  wallet: {
    availableMinor: bigint;
    pendingMinor: bigint;
  } | null;
  computed: {
    availableMinorFromTransactions: bigint;
    pendingMinorFromTransactions: bigint;
    totalMinorFromTransactions: bigint;
  };
  issues: WalletIntegrityIssue[];
};

function signedAmount(amountMinor: bigint, type: string): bigint {
  if (type === 'DEBIT') {
    return -amountMinor;
  }

  return amountMinor;
}

export async function validateWalletIntegrity(walletId: string): Promise<WalletIntegrityResult> {
  if (!walletId || !walletId.trim()) {
    throw new Error('Wallet ID is required.');
  }

  const wallet = await prisma.wallet.findUnique({
    where: { id: walletId },
    select: {
      id: true,
      availableMinor: true,
      pendingMinor: true,
    },
  });

  if (!wallet) {
    return {
      walletId,
      isValid: false,
      wallet: null,
      computed: {
        availableMinorFromTransactions: 0n,
        pendingMinorFromTransactions: 0n,
        totalMinorFromTransactions: 0n,
      },
      issues: [
        {
          code: 'WALLET_NOT_FOUND',
          message: `Wallet ${walletId} was not found.`,
        },
      ],
    };
  }

  const transactions = await prisma.transaction.findMany({
    where: {
      walletId: wallet.id,
      status: 'COMPLETED',
    },
    select: {
      amountMinor: true,
      type: true,
      phase: true,
    },
  });

  let availableMinorFromTransactions = 0n;
  let pendingMinorFromTransactions = 0n;

  for (const transaction of transactions) {
    const value = signedAmount(transaction.amountMinor, transaction.type);

    if (transaction.phase === 'AVAILABLE') {
      availableMinorFromTransactions += value;
    } else if (transaction.phase === 'PENDING') {
      pendingMinorFromTransactions += value;
    }
  }

  const totalMinorFromTransactions = availableMinorFromTransactions + pendingMinorFromTransactions;

  const issues: WalletIntegrityIssue[] = [];

  if (wallet.availableMinor < 0n) {
    issues.push({
      code: 'NEGATIVE_AVAILABLE_BALANCE',
      message: 'Wallet availableMinor must not be negative.',
    });
  }

  if (wallet.pendingMinor < 0n) {
    issues.push({
      code: 'NEGATIVE_PENDING_BALANCE',
      message: 'Wallet pendingMinor must not be negative.',
    });
  }

  if (wallet.availableMinor !== availableMinorFromTransactions) {
    issues.push({
      code: 'AVAILABLE_MISMATCH',
      message: `availableMinor mismatch: wallet=${wallet.availableMinor.toString()} transactions=${availableMinorFromTransactions.toString()}.`,
    });
  }

  if (wallet.pendingMinor !== pendingMinorFromTransactions) {
    issues.push({
      code: 'PENDING_MISMATCH',
      message: `pendingMinor mismatch: wallet=${wallet.pendingMinor.toString()} transactions=${pendingMinorFromTransactions.toString()}.`,
    });
  }

  const walletTotal = wallet.availableMinor + wallet.pendingMinor;
  if (walletTotal !== totalMinorFromTransactions) {
    issues.push({
      code: 'TOTAL_MISMATCH',
      message: `total balance mismatch: wallet=${walletTotal.toString()} transactions=${totalMinorFromTransactions.toString()}.`,
    });
  }

  const hasWalletState = wallet.availableMinor !== 0n || wallet.pendingMinor !== 0n;
  if (hasWalletState && transactions.length === 0) {
    issues.push({
      code: 'MISSING_TRANSACTION_FOR_WALLET_STATE',
      message: 'Wallet has non-zero state without any completed transaction.',
    });
  }

  return {
    walletId: wallet.id,
    isValid: issues.length === 0,
    wallet: {
      availableMinor: wallet.availableMinor,
      pendingMinor: wallet.pendingMinor,
    },
    computed: {
      availableMinorFromTransactions,
      pendingMinorFromTransactions,
      totalMinorFromTransactions,
    },
    issues,
  };
}
