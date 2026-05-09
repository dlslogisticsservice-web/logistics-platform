import * as XLSX from 'xlsx';

export type NormalizedBulkOrderRow = {
  customerName: string;
  customerPhone: string;
  address: string;
  cod: number;
  city: string;
  shipmentType: string;
  brandName: string;
  notes?: string;
  lat?: number;
  lng?: number;
};

export type BulkRowError = {
  row: number;
  message: string;
};

export type BulkParseResult = {
  totalRows: number;
  validRows: Array<{ rowNumber: number; data: NormalizedBulkOrderRow }>;
  errors: BulkRowError[];
};

function normalizeKey(input: string) {
  return input.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const FIELD_ALIASES = {
  customerName: ['customername', 'customer', 'name'],
  customerPhone: ['customerphone', 'phone', 'phonenumber', 'mobile'],
  address: ['address', 'deliveryaddress', 'customeraddress'],
  city: ['city', 'governorate'],
  cod: ['cod', 'codamount', 'amount', 'collectamount'],
  shipmentType: ['shipmenttype', 'shippingtype', 'type'],
  brandName: ['brandname', 'brand'],
  notes: ['notes', 'note', 'comment', 'remarks'],
  lat: ['lat', 'latitude'],
  lng: ['lng', 'long', 'longitude'],
} as const;

function buildNormalizedRowMap(row: Record<string, unknown>) {
  const mapped: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(row)) {
    const normalizedKey = normalizeKey(key);

    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      if (mapped[field] !== undefined) continue;
      if ((aliases as readonly string[]).includes(normalizedKey)) {
        mapped[field] = value;
      }
    }
  }

  return mapped;
}

function toNonEmptyString(value: unknown) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

function toNumber(value: unknown) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : Number.NaN;
  }

  const parsed = Number(String(value ?? '').trim());
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function parseBulkOrderRows(rows: Array<Record<string, unknown>>): BulkParseResult {
  const validRows: Array<{ rowNumber: number; data: NormalizedBulkOrderRow }> = [];
  const errors: BulkRowError[] = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const mapped = buildNormalizedRowMap(row);

    const customerName = toNonEmptyString(mapped.customerName);
    const customerPhone = toNonEmptyString(mapped.customerPhone);
    const address = toNonEmptyString(mapped.address);
    const city = toNonEmptyString(mapped.city);
    const shipmentType = toNonEmptyString(mapped.shipmentType);
    const brandName = toNonEmptyString(mapped.brandName);

    const codRaw = mapped.cod;
    const cod = toNumber(codRaw);

    const notesRaw = toNonEmptyString(mapped.notes);
    const latRaw = toNonEmptyString(mapped.lat);
    const lngRaw = toNonEmptyString(mapped.lng);

    const lat = latRaw ? toNumber(latRaw) : Number.NaN;
    const lng = lngRaw ? toNumber(lngRaw) : Number.NaN;

    const issues: string[] = [];

    if (!customerName) issues.push('customerName is required');
    if (!customerPhone) issues.push('customerPhone is required');
    if (!address) issues.push('address is required');
    if (!Number.isFinite(cod) || cod < 0) issues.push('COD must be a valid non-negative number');
    if (!city) issues.push('city is required');
    if (!shipmentType) issues.push('shipmentType is required');
    if (!brandName) issues.push('brandName is required');
    if (latRaw && !Number.isFinite(lat)) issues.push('lat must be a valid number when provided');
    if (lngRaw && !Number.isFinite(lng)) issues.push('lng must be a valid number when provided');

    if (issues.length > 0) {
      errors.push({ row: rowNumber, message: issues.join('; ') });
      return;
    }

    validRows.push({
      rowNumber,
      data: {
        customerName,
        customerPhone,
        address,
        cod,
        city,
        shipmentType,
        brandName,
        ...(notesRaw ? { notes: notesRaw } : {}),
        ...(latRaw ? { lat } : {}),
        ...(lngRaw ? { lng } : {}),
      },
    });
  });

  return {
    totalRows: rows.length,
    validRows,
    errors,
  };
}

export function parseBulkOrdersFromExcelBuffer(buffer: Buffer): BulkParseResult {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];

  if (!sheetName) {
    return {
      totalRows: 0,
      validRows: [],
      errors: [{ row: 0, message: 'Excel file has no sheets.' }],
    };
  }

  const worksheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
  });

  return parseBulkOrderRows(rows);
}
