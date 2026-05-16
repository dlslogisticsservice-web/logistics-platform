# Order Form Validation Trace — Complete Analysis

**Thoroughness**: Medium | **Date**: May 12, 2026

---

## Executive Summary

The order validation system follows a **split model** where:
- **Frontend**: Basic HTML5 validation + type coercion (no Zod)
- **Backend**: More thorough validation in `OrderService.createOrder()` (post-creation)
- **Schema Definition**: Exists in `createOrderSchema` (unused in main flow)
- **No standard Zod validation** on POST /api/orders endpoint
- **Critical mismatch**: Form field names != DTO field names

---

## 1. Order Creation Flows

### 1.1 Primary Locations

| Flow | File | Route | Validation |
|------|------|-------|-----------|
| **Generic Form** | [src/components/orders/OrderForm.tsx](src/components/orders/OrderForm.tsx) | POST `/api/orders` | Basic HTML5 |
| **Merchant Portal** | [src/app/merchant/orders/new/page.tsx](src/app/merchant/orders/new/page.tsx) | POST `/api/merchant/orders` | Basic JS check |
| **Admin Manual** | [src/app/admin/create-order/page.tsx](src/app/admin/create-order/page.tsx) | POST `/api/orders` | Frontend validation |
| **Admin Quick Form** | [src/app/admin/orders/page.tsx](src/app/admin/orders/page.tsx#L1650) | POST `/api/orders` | Frontend normalization |
| **Bulk Import** | [src/app/admin/orders/page.tsx](src/app/admin/orders/page.tsx#L424) | POST `/api/orders/bulk` | CSV parsing validation |

---

## 2. Frontend Validation Rules

### 2.1 Generic OrderForm ([src/components/orders/OrderForm.tsx](src/components/orders/OrderForm.tsx))

**Validation Type**: HTML5 + Simple JS

```typescript
// No explicit validation before submit
const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
  // Only converts COD to number
  body: JSON.stringify({
    ...data,
    merchantId: selectedMerchantId,
    codAmount: Number(data.codAmount || 0)  // ← AMOUNT PARSING
  })
}
```

**Issues**:
- ❌ No phone normalization
- ❌ No address validation (form sends `deliveryAddress`, DTO expects `address`)
- ❌ No merchant ID validation (only HTML5 required)

---

### 2.2 Merchant Orders Portal ([src/app/merchant/orders/new/page.tsx](src/app/merchant/orders/new/page.tsx))

**Validation Type**: Minimal JS checks

```typescript
async function handleSubmit() {
  // Line 32: Basic required checks
  if (!form.customerName || !form.customerPhone || !form.deliveryAddress) {
    setError("الاسم والهاتف والعنوان مطلوبة");
    return;
  }
  
  // Line 39: Amount + quantity converted on submit
  body: JSON.stringify({
    merchantId,
    customerName: form.customerName,
    customerPhone: form.customerPhone,  // ← NO NORMALIZATION
    deliveryAddress: form.deliveryAddress,
    governorate: form.governorate,
    productName: form.productName || "Delivery Item",
    quantity: Number(form.quantity) || 1,
    codAmount: Number(form.codAmount) || 0,  // ← COERCION
    notes: form.notes
  })
}
```

**Issues**:
- ❌ No phone validation (accepts any non-empty string)
- ❌ No amount range checks
- ✅ Converts numbers correctly

---

### 2.3 Admin Create Order ([src/app/admin/create-order/page.tsx](src/app/admin/create-order/page.tsx#L75-L110))

**Validation Type**: Controlled form with `useMemo` validation

```typescript
const canSubmit = useMemo(() => {
  const hasValidCoordinates = (lat.trim() === '' && lng.trim() === '') ||
    (lat.trim() !== '' && lng.trim() !== '' && 
     Number.isFinite(Number(lat)) && 
     Number.isFinite(Number(lng)));

  return (
    !submitting && !loadingMerchant && !!merchantId &&
    customerName.trim().length >= 2 &&
    phone.replace(/\D/g, '').length >= 8 &&  // ← PHONE DIGIT VALIDATION
    address.trim().length >= 5 &&
    brandName.trim().length >= 2 &&
    city.trim().length >= 2 &&
    area.trim().length >= 2 &&
    shipmentType.trim().length > 0 &&
    Number.isFinite(Number(cod)) &&
    Number(cod) >= 0 &&
    hasValidCoordinates
  );
}, [...]);
```

**Validation on Submit** ([src/app/admin/create-order/page.tsx](src/app/admin/create-order/page.tsx#L175-L210)):

```typescript
const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  
  // All checks match canSubmit logic
  if (customerName.trim().length < 2) {
    setError('Customer name is required.');
    return;
  }
  if (phone.replace(/\D/g, '').length < 8) {  // ← MIN 8 DIGITS
    setError('Please enter a valid customer phone number.');
    return;
  }
  if (address.trim().length < 5) { ... }
  if (brandName.trim().length < 2) { ... }
  if (city.trim().length < 2) { ... }
  if (area.trim().length < 2) { ... }
  if (!shipmentType.trim()) { ... }
  if (!Number.isFinite(Number(cod)) || Number(cod) < 0) {
    setError('COD must be a valid non-negative number.');
    return;
  }
  
  // Sends raw COD value
  const response = await fetch('/api/orders', {
    body: JSON.stringify({
      merchantId,
      customerName: customerName.trim(),
      customerPhone: phone.trim(),  // ← NO NORMALIZATION BEFORE SEND
      address: `${address.trim()}, ${area.trim()}, ${city.trim()}`,
      lat: lat.trim() === '' ? undefined : Number(lat),
      lng: lng.trim() === '' ? undefined : Number(lng),
      COD: cod.trim() === '' ? 0 : Number(cod),  // ← NAMED 'COD' NOT 'codAmount'
      notes: buildOrderNotes(),
    }),
  });
}
```

**Issues**:
- ✅ Strongest frontend validation
- ⚠️ Phone validation checks digits only (allows +, -, spaces)
- ⚠️ Sends `COD` but backend expects `codAmount`
- ❌ No normalization before submit

---

### 2.4 Admin Orders Page - Quick Form ([src/app/admin/orders/page.tsx](src/app/admin/orders/page.tsx#L1650-L1700))

**Validation Type**: Helper functions + JS checks

```typescript
const normalizeFormPhone = (value: string): string => {
  const digitsOnly = normalizeLocalizedDigits(value).replace(/[^\d+]/g, '');
  return digitsOnly
    .replace(/^\+20/, '0')        // +20 → 0
    .replace(/^20(\d{9,10})$/, '0$1');  // 20XXXXXXXXX → 0XXXXXXXXX
}

const parseLocalizedAmount = (value: string): number => {
  const normalized = normalizeLocalizedDigits(value)
    .replace(/,/g, '')
    .trim();
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

const createOrder = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const normalizedPhone = normalizeFormPhone(form.customerPhone);
  const normalizedPhoneDigits = normalizedPhone.replace(/\D/g, '');
  const amount = parseLocalizedAmount(form.amount);
  
  if (
    !normalizedCustomer ||
    !normalizedPhoneDigits ||
    normalizedPhoneDigits.length < 8 ||
    !normalizedAddress ||
    Number.isNaN(amount) ||
    amount <= 0
  ) {
    setActionMessage("Please enter valid customer, phone, address, and amount.");
    return;
  }
  
  const response = await fetch("/api/orders", {
    body: JSON.stringify({
      customerName: form.customer.trim(),
      customerPhone: form.customerPhone.trim(),  // ← SENDS UNNORMALIZED
      deliveryAddress: form.address.trim(),
      codAmount: amount,
      status,
      merchantId: merchant?.id,
      driverId: selectedDriver?.id || undefined,
      notes: "",
      productName: "General Item",
      quantity: 1,
      deliveryType: "DELIVERY",
    }),
  });
}
```

**Issues**:
- ✅ Normalizes phone for validation only
- ⚠️ Sends unnormalized phone to API
- ✅ Handles localized amounts (Arabic digits)
- ✅ Validates min amount > 0

---

### 2.5 Bulk Import ([src/app/admin/orders/page.tsx](src/app/admin/orders/page.tsx#L424-L470))

**Validation Type**: CSV row parsing

```typescript
function parseRowsToOrders(rows: Record<string, unknown>[], merchants: Merchant[]) {
  const orders = rows.map((row, index) => {
    const orderId = pickValue(row, ["order id", "order_id", "tracking id", ...]);
    const customerName = pickValue(row, ["customer name", "customer", ...]);
    const phone = pickValue(row, ["phone", "customer phone", ...]);
    const address = pickValue(row, ["address", "delivery address", ...]);
    const amountRaw = pickValue(row, ["amount", "cod", "cod amount", ...]);
    const amount = Number(amountRaw);
    
    // VALIDATION CHECK
    if (
      !orderId ||
      !customerName ||
      !phone ||
      phone.replace(/\D/g, "").length < 8 ||  // ← MIN 8 DIGITS
      !address ||
      !merchantRaw ||
      Number.isNaN(amount) ||
      amount <= 0 ||
      !isSupportedShipmentStatus(statusRaw || "CREATED") ||
      Number.isNaN(parsedDate.getTime())
    ) {
      invalidRows += 1;
      return null;
    }
    
    return {
      id: `ord_import_${now}_${index}`,
      trackingId: orderId,
      customer: customerName,
      customerPhone: phone,  // ← STORED AS-IS
      address,
      amount,
      status: normalizeShipmentStatus(statusRaw || "CREATED"),
      merchantId: merchant.merchantId,
      // ...
    };
  }).filter(row => row !== null);
}
```

**Issues**:
- ✅ Phone digit validation (min 8)
- ✅ Amount must be > 0
- ❌ Phone stored without normalization

---

## 3. Backend Validation Rules

### 3.1 POST /api/orders ([src/app/api/orders/route.ts](src/app/api/orders/route.ts#L1-L120))

**Validation Type**: Merchant scoping (NO Zod validation)

```typescript
export const POST = withAuth(async (request: Request) => {
  try {
    const body = await request.json();  // ← NO SCHEMA VALIDATION
    console.log("[Orders] ORDER PAYLOAD RECEIVED:", JSON.stringify(body, null, 2));
    
    // Tenant context check
    const tenantContext = await getTenantContext(request);
    const incomingMerchantId = String(body?.merchantId || '').trim();
    
    // Organization lookup
    const org = await prisma.organization.findUnique({ 
      where: { id: tenantContext.organizationId } 
    });
    
    // Merchant validation (same org)
    let resolvedMerchant = null;
    if (incomingMerchantId) {
      resolvedMerchant = await prisma.merchant.findFirst({
        where: {
          id: incomingMerchantId,
          organizationId: resolvedOrganizationId,
        },
        select: { id: true, organizationId: true },
      });
      
      if (!resolvedMerchant) {
        return NextResponse.json(
          { success: false, message: 'Invalid merchant' },
          { status: 400 }
        );
      }
    }
    
    // Subscription limit check
    await checkOrderLimit(org.id);
    
    // Pass to OrderService (with enriched data)
    const enrichedData = {
      ...body,
      tenantId: body.tenantId || tenantContext.tenantId,
      organizationId: body.organizationId || tenantContext.organizationId || org.id,
      merchantId: resolvedMerchantId,
    };
    
    const newOrder = await OrderService.createOrder(enrichedData);
    return NextResponse.json(apiSuccess(newOrder), { status: 201 });
  } catch (error: any) {
    if (error instanceof LimitError) {
      return NextResponse.json({...}, { status: 402 });
    }
    return NextResponse.json({...}, { status: 500 });
  }
}, { requireRole: ['SUPER_ADMIN', 'ORG_ADMIN', 'MERCHANT'] });
```

**Issues**:
- ❌ **NO Zod validation** despite schema existing
- ❌ No field presence checks (customerName, customerPhone, deliveryAddress)
- ✅ Merchant ownership validated
- ✅ Organization scoping enforced

---

### 3.2 POST /api/merchant/orders ([src/app/api/merchant/orders/route.ts](src/app/api/merchant/orders/route.ts#L51-L80))

**Validation Type**: Basic required field checks

```typescript
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      merchantId,
      customerName,
      customerPhone,
      deliveryAddress,
      governorate,
      codAmount,
      productName,
      notes,
      quantity
    } = body;

    if (!merchantId || !customerName || !customerPhone || !deliveryAddress) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { id: true, organizationId: true },
    });

    if (!merchant) {
      return NextResponse.json(
        { error: 'Merchant not found' },
        { status: 404 }
      );
    }

    const trackingId = 'TRK-' + crypto.randomUUID().slice(0, 8).toUpperCase();

    const order = await prisma.order.create({
      data: {
        trackingId,
        customerName,
        customerPhone,  // ← STORED AS-IS
        deliveryAddress,
        governorate: governorate || '',
        codAmount: Number(codAmount) || 0,  // ← COERCED
        productName: productName || 'Delivery Item',
        notes: notes || null,
        quantity: Number(quantity) || 1,
        status: 'CREATED',
        merchantId,
        organizationId: merchant.organizationId || undefined,
      },
    });

    return NextResponse.json({ success: true, order });
  } catch (error: any) {
    console.error('[Merchant Create Order]', error);
    return NextResponse.json(
      { error: 'Failed to create order' },
      { status: 500 }
    );
  }
}
```

**Issues**:
- ⚠️ Only checks presence, not validity
- ❌ No phone normalization/validation
- ❌ No COD amount validation
- ❌ No address length check

---

### 3.3 OrderService.createOrder ([src/services/order.service.ts](src/services/order.service.ts#L698-L850))

**Validation Type**: Post-creation business logic + data normalization

```typescript
static async createOrder(data: any) {
  // ─── AMOUNT PARSING ───────────────────────────────────
  const codAmount = Number(data.codAmount ?? 0);  // Line 699
  
  if (Number.isNaN(codAmount) || codAmount < 0) {
    throw new OrderServiceError(400, 'Invalid COD amount');  // Line 702
  }
  
  const productName = String(data.productName || '').trim() || "General Item";
  
  // ─── ORGANIZATION REQUIRED ───────────────────────────
  if (!data.organizationId) {
    throw new Error("Organization is required");  // Line 705
  }
  
  // ─── MERCHANT RESOLUTION ─────────────────────────────
  if (!data.merchantId) {
    const merchantName = String(data.merchantName || 'Default Merchant').trim();
    // Auto-resolve or create merchant
    let merchant = await prisma.merchant.findFirst({
      where: { name: merchantName, organizationId: data.organizationId },
      select: { id: true },
    });
    // ... fallback logic
    data.merchantId = merchant.id;
  }
  
  // ─── PHONE NORMALIZATION (CRITICAL) ─────────────────
  const customerPhone = String(data.customerPhone || '').replace(/\D/g, '');  // Line 1230
  if (!customerPhone) {
    throw new OrderServiceError(400, 'customerPhone is required');
  }
  
  // ─── COORDINATES PARSING ─────────────────────────────
  const parsedLat = Number(data.lat);
  const parsedLng = Number(data.lng);
  const coordinates = Number.isFinite(parsedLat) && Number.isFinite(parsedLng)
    ? { lat: parsedLat, lng: parsedLng }
    : await geocodeAddress({
        address: String(data.deliveryAddress || ''),
        district: String(data.area || ''),
        city: String(data.city || ''),
        zone: String(data.zone || data.area || ''),
        phone: customerPhone,  // ← USES NORMALIZED PHONE FOR GEOCODING
      });
  
  // ─── CUSTOMER UPSERT (PHONE + NAME UNIQUE) ──────────
  const customer = await prisma.customer.upsert({
    where: {
      phone_name_unique: {
        phone: customerPhone,  // ← NORMALIZED
        name: String(data.customerName || '').trim(),
      },
    },
    update: { address: data.deliveryAddress },
    create: {
      name: String(data.customerName || '').trim(),
      phone: customerPhone,  // ← NORMALIZED
      organizationId: data.organizationId,
      address: data.deliveryAddress,
    },
  });
  
  // ─── ORDER CREATION WITH NORMALIZED FIELDS ──────────
  const order = await prisma.$transaction(async (tx) => {
    const createData: any = {
      trackingId,
      orderCode: data.orderCode || crypto.randomUUID(),
      customerName: String(data.customerName || '').trim(),
      customerPhone,  // ← NORMALIZED PHONE
      phone2: data.phone2 || null,
      deliveryAddress: data.deliveryAddress,
      governorate: data.city || null,
      area: data.area || null,
      productName: productName,
      quantity: Number(data.quantity) || 1,
      codAmount,  // ← VALIDATED AMOUNT
      notes: data.notes || null,
      lat: coordinates.lat,
      lng: coordinates.lng,
      status: 'CREATED',
      merchant: { connect: { id: data.merchantId } },
      customer: { connect: { id: customer.id } },
      organization: { connect: { id: data.organizationId } },
    };
    
    // ... create order
  });
}
```

**Key Validations**:
- ✅ COD amount must be finite and >= 0
- ✅ Organization required
- ✅ Phone stripped of non-digits
- ✅ Phone required (not empty after normalization)
- ✅ Coordinates parsed or geocoded
- ✅ Customer upserted with normalized phone as key
- ⚠️ **No validation for customerName, deliveryAddress length**
- ⚠️ **No validation for field presence before normalization**

---

### 3.4 Bulk Import ([src/services/order.service.ts](src/services/order.service.ts#L968-L1350))

**Validation Type**: Row-level normalization + duplicate detection

```typescript
static async importBulkOrders(rows: any[]) {
  for (const [index, row] of rows.entries()) {
    const rowNum = index + 2;
    
    const pick = (r: any, keys: string[]) => {
      const rowKeys = Object.keys(r);
      const found = rowKeys.find(k => keys.includes(k.trim().toLowerCase()));
      return found ? String(r[found] || '').trim() : '';
    };

    const rawPhone = pick(row, ['phone', 'customerphone', ...]);
    const rawName = pick(row, ['customername', 'customer name', ...]);
    const rawAddress = pick(row, ['deliveryaddress', 'delivery address', ...]);

    // ─── PHONE NORMALIZATION ────────────────────────────
    const normalizePhone = (p: string): string | null => {
      const clean = String(p).replace(/\D/g, '');
      if (clean.length < 8) return null;
      return clean.startsWith('0') ? clean : '0' + clean;
    };

    const phone = normalizePhone(rawPhone);
    
    console.log(`ROW DEBUG [Row ${rowNum}]:`, {
      raw: row,
      rawPhone,
      normalized: phone
    });

    const cleanRow = {
      trackingId: pick(row, ['trackingid', 'tracking id', ...]),
      orderCode: pick(row, ['ordercode', 'order code', ...]),
      customerName: rawName || "Unknown Customer",
      customerPhone: phone,  // ← NORMALIZED
      phone2: normalizePhone(pick(row, ['phone2', ...])),
      governorate: pick(row, ['governorate', 'city', ...]),
      area: pick(row, ['area', 'zone', ...]),
      deliveryAddress: rawAddress,
      landmark: pick(row, ['landmark', ...]),
      productName: pick(row, ['productname', ...]),
      quantity: Number(pick(row, ['quantity', ...])) || 1,
      codAmount: Number(pick(row, ['amount', 'cod', ...])) || 0,
      notes: pick(row, ['notes', ...]),
      status: pick(row, ['status', ...]),
    };

    // ─── CREATE ORDER THROUGH SERVICE ───────────────────
    const order = await prisma.order.create({
      data: {
        trackingId: finalTrackingId,
        orderCode: finalOrderCode,
        customerName: cleanRow.customerName,
        customerPhone: cleanRow.customerPhone,  // ← NORMALIZED
        phone2: cleanRow.phone2 || null,
        governorate: cleanRow.city,
        area: cleanRow.area || null,
        deliveryAddress: cleanRow.deliveryAddress,
        productName: cleanRow.productName,
        quantity: cleanRow.quantity,
        codAmount: cleanRow.codAmount,
        notes: cleanRow.notes || null,
        status: cleanRow.status || 'CREATED',
        merchant: { connect: { id: resolvedMerchantId } },
        customer: { connect: { id: customer.id } },
      },
    });
  }
}
```

**Validation**:
- ✅ Phone normalized (digits only, prepend '0' if needed)
- ✅ Phone min length 8
- ✅ Amount coerced to number
- ✅ Quantity defaulted to 1
- ⚠️ No field presence validation at row level
- ⚠️ No amount range validation

---

## 4. Amount Parsing Logic

### Where Amount is Parsed

| Location | Input Field | Parsing | Storage |
|----------|-------------|---------|---------|
| **OrderForm** | `codAmount` (number input) | `Number(data.codAmount \|\| 0)` | Direct coercion |
| **Merchant Portal** | `codAmount` (string) | `Number(form.codAmount) \|\| 0` | Direct coercion |
| **Admin Create Order** | `cod` (string) | `Number(cod.trim())` | Direct number |
| **Admin Quick Form** | `amount` (string) | `parseLocalizedAmount()` → normalize + coerce | Direct number |
| **Bulk CSV** | `codAmount` column | `Number(amountRaw)` | Direct coercion |

**Key Function** ([src/app/admin/orders/page.tsx](src/app/admin/orders/page.tsx#L337-L346)):
```typescript
function parseLocalizedAmount(value: string): number {
  const normalized = normalizeLocalizedDigits(value)  // Arabic → ASCII digits
    .replace(/,/g, '')  // Remove commas
    .trim();
  if (!normalized) return Number.NaN;
  return Number(normalized);
}

function normalizeLocalizedDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (char) => String(char.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (char) => String(char.charCodeAt(0) - 0x06F0))
    .replace(/[٫٬]/g, (char) => (char === '٫' ? '.' : ','));
}
```

**Issues**:
- ⚠️ No validation for negative amounts before `OrderService` (but validated in service)
- ⚠️ No max amount limit
- ✅ Handles Arabic numerals
- ✅ OrderService validates `codAmount >= 0`

---

## 5. Phone Normalization Logic

### Where Phone is Normalized

| Location | Input | Processing | Storage |
|----------|-------|------------|---------|
| **Merchant Portal** | Any string | None | As-is (✅ but handled in service) |
| **Admin Create Order** | Any string | `phone.trim()` → regex validation only | As-is to API |
| **Admin Quick Form** | Any string | `normalizeFormPhone()` for validation only | As-is to API |
| **Bulk CSV** | Any string | `normalizePhone()` → digits only | Normalized in bulk |
| **OrderService.createOrder** | Any string | `.replace(/\D/g, '')` → digits only | Normalized in DB |
| **Bulk Import Service** | Any string | `normalizePhone()` → digits + '0' prefix | Normalized in bulk |

**Key Function** ([src/app/admin/orders/page.tsx](src/app/admin/orders/page.tsx#L330-L335)):
```typescript
function normalizeFormPhone(value: string): string {
  const digitsOnly = normalizeLocalizedDigits(value).replace(/[^\d+]/g, '');
  return digitsOnly
    .replace(/^\+20/, '0')              // +20 → 0
    .replace(/^20(\d{9,10})$/, '0$1');  // 20XXXXXXXXX → 0XXXXXXXXX
}
```

**OrderService Phone Normalization** ([src/services/order.service.ts](src/services/order.service.ts#L746)):
```typescript
const customerPhone = String(data.customerPhone || '').replace(/\D/g, '');
```

**E164 Conversion** ([src/lib/whatsapp/whatsapp.service.ts](src/lib/whatsapp/whatsapp.service.ts#L8-L13)):
```typescript
function toE164(phone: string): string {
  const clean = phone.replace(/[\s\-\(\)]/g, '');
  if (clean.startsWith('+2')) return clean;
  if (clean.startsWith('2')) return '+' + clean;
  if (clean.startsWith('0')) return '+2' + clean;
  return '+2' + clean;
}
```

**Merchant Auth Normalization** ([src/app/api/merchant/auth/route.ts](src/app/api/merchant/auth/route.ts#L4-L8)):
```typescript
function normalizePhone(p: string): string {
  return p
    .replace(/[\s\-]/g, "")
    .replace(/^\+20/, "0")
    .replace(/^20(\d{9})$/, "0$1");
}
```

**Issues**:
- ⚠️ **Inconsistent normalization** across different services
- ⚠️ Frontend validates but doesn't normalize before sending to API
- ✅ Backend normalizes before storage (OrderService)
- ✅ Bulk import normalizes before storage

---

## 6. Validation Schema Validators (Zod)

### 6.1 Defined Schema (NOT USED in main flow)

**File**: [src/modules/orders/dto/create-order.dto.ts](src/modules/orders/dto/create-order.dto.ts)

```typescript
import { z } from 'zod';

export const createOrderSchema = z.object({
  customerName: z.string().min(2, 'Customer name is required'),
  customerPhone: z.string().min(5, 'Valid phone is required'),
  address: z.string().min(5, 'Delivery address is required'),
  COD: z.coerce.number().min(0).default(0),
  merchantId: z.string().min(1).optional(),
  notes: z.string().optional(),
});

export type CreateOrderDto = z.infer<typeof createOrderSchema>;
```

**Status**: ❌ **NOT USED** in POST /api/orders route

**Issues with schema**:
- Field names don't match form fields (`COD` vs `codAmount`, `address` vs `deliveryAddress`)
- Min phone length is 5 (too low, actual validation is >= 8 digits)
- Min address length is 5 (no backend enforcement)

---

### 6.2 API Validation Helpers

**File**: [src/lib/api/validation.ts](src/lib/api/validation.ts)

```typescript
// Zod field definitions
export const phoneField = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{7,20}$/, 'Invalid phone number');

export const safeString = (label: string) =>
  z
    .string({ required_error: `${label} is required` })
    .trim()
    .min(1, `${label} cannot be empty`)
    .max(500, `${label} is too long`)
    .transform(sanitizeString);

export const idField = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[\w-]+$/, 'Invalid id format');

export const emailField = z.string().email('Invalid email address').toLowerCase();
```

**Status**: ✅ Defined but ❌ **NOT APPLIED** to order creation

---

### 6.3 tRPC Router

**File**: [src/trpc/routers/order.ts](src/trpc/routers/order.ts#L1-L45)

```typescript
export const orderRouter = router({
  create: publicProcedure
    .input(
      z.object({
        merchantId: z.string(),
        organizationId: z.string(),
        customerName: z.string(),
        customerPhone: z.string(),
        deliveryAddress: z.string(),
        codAmount: z.number().positive(),
        productName: z.string(),
        city: z.string().nullish(),
        area: z.string().nullish(),
        // ...
      })
    )
    .mutation(async ({ input }) => {
      return await OrderService.createOrder(input);
    }),
});
```

**Status**: ✅ Schema defined correctly ✅ But **NOT USED** in main order creation flows

---

## 7. Controlled vs Uncontrolled State

### 7.1 OrderForm (Uncontrolled)

```typescript
// Uses FormData
const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
  const formData = new FormData(e.currentTarget);
  const data = Object.fromEntries(formData.entries());  // ← Uncontrolled
  
  // Send data
  const res = await fetch('/api/orders', {
    body: JSON.stringify({...data, codAmount: Number(data.codAmount || 0)})
  });
}
```

**Issues**:
- ✅ Simple, minimal rerenders
- ❌ No real-time validation feedback
- ❌ No field-level error display

---

### 7.2 Merchant Portal (Controlled)

```typescript
const [form, setForm] = useState({
  customerName: "",
  customerPhone: "",
  deliveryAddress: "",
  governorate: "Cairo",
  productName: "",
  quantity: "1",
  codAmount: "",
  notes: ""
});

const set = (field: string, val: string) =>
  setForm(prev => ({ ...prev, [field]: val }));

// In JSX
<input value={form.customerName} onChange={e => set("customerName", e.target.value)} />
```

**Issues**:
- ✅ Full control for validation
- ❌ No actual validation feedback
- ⚠️ All fields stored as strings, coerced on submit

---

### 7.3 Admin Create Order (Controlled with Memoized Validation)

```typescript
const [customerName, setCustomerName] = useState('');
const [phone, setPhone] = useState('');
const [cod, setCod] = useState('0');
// ... many individual state variables

const canSubmit = useMemo(() => {
  return (
    !submitting &&
    !!merchantId &&
    customerName.trim().length >= 2 &&
    phone.replace(/\D/g, '').length >= 8 &&
    // ...
  );
}, [address, area, brandName, city, cod, customerName, lat, lng, ...]);
```

**Issues**:
- ✅ Real-time validation feedback
- ⚠️ Many state variables (hard to scale)
- ✅ Button disabled until valid
- ❌ Only validates on submit, not on change

---

### 7.4 Admin Orders Quick Form (Controlled with State Helper)

```typescript
const [form, setForm] = useState({
  customer: "",
  customerPhone: "",
  address: "",
  merchantId: "",
  amount: "",
  status: "CREATED" as ShipmentStatus,
  driverId: "",
});

// No real-time validation
// Only validates on submit via manual if statements
```

**Issues**:
- ⚠️ Minimal validation UI
- ❌ Stores all as strings, coerced on submit

---

## 8. Validation Mismatches & Issues

### 🔴 CRITICAL MISMATCHES

| Issue | Frontend | Backend | Consequence |
|-------|----------|---------|------------|
| **Schema not enforced** | No Zod | Schema exists but unused | ⚠️ Low | 
| **Field name mismatch** | `codAmount` | DTO expects `COD` | 🔴 Would fail if enforced |
| **Phone normalization** | Optional | Done in OrderService | ✅ OK (corrected server-side) |
| **Address validation** | Length check in Admin only | None in service | ⚠️ Non-admin flows miss validation |
| **Phone validation** | 8+ digits min | Stripped then checked | ✅ OK |
| **Amount validation** | Varies by form | >= 0 in service | ✅ OK |

### 🟡 MODERATE ISSUES

| Issue | Impact |
|-------|--------|
| No address length validation in OrderService | Allows empty/very short addresses |
| No customerName length validation in OrderService | Allows short names |
| Phone stored unnormalized in direct create routes | Must normalize on every read |
| Admin Create Order sends `COD` vs others send `codAmount` | Inconsistent field names |
| Bulk Parser undefined field mapping | Flex mapping allows typos in CSV |

### 🟢 WELL HANDLED

| Issue | Handler |
|-------|---------|
| Phone normalization | OrderService strips to digits |
| COD amount validation | OrderService checks >= 0 and finite |
| Merchant ownership | POST /api/orders scopes to organization |
| Coordinates | OrderService geocodes if missing |
| Customer deduplication | Upsert on (phone, name) unique constraint |

---

## 9. POST /api/orders Complete Breakdown

### Request Flow

```
[Frontend Form] 
    ↓
    JSON.stringify({
      customerName: string,
      customerPhone: string,
      deliveryAddress: string,
      codAmount: number,
      merchantId: string,
      ...otherFields
    })
    ↓
POST /api/orders
    ↓
withAuth middleware (checks role: MERCHANT | ORG_ADMIN | SUPER_ADMIN)
    ↓
No Zod validation ← schema exists but unused
    ↓
Merchant scoping:
  - Lookup merchant by ID
  - Verify organizationId match
  - Reject if not found
    ↓
Check subscription limits
    ↓
Pass to OrderService.createOrder({
  ...body,
  merchantId: resolvedMerchantId,
  organizationId: resolvedOrganizationId,
  tenantId: ...
})
    ↓
OrderService:
  - Parse COD amount (validate >= 0)
  - Normalize phone (remove non-digits)
  - Validate phone not empty after normalization
  - Parse lat/lng or geocode
  - Upsert customer (phone, name)
  - Create order in DB
    ↓
Return newOrder (201 Created)
```

### Edge Cases NOT Validated

```typescript
// These go through unchecked until OrderService:

{
  customerName: "",           // ❌ No min length at API level
  customerPhone: "---",       // ✅ Caught by OrderService (empty after strip)
  deliveryAddress: "X",       // ❌ No validation
  codAmount: -100,            // ❌ Caught by OrderService
  merchantId: "invalid",      // ✅ Caught by API (merchant lookup)
  lat: "not a number",        // ⚠️ Triggers geocoding fallback
  lng: "abc123"               // ⚠️ Triggers geocoding fallback
}
```

---

## 10. Summary Table

### Validation Coverage by Flow

| Flow | Req'd Fields | Phone Validation | Amount Validation | Normalization | Zod Schema |
|------|-------------|------------------|-------------------|---------------|-----------|
| OrderForm | HTML5 | ❌ | ❌ (no min) | ❌ | ❌ |
| Merchant Portal | Basic JS | ❌ | ❌ | ❌ | ❌ |
| Admin Create Order | Frontend checks | ✅ (8+ digits) | ✅ (min 0) | ❌ pre-send | ❌ |
| Admin Quick Form | Frontend checks | ⚠️ (normalized for validation only) | ✅ (localized) | ❌ pre-send | ❌ |
| Bulk Import | CSV parsing | ✅ (8+ digits) | ✅ (numeric) | ✅ | ❌ |
| Bulk Service | None | ✅ | ✅ | ✅ | ❌ |
| tRPC Router | ✅ Zod | ✅ Zod | ✅ Zod | — | ✅ |

---

## 11. Recommendations

### Short Term
1. **Apply Zod schema to POST /api/orders** - use existing schema with field name fixes
2. **Use `parseBody(createOrderSchema, req)` wrapper** from [src/lib/api/validation.ts](src/lib/api/validation.ts#L30-L45)
3. **Normalize phone before sending** in frontend (all forms)

### Medium Term
1. **Add address length validation** to OrderService (min 5 chars)
2. **Add customerName length validation** to OrderService (min 2 chars)
3. **Standardize COD field name** to `codAmount` everywhere
4. **Create OrderFormData type** to enforce field contracts

### Long Term
1. **Use tRPC router** for all order creation (already has proper validation)
2. **Remove raw REST endpoint** or enforce Zod on all REST paths
3. **Create shared validation service** for phone/amount normalization

---

## File Reference Index

**Schema & Validation**:
- [src/modules/orders/dto/create-order.dto.ts](src/modules/orders/dto/create-order.dto.ts) - Zod schema (unused)
- [src/lib/api/validation.ts](src/lib/api/validation.ts) - Validation helpers & parseBody()
- [src/lib/orders/bulkParser.ts](src/lib/orders/bulkParser.ts) - Bulk CSV parser
- [src/trpc/routers/order.ts](src/trpc/routers/order.ts) - tRPC with proper validation

**API Routes**:
- [src/app/api/orders/route.ts](src/app/api/orders/route.ts) - Main POST (no validation)
- [src/app/api/merchant/orders/route.ts](src/app/api/merchant/orders/route.ts) - Merchant endpoint
- [src/app/api/orders/bulk/route.ts](src/app/api/orders/bulk/route.ts) - Bulk import

**Services**:
- [src/services/order.service.ts](src/services/order.service.ts) - OrderService (actual validation)

**Frontend Forms**:
- [src/components/orders/OrderForm.tsx](src/components/orders/OrderForm.tsx) - Generic form
- [src/app/merchant/orders/new/page.tsx](src/app/merchant/orders/new/page.tsx) - Merchant portal
- [src/app/admin/create-order/page.tsx](src/app/admin/create-order/page.tsx) - Admin form
- [src/app/admin/orders/page.tsx](src/app/admin/orders/page.tsx) - Admin orders page (lines 330-470, 950-1050, 1650-1700)

---

**Document generated**: May 12, 2026 | **Status**: Complete | **Validation**: Medium Thoroughness
