import { PrismaClient } from '@prisma/client';
import { FinanceService } from '../src/lib/finance/FinanceService';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed with financial data...\n');

  try {
    // 1. Create Organization
    const org = await prisma.organization.create({
      data: {
        name: 'Sample Logistics Co.',
        country: 'Egypt',
        currency: 'EGP',
        subscriptionPlan: 'PRO',
        subscriptionState: 'ACTIVE',
      },
    });
    console.log('✓ Organization created:', org.id);

    // 2. Create Merchant
    const merchant = await prisma.merchant.create({
      data: {
        organizationId: org.id,
        companyName: 'Sample E-Commerce Store',
        contactName: 'Ahmed Hassan',
        phone: '+201001234567',
        email: 'merchant@sample.com',
        address: 'Cairo, Egypt',
        country: 'Egypt',
        shippingStatus: 'ACTIVE',
        isShippingMerchant: true,
      },
    });
    console.log('✓ Merchant created:', merchant.id);

    // 3. Create Driver
    const driver = await prisma.driver.create({
      data: {
        organizationId: org.id,
        name: 'Mohamed Ahmed',
        phone: '+201009876543',
        vehicleType: 'MOTORCYCLE',
        status: 'AVAILABLE',
        driverType: 'BOTH',
        latitude: 30.0444,
        longitude: 31.2357,
      },
    });
    console.log('✓ Driver created:', driver.id);

    // Ensure driver location history exists
    await prisma.driverLocation.create({
      data: {
        driverId: driver.id,
        lat: 30.0444,
        lng: 31.2357,
      }
    });

    // 4. Create Customer
    const customer = await prisma.customer.create({
      data: {
        organizationId: org.id,
        name: 'Fatima Ali',
        phone: '+201234567890',
        address: 'Giza, Egypt',
      },
    });
    console.log('✓ Customer created:', customer.id);

    // 5. Create 5 delivered orders with different COD amounts
    const codAmounts = [500, 1200, 350, 2000, 750];
    const createdOrderIds: string[] = [];

    for (let i = 0; i < 5; i++) {
      const order = await prisma.order.create({
        data: {
          organizationId: org.id,
          trackingId: `SAMPLE-${Date.now()}-${i}`,
          merchantId: merchant.id,
          customerId: customer.id,
          driverId: driver.id,
          customerName: customer.name,
          customerPhone: customer.phone,
          deliveryAddress: '123 Main Street, Giza, Egypt',
          pickupAddress: 'Merchant Warehouse, Cairo, Egypt',
          codAmount: codAmounts[i],
          currency: 'EGP',
          status: 'DELIVERED',
        },
      });

      createdOrderIds.push(order.id);
      console.log(`✓ Order ${i + 1} created: ${order.trackingId} (COD: ${codAmounts[i]} EGP)`);
    }

    // 6. Trigger FinanceService for each order
    console.log('\n💰 Processing financial flows...\n');

    for (let i = 0; i < createdOrderIds.length; i++) {
      try {
        await FinanceService.processDeliveryFinance(createdOrderIds[i]);
        console.log(`✓ Finance processed for order ${i + 1}`);
      } catch (error) {
        console.error(`✗ Finance processing failed for order ${i + 1}:`, error);
      }
    }

    // 7. Display summary
    console.log('\n📊 Seeding Summary:\n');

    const totalTransactions = await prisma.transaction.count();
    const totalWallets = await prisma.wallet.count();
    const locks = await prisma.financeExecutionLock.count();

    console.log(`  Transactions created: ${totalTransactions}`);
    console.log(`  Wallets created: ${totalWallets}`);
    console.log(`  Finance locks: ${locks}`);

    // 8. Show wallet balances
    const wallets = await prisma.wallet.findMany({
      where: { organizationId: org.id },
    });

    if (wallets.length > 0) {
      console.log('\n💵 Wallet Balances:\n');
      for (const wallet of wallets) {
        const availableMajor = Number(wallet.availableMinor) / 100;
        const pendingMajor = Number(wallet.pendingMinor) / 100;
        console.log(`  ${wallet.ownerType} (${wallet.ownerId.slice(0, 8)}...)`);
        console.log(`    Available: ${availableMajor.toFixed(2)} EGP`);
        console.log(`    Pending: ${pendingMajor.toFixed(2)} EGP\n`);
      }
    }

    console.log('✅ Database seeding completed successfully!\n');
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
// TEST CONNECTION 123
