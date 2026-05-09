/*
  Warnings:

  - A unique constraint covering the columns `[phone,name]` on the table `Customer` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Customer_phone_key";

-- CreateIndex
CREATE UNIQUE INDEX "Customer_phone_name_key" ON "Customer"("phone", "name");
