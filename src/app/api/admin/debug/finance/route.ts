import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { validateWalletIntegrity } from '@/lib/finance/WalletIntegrity';

const CORRUPTION_CODES = new Set([
  'NEGATIVE_AVAILABLE_BALANCE',
  'NEGATIVE_PENDING_BALANCE',
]);

export async function GET(request: Request) {
  try {
    const organizationId = request.headers.get('x-organization-id');

    const walletScope = organizationId
      ? {
          organizationId,
        }
      : {};

    const [totalWallets, totalTransactions, wallets] = await Promise.all([
      prisma.wallet.count({
        where: walletScope,
      }),
      prisma.transaction.count({
        where: organizationId
          ? {
              wallet: {
                is: {
                  organizationId,
                },
              },
            }
          : {},
      }),
      prisma.wallet.findMany({
        where: walletScope,
        select: {
          id: true,
          ownerId: true,
          ownerType: true,
        },
      }),
    ]);

    const integrityResults = await Promise.all(
      wallets.map(async (wallet) => {
        const result = await validateWalletIntegrity(wallet.id);
        return {
          wallet,
          result,
        };
      })
    );

    const mismatches = integrityResults
      .filter((entry) => !entry.result.isValid)
      .map((entry) => ({
        walletId: entry.wallet.id,
        ownerId: entry.wallet.ownerId,
        ownerType: entry.wallet.ownerType,
        issues: entry.result.issues,
      }));

    const corruptedWallets = integrityResults
      .filter((entry) =>
        entry.result.issues.some((issue) => CORRUPTION_CODES.has(issue.code))
      )
      .map((entry) => ({
        walletId: entry.wallet.id,
        ownerId: entry.wallet.ownerId,
        ownerType: entry.wallet.ownerType,
        issues: entry.result.issues.filter((issue) => CORRUPTION_CODES.has(issue.code)),
      }));

    return NextResponse.json(
      {
        totalWallets,
        totalTransactions,
        mismatches,
        corruptedWallets,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Finance debug endpoint error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal server error' },
      { status: 500 }
    );
  }
}
