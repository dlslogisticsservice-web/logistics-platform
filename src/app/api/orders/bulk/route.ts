import { NextResponse } from 'next/server';
import { OrderService } from '@/services/order.service';
import * as XLSX from 'xlsx';
import { getServerSession, authOptions } from '@/lib/auth';
import { getTenantContext } from '@/lib/tenant/context';
import prisma from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    // 1. Get authenticated session
    const session = await getServerSession(authOptions);

    const tenantContext = await getTenantContext(request);
    const organizationId = tenantContext.organizationId
      || session?.user?.organizationId
      || (process.env.NODE_ENV !== 'production' ? (process.env.DEV_FALLBACK_ORG_ID || 'default-org') : null);

    if (!organizationId) {
      return NextResponse.json({ 
        error: 'No organization context. Please ensure you are logged in.' 
      }, { status: 401 });
    }

    let parsedRows: any[] = [];
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const body = await request.json();
      if (Array.isArray(body)) {
        parsedRows = body;
      } else if (Array.isArray(body?.orders)) {
        parsedRows = body.orders;
      } else {
        return NextResponse.json({ error: 'Invalid JSON payload. Expected an array of rows.' }, { status: 400 });
      }
    } else {
      const formData = await request.formData();
      const file = formData.get('file');

      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: 'No file provided' }, { status: 400 });
      }

      const fileName = file.name.toLowerCase();

      // Use XLSX for both Excel and CSV as it's more robust and handles quotes/escaping better
      if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv')) {
        const buffer = await file.arrayBuffer();
        let workbook;

        if (fileName.endsWith('.csv')) {
          // Explicitly use UTF-8 for CSV to avoid corrupted Arabic text
          const csvContent = Buffer.from(buffer).toString('utf-8');
          workbook = XLSX.read(csvContent, { type: 'string' });
        } else {
          workbook = XLSX.read(buffer, { type: 'array' });
        }

        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // sheet_to_json with blankrows: false and defval: "" ensures clean data and no empty row objects
        parsedRows = XLSX.utils.sheet_to_json(worksheet, { raw: false, defval: "", blankrows: false });

        if (parsedRows.length === 0) {
          return NextResponse.json({ error: 'File is empty or invalid format' }, { status: 400 });
        }

        console.log(`[Bulk Upload] Parsed ${parsedRows.length} rows using XLSX:`, parsedRows.slice(0, 2));
      } else {
        return NextResponse.json({
          error: 'Unsupported file format. Please use .csv, .xlsx, or .xls'
        }, { status: 400 });
      }
    }

    if (parsedRows.length === 0) {
      return NextResponse.json({ error: 'No rows provided' }, { status: 400 });
    }

    if (parsedRows.length > 1000) {
      return NextResponse.json({ error: 'Max 1000 rows allowed' }, { status: 400 });
    }

    // Resolve the real tenant ID from the Tenant table using organizationId.
    // The session may store organizationId in the tenantId field (same UUID),
    // which would cause a FK constraint error. Always look up the correct Tenant record.
    let resolvedTenantId: string | null = null;
    if (organizationId) {
      try {
        const tenant = await (prisma as any).tenant.findUnique({
          where: { organizationId },
          select: { id: true },
        });
        resolvedTenantId = tenant?.id ?? null;
      } catch {
        resolvedTenantId = null;
      }
    }

    const result = await OrderService.importBulkOrders(parsedRows, organizationId, resolvedTenantId);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error('[Bulk API Error]', error);
    const code = String(error?.code || '');
    const baseMessage = String(error?.message || 'Bulk import failed').trim();

    let cleanMessage = 'Bulk import failed. Please verify the input file and try again.';
    if (code === 'P2002') {
      cleanMessage = 'Bulk import failed due to duplicate unique values in the file.';
    } else if (code === 'P2003') {
      cleanMessage = 'Bulk import failed due to invalid related references.';
    } else if (baseMessage && !baseMessage.includes('Invalid `prisma.')) {
      cleanMessage = baseMessage;
    }

    return NextResponse.json({ 
      error: cleanMessage,
      details: null
    }, { status: 500 });
  }
}