-- CreateTable
CREATE TABLE "BillingPayment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'PAYMOB',
    "plan" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "paymentId" TEXT,
    "paymobOrderId" TEXT,
    "checkoutUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BillingPayment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_paymentId_key" ON "BillingPayment"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_paymobOrderId_key" ON "BillingPayment"("paymobOrderId");

-- CreateIndex
CREATE INDEX "BillingPayment_organizationId_status_idx" ON "BillingPayment"("organizationId", "status");

-- CreateIndex
CREATE INDEX "BillingPayment_createdAt_idx" ON "BillingPayment"("createdAt");