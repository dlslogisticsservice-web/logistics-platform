import prisma from "@/lib/prisma";
import { FinanceService } from "@/lib/finance/FinanceService";

const DEFAULT_COMMISSION_RATE = 0.1;

export async function applyShippingDeliveryFinance(params: {
  orderId: string;
  merchantId: string | null;
  organizationId?: string | null;
  codAmount: number;
}) {
  if (!params.merchantId || params.codAmount <= 0) {
    return;
  }

  const existingCodTx = await prisma.transaction.findFirst({
    where: {
      orderId: params.orderId,
      type: "COD_COLLECTED",
      wallet: {
        ownerId: params.merchantId,
        ownerType: "MERCHANT",
      },
    },
    select: { id: true },
  });

  if (existingCodTx) {
    return;
  }

  // Delegate to the centralized finance engine to keep wallet, transaction,
  // idempotency, and audit behaviors consistent across all entry points.
  await FinanceService.processDeliveryFinance(params.orderId);
}
