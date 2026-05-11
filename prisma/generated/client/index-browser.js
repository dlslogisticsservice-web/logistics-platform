
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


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

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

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
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
