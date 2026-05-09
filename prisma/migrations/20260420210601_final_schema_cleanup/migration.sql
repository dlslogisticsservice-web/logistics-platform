/*
  Warnings:

  - You are about to drop the column `lifecycleStatus` on the `Order` table. All the data in the column will be lost.
  - You are about to drop the column `shippingStatus` on the `Order` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Merchant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT,
    "companyName" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Default',
    "contactName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "country" TEXT,
    "balance" REAL NOT NULL DEFAULT 0.0,
    "shippingStatus" TEXT NOT NULL DEFAULT 'ACTIVE',
    "shippingApiKey" TEXT,
    "shippingApiKeyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "shippingActivatedAt" DATETIME,
    "isShippingMerchant" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Merchant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Merchant" ("address", "balance", "companyName", "contactName", "country", "createdAt", "email", "id", "isShippingMerchant", "organizationId", "phone", "shippingActivatedAt", "shippingApiKey", "shippingApiKeyEnabled", "shippingStatus", "updatedAt") SELECT "address", "balance", "companyName", "contactName", "country", "createdAt", "email", "id", "isShippingMerchant", "organizationId", "phone", "shippingActivatedAt", "shippingApiKey", "shippingApiKeyEnabled", "shippingStatus", "updatedAt" FROM "Merchant";
DROP TABLE "Merchant";
ALTER TABLE "new_Merchant" RENAME TO "Merchant";
CREATE UNIQUE INDEX "Merchant_name_key" ON "Merchant"("name");
CREATE UNIQUE INDEX "Merchant_shippingApiKey_key" ON "Merchant"("shippingApiKey");
CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "organizationId" TEXT,
    "tracking_id" TEXT NOT NULL,
    "order_code" TEXT,
    "merchantId" TEXT,
    "settlementId" TEXT,
    "driverSettlementId" TEXT,
    "customerId" TEXT,
    "customer_name" TEXT NOT NULL,
    "customer_phone" TEXT NOT NULL,
    "governorate" TEXT,
    "delivery_address" TEXT NOT NULL,
    "pickup_address" TEXT,
    "codAmount" REAL NOT NULL DEFAULT 0.0,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "shippingWorkflowEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "phone2" TEXT,
    "area" TEXT,
    "landmark" TEXT,
    "productName" TEXT NOT NULL DEFAULT 'Delivery Item',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "pickupBranch" TEXT,
    "deliveryType" TEXT,
    "driverLat" REAL,
    "driverLng" REAL,
    "driverId" TEXT,
    "branchId" TEXT,
    "warehouseStatus" TEXT NOT NULL DEFAULT 'PENDING_RECEIPT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_driverSettlementId_fkey" FOREIGN KEY ("driverSettlementId") REFERENCES "DriverSettlement" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Order_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "Branch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Order" ("branchId", "codAmount", "createdAt", "currency", "customerId", "customer_name", "customer_phone", "delivery_address", "driverId", "driverLat", "driverLng", "driverSettlementId", "governorate", "id", "merchantId", "notes", "organizationId", "pickup_address", "settlementId", "shippingWorkflowEnabled", "status", "tracking_id", "updatedAt", "warehouseStatus") SELECT "branchId", "codAmount", "createdAt", "currency", "customerId", "customer_name", "customer_phone", "delivery_address", "driverId", "driverLat", "driverLng", "driverSettlementId", "governorate", "id", "merchantId", "notes", "organizationId", "pickup_address", "settlementId", "shippingWorkflowEnabled", "status", "tracking_id", "updatedAt", "warehouseStatus" FROM "Order";
DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";
CREATE UNIQUE INDEX "Order_tracking_id_key" ON "Order"("tracking_id");
CREATE UNIQUE INDEX "Order_order_code_key" ON "Order"("order_code");
CREATE INDEX "Order_organizationId_branchId_idx" ON "Order"("organizationId", "branchId");
CREATE INDEX "Order_status_idx" ON "Order"("status");
CREATE INDEX "Order_tracking_id_idx" ON "Order"("tracking_id");
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");
CREATE INDEX "Order_status_createdAt_idx" ON "Order"("status", "createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
