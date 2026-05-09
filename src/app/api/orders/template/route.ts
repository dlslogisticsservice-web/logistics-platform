import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { logger } from '@/lib/logger';

export async function GET() {
  try {
    // Header names MUST exactly match what validateAndSetPreview() reads in bulk/page.tsx
    // mapped.phone    → reads: row.phone || row.Phone
    // mapped.address  → reads: row.address || row.Address
    // mapped.amount   → reads: row.amount || row.CODAmount || row.codAmount
    const headers = [
      'customerName',
      'phone',
      'phone2',
      'address',
      'city',
      'productName',
      'merchantName',
      'shipmentType',
      'quantity',
      'amount',
      'notes',
    ];

    const row1 = [
      'أحمد محمد',
      '01000000001',
      '01111111112',
      '12 شارع التحرير، وسط البلد',
      'Cairo',
      'هاتف محمول',
      'Default Merchant',
      'DELIVERY',
      1,
      4500,
      'اتصل قبل التوصيل',
    ];

    const row2 = [
      'Sara Ahmed',
      '01099999991',
      '',
      'Apartment 7, Building 3, 6th October',
      'Giza',
      'Laptop Bag',
      'Default Merchant',
      'EXCHANGE',
      2,
      850,
      'Fragile',
    ];

    const data = [headers, row1, row2];

    const worksheet = XLSX.utils.aoa_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Orders');

    // Column widths
    worksheet['!cols'] = [
      { wch: 25 }, // customerName
      { wch: 18 }, // phone
      { wch: 18 }, // phone2
      { wch: 40 }, // address
      { wch: 15 }, // city
      { wch: 25 }, // productName
      { wch: 22 }, // merchantName
      { wch: 16 }, // shipmentType
      { wch: 10 }, // quantity
      { wch: 14 }, // amount
      { wch: 35 }, // notes
    ];

    // Style the header row bold
    const headerRange = XLSX.utils.decode_range(worksheet['!ref'] || 'A1:I1');
    for (let col = headerRange.s.c; col <= headerRange.e.c; col++) {
      const cellAddr = XLSX.utils.encode_cell({ r: 0, c: col });
      if (!worksheet[cellAddr]) continue;
      worksheet[cellAddr].s = {
        font: { bold: true },
        fill: { fgColor: { rgb: '1e3a5f' } },
        alignment: { horizontal: 'center' },
      };
    }

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    return new NextResponse(buffer, {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': 'attachment; filename=orders_template.xlsx',
      },
    });
  } catch (error) {
    logger.warn('GET /api/orders/template failed', {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      { success: false, message: 'Failed to generate template', data: [] },
      { status: 500 }
    );
  }
}
