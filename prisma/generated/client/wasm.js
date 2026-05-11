
Object.defineProperty(exports, "__esModule", { value: true });

const {
  PrismaClientKnownRequestError,
  PrismaClientUnknownRequestError,
  PrismaClientRustPanicError,
  PrismaClientInitializationError,
  PrismaClientValidationError,
  NotFoundError,
  getPrismaClient,
  sqltag,
  empty,
  join,
  raw,
  skip,
  Decimal,
  Debug,
  objectEnumValues,
  makeStrictEnum,
  Extensions,
  warnOnce,
  defineDmmfProperty,
  Public,
  getRuntime
} = require('./runtime/wasm.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = PrismaClientKnownRequestError;
Prisma.PrismaClientUnknownRequestError = PrismaClientUnknownRequestError
Prisma.PrismaClientRustPanicError = PrismaClientRustPanicError
Prisma.PrismaClientInitializationError = PrismaClientInitializationError
Prisma.PrismaClientValidationError = PrismaClientValidationError
Prisma.NotFoundError = NotFoundError
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = sqltag
Prisma.empty = empty
Prisma.join = join
Prisma.raw = raw
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = Extensions.getExtensionContext
Prisma.defineExtension = Extensions.defineExtension

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}





/**
 * Enums
 */
exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  Serializable: 'Serializable'
});

exports.Prisma.OrderScalarFieldEnum = {
  id: 'id',
  tenantId: 'tenantId',
  organizationId: 'organizationId',
  trackingId: 'trackingId',
  orderCode: 'orderCode',
  merchantId: 'merchantId',
  settlementId: 'settlementId',
  driverSettlementId: 'driverSettlementId',
  customerId: 'customerId',
  customerName: 'customerName',
  customerPhone: 'customerPhone',
  governorate: 'governorate',
  deliveryAddress: 'deliveryAddress',
  pickupAddress: 'pickupAddress',
  codAmount: 'codAmount',
  currency: 'currency',
  status: 'status',
  shippingWorkflowEnabled: 'shippingWorkflowEnabled',
  notes: 'notes',
  phone2: 'phone2',
  area: 'area',
  landmark: 'landmark',
  productName: 'productName',
  quantity: 'quantity',
  pickupBranch: 'pickupBranch',
  deliveryType: 'deliveryType',
  driverLat: 'driverLat',
  driverLng: 'driverLng',
  lat: 'lat',
  lng: 'lng',
  driverId: 'driverId',
  branchId: 'branchId',
  warehouseId: 'warehouseId',
  warehouseStatus: 'warehouseStatus',
  paymentMethod: 'paymentMethod',
  collectedAt: 'collectedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OrderStatusHistoryScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.OrderTimelineScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  status: 'status',
  fromStatus: 'fromStatus',
  note: 'note',
  actorId: 'actorId',
  actorType: 'actorType',
  source: 'source',
  metadata: 'metadata',
  organizationId: 'organizationId',
  tenantId: 'tenantId',
  createdAt: 'createdAt',
  description: 'description',
  timestamp: 'timestamp'
};

exports.Prisma.OrderEventScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  status: 'status',
  note: 'note',
  createdAt: 'createdAt'
};

exports.Prisma.DriverScalarFieldEnum = {
  id: 'id',
  tenantId: 'tenantId',
  organizationId: 'organizationId',
  name: 'name',
  phone: 'phone',
  vehicleType: 'vehicleType',
  latitude: 'latitude',
  longitude: 'longitude',
  status: 'status',
  driverType: 'driverType',
  branchId: 'branchId',
  deliveryFeePerOrder: 'deliveryFeePerOrder',
  bonusPercentage: 'bonusPercentage',
  baseSalary: 'baseSalary',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  lastLocationUpdate: 'lastLocationUpdate',
  pricePerOrder: 'pricePerOrder',
  bonusRate: 'bonusRate',
  bonusTarget: 'bonusTarget',
  notes: 'notes',
  isActive: 'isActive'
};

exports.Prisma.CustomerScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  name: 'name',
  phone: 'phone',
  address: 'address',
  notes: 'notes',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DriverSettlementScalarFieldEnum = {
  id: 'id',
  driverId: 'driverId',
  totalCOD: 'totalCOD',
  driverEarnings: 'driverEarnings',
  companyShare: 'companyShare',
  settledAmount: 'settledAmount',
  createdAt: 'createdAt'
};

exports.Prisma.DriverLocationScalarFieldEnum = {
  id: 'id',
  driverId: 'driverId',
  lat: 'lat',
  lng: 'lng',
  createdAt: 'createdAt'
};

exports.Prisma.WarehouseInventoryScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  merchantId: 'merchantId',
  branchId: 'branchId',
  warehouseId: 'warehouseId',
  sku: 'sku',
  name: 'name',
  quantity: 'quantity',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BranchScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  name: 'name',
  location: 'location',
  manager: 'manager',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WarehouseScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  branchId: 'branchId',
  name: 'name',
  location: 'location',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WalletScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  ownerId: 'ownerId',
  ownerType: 'ownerType',
  currency: 'currency',
  balance: 'balance',
  pendingBalance: 'pendingBalance',
  availableMinor: 'availableMinor',
  pendingMinor: 'pendingMinor',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TransactionScalarFieldEnum = {
  id: 'id',
  walletId: 'walletId',
  userId: 'userId',
  orderId: 'orderId',
  amount: 'amount',
  amountMinor: 'amountMinor',
  currency: 'currency',
  type: 'type',
  phase: 'phase',
  status: 'status',
  referenceType: 'referenceType',
  referenceId: 'referenceId',
  description: 'description',
  createdAt: 'createdAt'
};

exports.Prisma.FinanceExecutionLockScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  flowType: 'flowType',
  createdAt: 'createdAt'
};

exports.Prisma.FinanceAuditLogScalarFieldEnum = {
  id: 'id',
  actionType: 'actionType',
  referenceId: 'referenceId',
  userId: 'userId',
  amountMinor: 'amountMinor',
  currency: 'currency',
  metadata: 'metadata',
  createdAt: 'createdAt'
};

exports.Prisma.OrganizationScalarFieldEnum = {
  id: 'id',
  name: 'name',
  logo: 'logo',
  country: 'country',
  currency: 'currency',
  subscriptionPlan: 'subscriptionPlan',
  subscriptionState: 'subscriptionState',
  stripeCustomerId: 'stripeCustomerId',
  stripeSubscriptionId: 'stripeSubscriptionId',
  fawryReferenceId: 'fawryReferenceId',
  maxOrders: 'maxOrders',
  maxDrivers: 'maxDrivers',
  maxBranches: 'maxBranches',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.BillingPaymentScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  provider: 'provider',
  plan: 'plan',
  status: 'status',
  amountCents: 'amountCents',
  currency: 'currency',
  paymentId: 'paymentId',
  paymobOrderId: 'paymobOrderId',
  checkoutUrl: 'checkoutUrl',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  email: 'email',
  password: 'password',
  name: 'name',
  role: 'role',
  tenantId: 'tenantId',
  organizationId: 'organizationId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.TenantScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  companyName: 'companyName',
  brandColor: 'brandColor',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.NotificationScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  type: 'type',
  message: 'message',
  isRead: 'isRead',
  createdAt: 'createdAt'
};

exports.Prisma.MerchantScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  companyName: 'companyName',
  name: 'name',
  contactName: 'contactName',
  phone: 'phone',
  email: 'email',
  address: 'address',
  country: 'country',
  balance: 'balance',
  shippingStatus: 'shippingStatus',
  shippingApiKey: 'shippingApiKey',
  shippingApiKeyEnabled: 'shippingApiKeyEnabled',
  shippingActivatedAt: 'shippingActivatedAt',
  isShippingMerchant: 'isShippingMerchant',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ShipmentLogScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  status: 'status',
  fromStatus: 'fromStatus',
  updatedBy: 'updatedBy',
  actorId: 'actorId',
  actorType: 'actorType',
  note: 'note',
  metadata: 'metadata',
  organizationId: 'organizationId',
  tenantId: 'tenantId',
  timestamp: 'timestamp'
};

exports.Prisma.SettlementScalarFieldEnum = {
  id: 'id',
  merchantId: 'merchantId',
  totalCOD: 'totalCOD',
  companyRevenue: 'companyRevenue',
  paidToMerchant: 'paidToMerchant',
  remainingBalance: 'remainingBalance',
  createdAt: 'createdAt'
};

exports.Prisma.CountryScalarFieldEnum = {
  id: 'id',
  name: 'name',
  code: 'code',
  currencyCode: 'currencyCode',
  createdAt: 'createdAt'
};

exports.Prisma.CurrencyScalarFieldEnum = {
  code: 'code',
  name: 'name',
  symbol: 'symbol',
  createdAt: 'createdAt'
};

exports.Prisma.SystemLogScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  action: 'action',
  status: 'status',
  details: 'details',
  timestamp: 'timestamp'
};

exports.Prisma.IntegrationEventScalarFieldEnum = {
  id: 'id',
  eventType: 'eventType',
  payload: 'payload',
  status: 'status',
  retryCount: 'retryCount',
  nextRetryAt: 'nextRetryAt',
  errorMessage: 'errorMessage',
  idempotencyKey: 'idempotencyKey',
  lockedBy: 'lockedBy',
  lockedAt: 'lockedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EventExecutionLogScalarFieldEnum = {
  id: 'id',
  eventId: 'eventId',
  attemptNumber: 'attemptNumber',
  payloadSnapshot: 'payloadSnapshot',
  errorMessage: 'errorMessage',
  status: 'status',
  createdAt: 'createdAt'
};

exports.Prisma.AdminAuditLogScalarFieldEnum = {
  id: 'id',
  adminId: 'adminId',
  action: 'action',
  entityType: 'entityType',
  entityId: 'entityId',
  reason: 'reason',
  metadata: 'metadata',
  createdAt: 'createdAt'
};

exports.Prisma.SystemAlertScalarFieldEnum = {
  id: 'id',
  incidentId: 'incidentId',
  type: 'type',
  severity: 'severity',
  status: 'status',
  value: 'value',
  metadata: 'metadata',
  createdAt: 'createdAt',
  resolvedAt: 'resolvedAt'
};

exports.Prisma.IncidentScalarFieldEnum = {
  id: 'id',
  type: 'type',
  severity: 'severity',
  status: 'status',
  impact: 'impact',
  startedAt: 'startedAt',
  resolvedAt: 'resolvedAt'
};

exports.Prisma.EngineeringTaskScalarFieldEnum = {
  id: 'id',
  incidentId: 'incidentId',
  title: 'title',
  description: 'description',
  status: 'status',
  priority: 'priority',
  assigneeId: 'assigneeId',
  dueDate: 'dueDate',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.IncidentPostMortemScalarFieldEnum = {
  id: 'id',
  incidentId: 'incidentId',
  summary: 'summary',
  rootCause: 'rootCause',
  impact: 'impact',
  resolution: 'resolution',
  actionItems: 'actionItems',
  createdBy: 'createdBy',
  createdAt: 'createdAt'
};

exports.Prisma.RouteScalarFieldEnum = {
  id: 'id',
  organizationId: 'organizationId',
  driverId: 'driverId',
  status: 'status',
  totalOrders: 'totalOrders',
  zone: 'zone',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RouteStopScalarFieldEnum = {
  id: 'id',
  routeId: 'routeId',
  orderId: 'orderId',
  sequence: 'sequence',
  status: 'status',
  estimatedArrival: 'estimatedArrival',
  originalEstimatedArrival: 'originalEstimatedArrival',
  createdAt: 'createdAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};


exports.Prisma.ModelName = {
  Order: 'Order',
  OrderStatusHistory: 'OrderStatusHistory',
  OrderTimeline: 'OrderTimeline',
  OrderEvent: 'OrderEvent',
  Driver: 'Driver',
  Customer: 'Customer',
  DriverSettlement: 'DriverSettlement',
  DriverLocation: 'DriverLocation',
  WarehouseInventory: 'WarehouseInventory',
  Branch: 'Branch',
  Warehouse: 'Warehouse',
  Wallet: 'Wallet',
  Transaction: 'Transaction',
  FinanceExecutionLock: 'FinanceExecutionLock',
  FinanceAuditLog: 'FinanceAuditLog',
  Organization: 'Organization',
  BillingPayment: 'BillingPayment',
  User: 'User',
  Tenant: 'Tenant',
  Notification: 'Notification',
  Merchant: 'Merchant',
  ShipmentLog: 'ShipmentLog',
  Settlement: 'Settlement',
  Country: 'Country',
  Currency: 'Currency',
  SystemLog: 'SystemLog',
  IntegrationEvent: 'IntegrationEvent',
  EventExecutionLog: 'EventExecutionLog',
  AdminAuditLog: 'AdminAuditLog',
  SystemAlert: 'SystemAlert',
  Incident: 'Incident',
  EngineeringTask: 'EngineeringTask',
  IncidentPostMortem: 'IncidentPostMortem',
  Route: 'Route',
  RouteStop: 'RouteStop'
};
/**
 * Create the Client
 */
const config = {
  "generator": {
    "name": "client",
    "provider": {
      "fromEnvVar": null,
      "value": "prisma-client-js"
    },
    "output": {
      "value": "E:\\logistics-platform\\prisma\\generated\\client",
      "fromEnvVar": null
    },
    "config": {
      "engineType": "library"
    },
    "binaryTargets": [
      {
        "fromEnvVar": null,
        "value": "windows",
        "native": true
      }
    ],
    "previewFeatures": [
      "driverAdapters"
    ],
    "sourceFilePath": "E:\\logistics-platform\\prisma\\schema.prisma",
    "isCustomOutput": true
  },
  "relativeEnvPaths": {
    "rootEnvPath": null,
    "schemaEnvPath": "../../../.env"
  },
  "relativePath": "../..",
  "clientVersion": "5.22.0",
  "engineVersion": "605197351a3c8bdd595af2d2a9bc3025bca48ea2",
  "datasourceNames": [
    "db"
  ],
  "activeProvider": "sqlite",
  "postinstall": false,
  "inlineDatasources": {
    "db": {
      "url": {
        "fromEnvVar": "DATABASE_URL",
        "value": null
      }
    }
  },
  "inlineSchema": "// This is your Prisma schema file,\n// learn more about it in the docs: https://pris.ly/d/prisma-schema\n\ngenerator client {\n  provider        = \"prisma-client-js\"\n  output          = \"./generated/client\"\n  previewFeatures = [\"driverAdapters\"]\n}\n\ndatasource db {\n  provider = \"sqlite\"\n  url      = env(\"DATABASE_URL\")\n}\n\nmodel Order {\n  id                      String            @id @default(uuid())\n  tenantId                String?\n  tenant                  Tenant?           @relation(fields: [tenantId], references: [id])\n  organizationId          String?\n  organization            Organization?     @relation(fields: [organizationId], references: [id])\n  trackingId              String            @unique\n  orderCode               String?           @unique\n  merchantId              String?\n  merchant                Merchant?         @relation(fields: [merchantId], references: [id])\n  settlementId            String?\n  settlement              Settlement?       @relation(fields: [settlementId], references: [id])\n  driverSettlementId      String?\n  driverSettlement        DriverSettlement? @relation(fields: [driverSettlementId], references: [id])\n  customerId              String?\n  customer                Customer?         @relation(fields: [customerId], references: [id])\n  customerName            String\n  customerPhone           String\n  governorate             String? // Cairo, Giza, Alexandria, etc\n  deliveryAddress         String\n  pickupAddress           String?\n  codAmount               Float             @default(0.0)\n  currency                String            @default(\"EGP\") // EGP, USD, EUR, SAR, AED, GBP\n  status                  String            @default(\"CREATED\")\n  shippingWorkflowEnabled Boolean           @default(true)\n  notes                   String?\n\n  // New Bulk Upload Fields\n  phone2       String?\n  area         String?\n  landmark     String?\n  productName  String  @default(\"Delivery Item\")\n  quantity     Int     @default(1)\n  pickupBranch String?\n  deliveryType String?\n\n  driverLat Float?\n  driverLng Float?\n  lat       Float?\n  lng       Float?\n\n  driverId String?\n  driver   Driver? @relation(fields: [driverId], references: [id])\n\n  branchId String?\n  branch   Branch? @relation(fields: [branchId], references: [id])\n\n  warehouseId     String?\n  warehouse       Warehouse? @relation(fields: [warehouseId], references: [id])\n  warehouseStatus String     @default(\"PENDING_RECEIPT\") // PENDING_RECEIPT, RECEIVED_AT_WAREHOUSE, SORTING, READY_FOR_DISPATCH, RETURNED_TO_WAREHOUSE, IN_WAREHOUSE, DISPATCHED\n\n  timeline      OrderTimeline[]\n  events        OrderEvent[]\n  statusHistory OrderStatusHistory[]\n  shipmentLogs  ShipmentLog[]\n  routeStop     RouteStop?\n\n  paymentMethod String    @default(\"CASH\")\n  collectedAt   DateTime?\n\n  createdAt DateTime @default(now())\n  updatedAt DateTime @updatedAt\n\n  @@index([organizationId, branchId])\n  @@index([organizationId, warehouseId, warehouseStatus])\n  @@index([tenantId])\n  @@index([status])\n  @@index([trackingId])\n  @@index([createdAt])\n  @@index([status, createdAt])\n}\n\nmodel OrderStatusHistory {\n  id        String   @id @default(cuid())\n  orderId   String\n  status    String\n  createdAt DateTime @default(now())\n\n  order Order @relation(fields: [orderId], references: [id])\n}\n\nmodel OrderTimeline {\n  id      String @id @default(uuid())\n  orderId String\n  order   Order  @relation(fields: [orderId], references: [id], onDelete: Cascade)\n\n  status     String // \"to\" status (normalized ShipmentStatus)\n  fromStatus String? // \"from\" status — null only on order creation entry\n\n  note String?\n\n  actorId   String? // userId | driverId | \"SYSTEM\" — nullable for legacy rows\n  actorType String? // TimelineActorType: SYSTEM | DRIVER | DISPATCHER | ADMIN | MERCHANT | WEBHOOK\n\n  source String? // TimelineSource: MANUAL | AUTO_DISPATCH | BULK_IMPORT | API | DRIVER_APP | SYSTEM | WEBHOOK\n\n  // JSON as String (SQLite compatibility). Parsed/serialized via validation.ts only.\n  // On PostgreSQL migration: change to `Json?` (Prisma will auto-serialize).\n  // All code uses serializeTimelineMetadata/deserializeTimelineMetadata utilities.\n  metadata String?\n\n  // Denormalized for scoped queries without joining Order\n  organizationId String?\n  tenantId       String?\n\n  createdAt DateTime @default(now())\n\n  // Backward-compatible columns — existing tracking UI reads these — DO NOT REMOVE\n  description String\n  timestamp   DateTime @default(now())\n\n  @@index([orderId, createdAt])\n  @@index([orderId, status])\n  @@index([fromStatus])\n  @@index([organizationId, createdAt])\n  @@index([tenantId, createdAt])\n  @@index([actorId])\n  @@index([source])\n}\n\nmodel OrderEvent {\n  id        String   @id @default(uuid())\n  orderId   String\n  status    String\n  note      String?\n  createdAt DateTime @default(now())\n\n  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)\n\n  @@index([orderId, createdAt])\n}\n\nmodel Driver {\n  id             String             @id @default(uuid())\n  tenantId       String?\n  tenant         Tenant?            @relation(fields: [tenantId], references: [id])\n  organizationId String?\n  organization   Organization?      @relation(fields: [organizationId], references: [id])\n  name           String\n  phone          String\n  vehicleType    String\n  latitude       Float?\n  longitude      Float?\n  status         String             @default(\"AVAILABLE\") // AVAILABLE, ON_DELIVERY, OFFLINE\n  driverType     String             @default(\"BOTH\") // SHIPPING, LOGISTICS, BOTH\n  branchId       String?\n  branch         Branch?            @relation(fields: [branchId], references: [id])\n  orders         Order[]\n  settlements    DriverSettlement[]\n  routes         Route[]\n  locations      DriverLocation[]\n\n  deliveryFeePerOrder Float @default(45)\n  bonusPercentage     Float @default(0)\n  baseSalary          Float @default(0)\n\n  createdAt          DateTime  @default(now())\n  updatedAt          DateTime  @updatedAt\n  lastLocationUpdate DateTime?\n\n  pricePerOrder Float   @default(25.0)\n  bonusRate     Float   @default(0.0)\n  bonusTarget   Int     @default(0)\n  notes         String?\n  isActive      Boolean @default(true)\n\n  @@index([tenantId])\n}\n\nmodel Customer {\n  id             String        @id @default(uuid())\n  organizationId String?\n  organization   Organization? @relation(fields: [organizationId], references: [id])\n  name           String\n  phone          String\n  address        String?\n  notes          String?\n  orders         Order[]\n  createdAt      DateTime      @default(now())\n  updatedAt      DateTime      @updatedAt\n\n  @@unique([phone, name], name: \"phone_name_unique\")\n  @@index([organizationId])\n}\n\nmodel DriverSettlement {\n  id             String   @id @default(uuid())\n  driverId       String\n  driver         Driver   @relation(fields: [driverId], references: [id])\n  totalCOD       Float\n  driverEarnings Float\n  companyShare   Float\n  settledAmount  Float\n  orders         Order[]\n  createdAt      DateTime @default(now())\n}\n\nmodel DriverLocation {\n  id        String   @id @default(uuid())\n  driverId  String\n  driver    Driver   @relation(fields: [driverId], references: [id], onDelete: Cascade)\n  lat       Float\n  lng       Float\n  createdAt DateTime @default(now())\n\n  @@index([driverId, createdAt])\n}\n\nmodel WarehouseInventory {\n  id             String        @id @default(uuid())\n  organizationId String?\n  organization   Organization? @relation(fields: [organizationId], references: [id])\n  merchantId     String\n  branchId       String?\n  branch         Branch?       @relation(fields: [branchId], references: [id])\n  warehouseId    String?\n  warehouse      Warehouse?    @relation(fields: [warehouseId], references: [id])\n\n  sku       String\n  name      String\n  quantity  Int      @default(0)\n  createdAt DateTime @default(now())\n  updatedAt DateTime @updatedAt\n}\n\nmodel Branch {\n  id             String               @id @default(uuid())\n  organizationId String?\n  organization   Organization?        @relation(fields: [organizationId], references: [id])\n  name           String               @unique\n  location       String?\n  manager        String?\n  orders         Order[]\n  drivers        Driver[]\n  inventory      WarehouseInventory[]\n  warehouses     Warehouse[]\n  createdAt      DateTime             @default(now())\n  updatedAt      DateTime             @updatedAt\n}\n\nmodel Warehouse {\n  id             String               @id @default(uuid())\n  organizationId String?\n  organization   Organization?        @relation(fields: [organizationId], references: [id])\n  branchId       String?\n  branch         Branch?              @relation(fields: [branchId], references: [id])\n  name           String\n  location       String?\n  inventory      WarehouseInventory[]\n  orders         Order[]\n  createdAt      DateTime             @default(now())\n  updatedAt      DateTime             @updatedAt\n}\n\nmodel Wallet {\n  id             String        @id @default(uuid())\n  organizationId String?\n  organization   Organization? @relation(fields: [organizationId], references: [id])\n  ownerId        String        @unique // driverId or merchantId\n  ownerType      String // 'DRIVER' or 'MERCHANT'\n  currency       String        @default(\"EGP\")\n  balance        Float         @default(0.0)\n  pendingBalance Float         @default(0.0)\n  availableMinor BigInt        @default(0)\n  pendingMinor   BigInt        @default(0)\n  transactions   Transaction[]\n  createdAt      DateTime      @default(now())\n  updatedAt      DateTime      @updatedAt\n}\n\nmodel Transaction {\n  id            String   @id @default(uuid())\n  walletId      String\n  wallet        Wallet   @relation(fields: [walletId], references: [id])\n  userId        String?\n  orderId       String? // Linked to specific delivery\n  amount        Float\n  amountMinor   BigInt\n  currency      String   @default(\"EGP\")\n  type          String // CREDIT or DEBIT\n  phase         String   @default(\"PENDING\")\n  status        String   @default(\"COMPLETED\") // PENDING, COMPLETED, FAILED\n  referenceType String?\n  referenceId   String?\n  description   String?\n  createdAt     DateTime @default(now())\n\n  @@index([userId])\n  @@index([orderId])\n  @@index([phase])\n}\n\nmodel FinanceExecutionLock {\n  id        String   @id @default(uuid())\n  orderId   String\n  flowType  String\n  createdAt DateTime @default(now())\n\n  @@unique([orderId, flowType])\n}\n\nmodel FinanceAuditLog {\n  id          String   @id @default(uuid())\n  actionType  String // DELIVERY_FINANCE, SETTLEMENT\n  referenceId String\n  userId      String?\n  amountMinor BigInt\n  currency    String\n  metadata    String // JSON-serialized metadata payload\n  createdAt   DateTime @default(now())\n\n  @@index([actionType])\n  @@index([referenceId])\n  @@index([createdAt])\n}\n\nmodel Organization {\n  id                String  @id @default(uuid())\n  name              String\n  logo              String?\n  country           String  @default(\"Egypt\") // Egypt, Saudi Arabia, UAE, Jordan, Iraq, Kuwait\n  currency          String  @default(\"EGP\") // EGP, USD, EUR, SAR, AED, GBP, JOD, KWD\n  subscriptionPlan  String  @default(\"FREE\") // FREE, BASIC, PRO, ENTERPRISE\n  subscriptionState String  @default(\"TRIAL\") // TRIAL, ACTIVE, EXPIRED\n\n  stripeCustomerId     String?\n  stripeSubscriptionId String?\n  fawryReferenceId     String?\n\n  maxOrders   Int @default(500)\n  maxDrivers  Int @default(5)\n  maxBranches Int @default(1)\n\n  status          String               @default(\"ACTIVE\") // ACTIVE, SUSPENDED\n  users           User[]\n  orders          Order[]\n  drivers         Driver[]\n  branches        Branch[]\n  warehouses      Warehouse[]\n  inventory       WarehouseInventory[]\n  customers       Customer[]\n  wallets         Wallet[]\n  merchants       Merchant[]\n  routes          Route[]\n  billingPayments BillingPayment[]\n  systemLogs      SystemLog[]\n  tenant          Tenant?\n  createdAt       DateTime             @default(now())\n  updatedAt       DateTime             @updatedAt\n}\n\nmodel BillingPayment {\n  id             String       @id @default(cuid())\n  organizationId String\n  organization   Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)\n  provider       String       @default(\"PAYMOB\")\n  plan           String\n  status         String       @default(\"PENDING\")\n  amountCents    Int\n  currency       String\n  paymentId      String?      @unique\n  paymobOrderId  String?      @unique\n  checkoutUrl    String?\n  createdAt      DateTime     @default(now())\n  updatedAt      DateTime     @updatedAt\n\n  @@index([organizationId, status])\n  @@index([createdAt])\n}\n\nmodel User {\n  id             String         @id @default(uuid())\n  email          String         @unique\n  password       String\n  name           String\n  role           String         @default(\"MERCHANT_ADMIN\") // SUPER_ADMIN, MERCHANT_ADMIN, DRIVER\n  tenantId       String?\n  tenant         Tenant?        @relation(fields: [tenantId], references: [id])\n  organizationId String?\n  organization   Organization?  @relation(fields: [organizationId], references: [id])\n  notifications  Notification[]\n  createdAt      DateTime       @default(now())\n  updatedAt      DateTime       @updatedAt\n\n  @@index([tenantId])\n}\n\nmodel Tenant {\n  id             String        @id @default(uuid())\n  organizationId String?       @unique\n  organization   Organization? @relation(fields: [organizationId], references: [id])\n  companyName    String\n  brandColor     String        @default(\"#EFFF3A\")\n  users          User[]\n  orders         Order[]\n  drivers        Driver[]\n  createdAt      DateTime      @default(now())\n  updatedAt      DateTime      @updatedAt\n}\n\nmodel Notification {\n  id        String   @id @default(uuid())\n  userId    String\n  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)\n  type      String // ORDER_UPDATE, DRIVER_NEAR, DELIVERED\n  message   String\n  isRead    Boolean  @default(false)\n  createdAt DateTime @default(now())\n\n  @@index([userId, createdAt])\n  @@index([type])\n}\n\nmodel Merchant {\n  id                    String        @id @default(uuid())\n  organizationId        String?\n  organization          Organization? @relation(fields: [organizationId], references: [id])\n  companyName           String\n  name                  String        @unique @default(\"Default\")\n  contactName           String\n  phone                 String\n  email                 String?\n  address               String?\n  country               String?\n  balance               Float         @default(0.0)\n  shippingStatus        String        @default(\"ACTIVE\") // PENDING, UNDER_REVIEW, ACTIVE, REJECTED\n  shippingApiKey        String?       @unique\n  shippingApiKeyEnabled Boolean       @default(false)\n  shippingActivatedAt   DateTime?\n  isShippingMerchant    Boolean       @default(true)\n  createdAt             DateTime      @default(now())\n  updatedAt             DateTime      @updatedAt\n  orders                Order[]\n  settlements           Settlement[]\n}\n\nmodel ShipmentLog {\n  id      String @id @default(uuid())\n  orderId String\n  order   Order  @relation(fields: [orderId], references: [id], onDelete: Cascade)\n\n  status     String // \"to\" status after override\n  fromStatus String? // \"from\" status before override\n\n  updatedBy String // legacy free-text label — kept for backward compat\n  actorId   String? // structured: userId of the dispatcher/admin\n  actorType String? // TimelineActorType: DISPATCHER | ADMIN expected here\n\n  note String? // override reason (enforced in application layer)\n\n  // JSON as String (SQLite compatibility). Parsed/serialized via validation.ts only.\n  // On PostgreSQL migration: change to `Json?` (Prisma will auto-serialize).\n  metadata String?\n\n  // Denormalized for scoped queries\n  organizationId String?\n  tenantId       String?\n\n  timestamp DateTime @default(now())\n\n  @@index([orderId, timestamp])\n  @@index([status])\n  @@index([fromStatus])\n  @@index([organizationId, timestamp])\n  @@index([updatedBy])\n  @@index([actorId])\n}\n\nmodel Settlement {\n  id               String   @id @default(uuid())\n  merchantId       String\n  merchant         Merchant @relation(fields: [merchantId], references: [id])\n  totalCOD         Float\n  companyRevenue   Float\n  paidToMerchant   Float\n  remainingBalance Float\n  orders           Order[]\n  createdAt        DateTime @default(now())\n}\n\nmodel Country {\n  id           String   @id @default(uuid())\n  name         String\n  code         String   @unique\n  currencyCode String\n  createdAt    DateTime @default(now())\n}\n\nmodel Currency {\n  code      String   @id\n  name      String\n  symbol    String\n  createdAt DateTime @default(now())\n}\n\nmodel SystemLog {\n  id             String        @id @default(uuid())\n  organizationId String?\n  organization   Organization? @relation(fields: [organizationId], references: [id])\n  action         String\n  status         String\n  details        String?\n  timestamp      DateTime      @default(now())\n}\n\nmodel IntegrationEvent {\n  id             String              @id @default(cuid())\n  eventType      String\n  payload        String\n  status         String              @default(\"PENDING\")\n  retryCount     Int                 @default(0)\n  nextRetryAt    DateTime?           @default(now())\n  errorMessage   String?\n  idempotencyKey String?             @unique\n  lockedBy       String?\n  lockedAt       DateTime?\n  createdAt      DateTime            @default(now())\n  updatedAt      DateTime            @updatedAt\n  logs           EventExecutionLog[]\n\n  @@index([status, nextRetryAt, lockedAt])\n  @@index([idempotencyKey])\n}\n\nmodel EventExecutionLog {\n  id              String           @id @default(cuid())\n  eventId         String\n  event           IntegrationEvent @relation(fields: [eventId], references: [id], onDelete: Cascade)\n  attemptNumber   Int\n  payloadSnapshot String\n  errorMessage    String?\n  status          String\n  createdAt       DateTime         @default(now())\n\n  @@index([eventId])\n}\n\nmodel AdminAuditLog {\n  id         String   @id @default(cuid())\n  adminId    String\n  action     String // RETRY_EVENT, RESOLVE_EVENT\n  entityType String // IntegrationEvent\n  entityId   String\n  reason     String?\n  metadata   String?\n  createdAt  DateTime @default(now())\n\n  @@index([adminId])\n  @@index([entityId])\n  @@index([action])\n}\n\nmodel SystemAlert {\n  id         String    @id @default(cuid())\n  incidentId String?\n  incident   Incident? @relation(fields: [incidentId], references: [id])\n  type       String // RELIABILITY, QUEUE_LAG, SLA_SPIKE\n  severity   String // WARNING, CRITICAL\n  status     String    @default(\"ACTIVE\") // ACTIVE, RESOLVED\n  value      String\n  metadata   String?\n  createdAt  DateTime  @default(now())\n  resolvedAt DateTime?\n\n  @@index([status])\n  @@index([type])\n}\n\nmodel Incident {\n  id         String              @id @default(cuid())\n  type       String // RELIABILITY, QUEUE_LAG\n  severity   String\n  status     String              @default(\"INVESTIGATING\") // INVESTIGATING, RESOLVED\n  alerts     SystemAlert[]\n  impact     String?\n  startedAt  DateTime            @default(now())\n  resolvedAt DateTime?\n  postMortem IncidentPostMortem?\n  tasks      EngineeringTask[]\n\n  @@index([status])\n  @@index([type])\n}\n\nmodel EngineeringTask {\n  id          String    @id @default(cuid())\n  incidentId  String?\n  incident    Incident? @relation(fields: [incidentId], references: [id])\n  title       String\n  description String\n  status      String    @default(\"TODO\") // TODO, IN_PROGRESS, DONE\n  priority    String    @default(\"MEDIUM\") // LOW, MEDIUM, HIGH, CRITICAL\n  assigneeId  String?\n  dueDate     DateTime?\n  createdAt   DateTime  @default(now())\n  updatedAt   DateTime  @updatedAt\n\n  @@index([status])\n  @@index([priority])\n}\n\nmodel IncidentPostMortem {\n  id          String   @id @default(cuid())\n  incidentId  String   @unique\n  incident    Incident @relation(fields: [incidentId], references: [id])\n  summary     String\n  rootCause   String\n  impact      String\n  resolution  String\n  actionItems String\n  createdBy   String\n  createdAt   DateTime @default(now())\n}\n\nmodel Route {\n  id             String        @id @default(cuid())\n  organizationId String?\n  organization   Organization? @relation(fields: [organizationId], references: [id])\n  driverId       String?\n  driver         Driver?       @relation(fields: [driverId], references: [id])\n  status         String        @default(\"PENDING\") // PENDING, ASSIGNED, IN_PROGRESS, COMPLETED\n  totalOrders    Int           @default(0)\n  zone           String?\n  stops          RouteStop[]\n  createdAt      DateTime      @default(now())\n  updatedAt      DateTime      @updatedAt\n\n  @@index([driverId])\n  @@index([status])\n}\n\nmodel RouteStop {\n  id                       String    @id @default(cuid())\n  routeId                  String\n  route                    Route     @relation(fields: [routeId], references: [id], onDelete: Cascade)\n  orderId                  String    @unique\n  order                    Order     @relation(fields: [orderId], references: [id])\n  sequence                 Int\n  status                   String    @default(\"PENDING\")\n  estimatedArrival         DateTime?\n  originalEstimatedArrival DateTime?\n  createdAt                DateTime  @default(now())\n\n  @@index([routeId])\n}\n",
  "inlineSchemaHash": "7359cde6e4ba6b6a808ebd49ecc26a468e1e3e3f18483814e9c795cf937cf9ad",
  "copyEngine": true
}
config.dirname = '/'

config.runtimeDataModel = JSON.parse("{\"models\":{\"Order\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenant\",\"kind\":\"object\",\"type\":\"Tenant\",\"relationName\":\"OrderToTenant\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrderToOrganization\"},{\"name\":\"trackingId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orderCode\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"merchantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"merchant\",\"kind\":\"object\",\"type\":\"Merchant\",\"relationName\":\"MerchantToOrder\"},{\"name\":\"settlementId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"settlement\",\"kind\":\"object\",\"type\":\"Settlement\",\"relationName\":\"OrderToSettlement\"},{\"name\":\"driverSettlementId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driverSettlement\",\"kind\":\"object\",\"type\":\"DriverSettlement\",\"relationName\":\"DriverSettlementToOrder\"},{\"name\":\"customerId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"customer\",\"kind\":\"object\",\"type\":\"Customer\",\"relationName\":\"CustomerToOrder\"},{\"name\":\"customerName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"customerPhone\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"governorate\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"deliveryAddress\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"pickupAddress\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"codAmount\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"currency\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"shippingWorkflowEnabled\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"notes\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"phone2\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"area\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"landmark\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"productName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"quantity\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"pickupBranch\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"deliveryType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driverLat\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"driverLng\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"lat\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"lng\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"driverId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driver\",\"kind\":\"object\",\"type\":\"Driver\",\"relationName\":\"DriverToOrder\"},{\"name\":\"branchId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"branch\",\"kind\":\"object\",\"type\":\"Branch\",\"relationName\":\"BranchToOrder\"},{\"name\":\"warehouseId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"warehouse\",\"kind\":\"object\",\"type\":\"Warehouse\",\"relationName\":\"OrderToWarehouse\"},{\"name\":\"warehouseStatus\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"timeline\",\"kind\":\"object\",\"type\":\"OrderTimeline\",\"relationName\":\"OrderToOrderTimeline\"},{\"name\":\"events\",\"kind\":\"object\",\"type\":\"OrderEvent\",\"relationName\":\"OrderToOrderEvent\"},{\"name\":\"statusHistory\",\"kind\":\"object\",\"type\":\"OrderStatusHistory\",\"relationName\":\"OrderToOrderStatusHistory\"},{\"name\":\"shipmentLogs\",\"kind\":\"object\",\"type\":\"ShipmentLog\",\"relationName\":\"OrderToShipmentLog\"},{\"name\":\"routeStop\",\"kind\":\"object\",\"type\":\"RouteStop\",\"relationName\":\"OrderToRouteStop\"},{\"name\":\"paymentMethod\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"collectedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"OrderStatusHistory\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"order\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToOrderStatusHistory\"}],\"dbName\":null},\"OrderTimeline\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"order\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToOrderTimeline\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"fromStatus\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"note\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"actorId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"actorType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"source\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"metadata\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"description\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"timestamp\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"OrderEvent\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"note\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"order\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToOrderEvent\"}],\"dbName\":null},\"Driver\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenant\",\"kind\":\"object\",\"type\":\"Tenant\",\"relationName\":\"DriverToTenant\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"DriverToOrganization\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"phone\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"vehicleType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"latitude\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"longitude\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driverType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"branchId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"branch\",\"kind\":\"object\",\"type\":\"Branch\",\"relationName\":\"BranchToDriver\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"DriverToOrder\"},{\"name\":\"settlements\",\"kind\":\"object\",\"type\":\"DriverSettlement\",\"relationName\":\"DriverToDriverSettlement\"},{\"name\":\"routes\",\"kind\":\"object\",\"type\":\"Route\",\"relationName\":\"DriverToRoute\"},{\"name\":\"locations\",\"kind\":\"object\",\"type\":\"DriverLocation\",\"relationName\":\"DriverToDriverLocation\"},{\"name\":\"deliveryFeePerOrder\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"bonusPercentage\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"baseSalary\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"lastLocationUpdate\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"pricePerOrder\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"bonusRate\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"bonusTarget\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"notes\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"isActive\",\"kind\":\"scalar\",\"type\":\"Boolean\"}],\"dbName\":null},\"Customer\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"CustomerToOrganization\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"phone\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"address\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"notes\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"CustomerToOrder\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"DriverSettlement\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driverId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driver\",\"kind\":\"object\",\"type\":\"Driver\",\"relationName\":\"DriverToDriverSettlement\"},{\"name\":\"totalCOD\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"driverEarnings\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"companyShare\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"settledAmount\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"DriverSettlementToOrder\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"DriverLocation\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driverId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driver\",\"kind\":\"object\",\"type\":\"Driver\",\"relationName\":\"DriverToDriverLocation\"},{\"name\":\"lat\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"lng\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"WarehouseInventory\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrganizationToWarehouseInventory\"},{\"name\":\"merchantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"branchId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"branch\",\"kind\":\"object\",\"type\":\"Branch\",\"relationName\":\"BranchToWarehouseInventory\"},{\"name\":\"warehouseId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"warehouse\",\"kind\":\"object\",\"type\":\"Warehouse\",\"relationName\":\"WarehouseToWarehouseInventory\"},{\"name\":\"sku\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"quantity\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Branch\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"BranchToOrganization\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"location\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"manager\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"BranchToOrder\"},{\"name\":\"drivers\",\"kind\":\"object\",\"type\":\"Driver\",\"relationName\":\"BranchToDriver\"},{\"name\":\"inventory\",\"kind\":\"object\",\"type\":\"WarehouseInventory\",\"relationName\":\"BranchToWarehouseInventory\"},{\"name\":\"warehouses\",\"kind\":\"object\",\"type\":\"Warehouse\",\"relationName\":\"BranchToWarehouse\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Warehouse\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrganizationToWarehouse\"},{\"name\":\"branchId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"branch\",\"kind\":\"object\",\"type\":\"Branch\",\"relationName\":\"BranchToWarehouse\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"location\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"inventory\",\"kind\":\"object\",\"type\":\"WarehouseInventory\",\"relationName\":\"WarehouseToWarehouseInventory\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToWarehouse\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Wallet\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrganizationToWallet\"},{\"name\":\"ownerId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"ownerType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"currency\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"balance\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"pendingBalance\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"availableMinor\",\"kind\":\"scalar\",\"type\":\"BigInt\"},{\"name\":\"pendingMinor\",\"kind\":\"scalar\",\"type\":\"BigInt\"},{\"name\":\"transactions\",\"kind\":\"object\",\"type\":\"Transaction\",\"relationName\":\"TransactionToWallet\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Transaction\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"walletId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"wallet\",\"kind\":\"object\",\"type\":\"Wallet\",\"relationName\":\"TransactionToWallet\"},{\"name\":\"userId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"amount\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"amountMinor\",\"kind\":\"scalar\",\"type\":\"BigInt\"},{\"name\":\"currency\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"type\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"phase\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"referenceType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"referenceId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"description\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"FinanceExecutionLock\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"flowType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"FinanceAuditLog\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"actionType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"referenceId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"userId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"amountMinor\",\"kind\":\"scalar\",\"type\":\"BigInt\"},{\"name\":\"currency\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"metadata\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Organization\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"logo\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"country\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"currency\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"subscriptionPlan\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"subscriptionState\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"stripeCustomerId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"stripeSubscriptionId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"fawryReferenceId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"maxOrders\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"maxDrivers\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"maxBranches\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"users\",\"kind\":\"object\",\"type\":\"User\",\"relationName\":\"OrganizationToUser\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToOrganization\"},{\"name\":\"drivers\",\"kind\":\"object\",\"type\":\"Driver\",\"relationName\":\"DriverToOrganization\"},{\"name\":\"branches\",\"kind\":\"object\",\"type\":\"Branch\",\"relationName\":\"BranchToOrganization\"},{\"name\":\"warehouses\",\"kind\":\"object\",\"type\":\"Warehouse\",\"relationName\":\"OrganizationToWarehouse\"},{\"name\":\"inventory\",\"kind\":\"object\",\"type\":\"WarehouseInventory\",\"relationName\":\"OrganizationToWarehouseInventory\"},{\"name\":\"customers\",\"kind\":\"object\",\"type\":\"Customer\",\"relationName\":\"CustomerToOrganization\"},{\"name\":\"wallets\",\"kind\":\"object\",\"type\":\"Wallet\",\"relationName\":\"OrganizationToWallet\"},{\"name\":\"merchants\",\"kind\":\"object\",\"type\":\"Merchant\",\"relationName\":\"MerchantToOrganization\"},{\"name\":\"routes\",\"kind\":\"object\",\"type\":\"Route\",\"relationName\":\"OrganizationToRoute\"},{\"name\":\"billingPayments\",\"kind\":\"object\",\"type\":\"BillingPayment\",\"relationName\":\"BillingPaymentToOrganization\"},{\"name\":\"systemLogs\",\"kind\":\"object\",\"type\":\"SystemLog\",\"relationName\":\"OrganizationToSystemLog\"},{\"name\":\"tenant\",\"kind\":\"object\",\"type\":\"Tenant\",\"relationName\":\"OrganizationToTenant\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"BillingPayment\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"BillingPaymentToOrganization\"},{\"name\":\"provider\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"plan\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"amountCents\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"currency\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"paymentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"paymobOrderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"checkoutUrl\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"User\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"email\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"password\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"role\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenant\",\"kind\":\"object\",\"type\":\"Tenant\",\"relationName\":\"TenantToUser\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrganizationToUser\"},{\"name\":\"notifications\",\"kind\":\"object\",\"type\":\"Notification\",\"relationName\":\"NotificationToUser\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Tenant\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrganizationToTenant\"},{\"name\":\"companyName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"brandColor\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"users\",\"kind\":\"object\",\"type\":\"User\",\"relationName\":\"TenantToUser\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToTenant\"},{\"name\":\"drivers\",\"kind\":\"object\",\"type\":\"Driver\",\"relationName\":\"DriverToTenant\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Notification\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"userId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"user\",\"kind\":\"object\",\"type\":\"User\",\"relationName\":\"NotificationToUser\"},{\"name\":\"type\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"message\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"isRead\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Merchant\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"MerchantToOrganization\"},{\"name\":\"companyName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"contactName\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"phone\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"email\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"address\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"country\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"balance\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"shippingStatus\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"shippingApiKey\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"shippingApiKeyEnabled\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"shippingActivatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"isShippingMerchant\",\"kind\":\"scalar\",\"type\":\"Boolean\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"MerchantToOrder\"},{\"name\":\"settlements\",\"kind\":\"object\",\"type\":\"Settlement\",\"relationName\":\"MerchantToSettlement\"}],\"dbName\":null},\"ShipmentLog\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"orderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"order\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToShipmentLog\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"fromStatus\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"updatedBy\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"actorId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"actorType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"note\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"metadata\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"tenantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"timestamp\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Settlement\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"merchantId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"merchant\",\"kind\":\"object\",\"type\":\"Merchant\",\"relationName\":\"MerchantToSettlement\"},{\"name\":\"totalCOD\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"companyRevenue\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"paidToMerchant\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"remainingBalance\",\"kind\":\"scalar\",\"type\":\"Float\"},{\"name\":\"orders\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToSettlement\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Country\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"code\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"currencyCode\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Currency\":{\"fields\":[{\"name\":\"code\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"name\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"symbol\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"SystemLog\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrganizationToSystemLog\"},{\"name\":\"action\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"details\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"timestamp\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"IntegrationEvent\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"eventType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"payload\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"retryCount\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"nextRetryAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"errorMessage\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"idempotencyKey\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"lockedBy\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"lockedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"logs\",\"kind\":\"object\",\"type\":\"EventExecutionLog\",\"relationName\":\"EventExecutionLogToIntegrationEvent\"}],\"dbName\":null},\"EventExecutionLog\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"eventId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"event\",\"kind\":\"object\",\"type\":\"IntegrationEvent\",\"relationName\":\"EventExecutionLogToIntegrationEvent\"},{\"name\":\"attemptNumber\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"payloadSnapshot\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"errorMessage\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"AdminAuditLog\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"adminId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"action\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"entityType\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"entityId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"reason\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"metadata\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"SystemAlert\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"incidentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"incident\",\"kind\":\"object\",\"type\":\"Incident\",\"relationName\":\"IncidentToSystemAlert\"},{\"name\":\"type\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"severity\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"value\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"metadata\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"resolvedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Incident\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"type\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"severity\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"alerts\",\"kind\":\"object\",\"type\":\"SystemAlert\",\"relationName\":\"IncidentToSystemAlert\"},{\"name\":\"impact\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"startedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"resolvedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"postMortem\",\"kind\":\"object\",\"type\":\"IncidentPostMortem\",\"relationName\":\"IncidentToIncidentPostMortem\"},{\"name\":\"tasks\",\"kind\":\"object\",\"type\":\"EngineeringTask\",\"relationName\":\"EngineeringTaskToIncident\"}],\"dbName\":null},\"EngineeringTask\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"incidentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"incident\",\"kind\":\"object\",\"type\":\"Incident\",\"relationName\":\"EngineeringTaskToIncident\"},{\"name\":\"title\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"description\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"priority\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"assigneeId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"dueDate\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"IncidentPostMortem\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"incidentId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"incident\",\"kind\":\"object\",\"type\":\"Incident\",\"relationName\":\"IncidentToIncidentPostMortem\"},{\"name\":\"summary\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"rootCause\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"impact\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"resolution\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"actionItems\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdBy\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"Route\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organizationId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"organization\",\"kind\":\"object\",\"type\":\"Organization\",\"relationName\":\"OrganizationToRoute\"},{\"name\":\"driverId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"driver\",\"kind\":\"object\",\"type\":\"Driver\",\"relationName\":\"DriverToRoute\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"totalOrders\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"zone\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"stops\",\"kind\":\"object\",\"type\":\"RouteStop\",\"relationName\":\"RouteToRouteStop\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"updatedAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null},\"RouteStop\":{\"fields\":[{\"name\":\"id\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"routeId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"route\",\"kind\":\"object\",\"type\":\"Route\",\"relationName\":\"RouteToRouteStop\"},{\"name\":\"orderId\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"order\",\"kind\":\"object\",\"type\":\"Order\",\"relationName\":\"OrderToRouteStop\"},{\"name\":\"sequence\",\"kind\":\"scalar\",\"type\":\"Int\"},{\"name\":\"status\",\"kind\":\"scalar\",\"type\":\"String\"},{\"name\":\"estimatedArrival\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"originalEstimatedArrival\",\"kind\":\"scalar\",\"type\":\"DateTime\"},{\"name\":\"createdAt\",\"kind\":\"scalar\",\"type\":\"DateTime\"}],\"dbName\":null}},\"enums\":{},\"types\":{}}")
defineDmmfProperty(exports.Prisma, config.runtimeDataModel)
config.engineWasm = {
  getRuntime: () => require('./query_engine_bg.js'),
  getQueryEngineWasmModule: async () => {
    const loader = (await import('#wasm-engine-loader')).default
    const engine = (await loader).default
    return engine 
  }
}

config.injectableEdgeEnv = () => ({
  parsed: {
    DATABASE_URL: typeof globalThis !== 'undefined' && globalThis['DATABASE_URL'] || typeof process !== 'undefined' && process.env && process.env.DATABASE_URL || undefined
  }
})

if (typeof globalThis !== 'undefined' && globalThis['DEBUG'] || typeof process !== 'undefined' && process.env && process.env.DEBUG || undefined) {
  Debug.enable(typeof globalThis !== 'undefined' && globalThis['DEBUG'] || typeof process !== 'undefined' && process.env && process.env.DEBUG || undefined)
}

const PrismaClient = getPrismaClient(config)
exports.PrismaClient = PrismaClient
Object.assign(exports, Prisma)

