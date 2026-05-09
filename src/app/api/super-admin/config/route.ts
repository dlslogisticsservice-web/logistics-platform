import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET() {
  try {
    let countries = await prisma.country.findMany();
    let currencies = await prisma.currency.findMany();

    // Auto-seed if empty
    if (countries.length === 0) {
      await prisma.currency.createMany({
        data: [
          { code: 'EGP', name: 'Egyptian Pound', symbol: 'EGP' },
          { code: 'USD', name: 'US Dollar', symbol: '$' },
          { code: 'SAR', name: 'Saudi Riyal', symbol: 'SAR' },
          { code: 'AED', name: 'Emirati Dirham', symbol: 'AED' },
          { code: 'JOD', name: 'Jordanian Dinar', symbol: 'JOD' },
          { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KWD' },
          { code: 'IQD', name: 'Iraqi Dinar', symbol: 'IQD' }
        ]
      });

      await prisma.country.createMany({
        data: [
          { name: 'Egypt', code: 'EG', currencyCode: 'EGP' },
          { name: 'Saudi Arabia', code: 'SA', currencyCode: 'SAR' },
          { name: 'UAE', code: 'AE', currencyCode: 'AED' },
          { name: 'Jordan', code: 'JO', currencyCode: 'JOD' },
          { name: 'Kuwait', code: 'KW', currencyCode: 'KWD' },
          { name: 'Iraq', code: 'IQ', currencyCode: 'IQD' },
          { name: 'USA', code: 'US', currencyCode: 'USD' }
        ]
      });
      countries = await prisma.country.findMany();
      currencies = await prisma.currency.findMany();
    }

    return NextResponse.json({ success: true, data: { countries, currencies } });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { action, ...data } = await request.json();
    
    if (action === 'ADD_COUNTRY') {
      const result = await prisma.country.create({
        data: { name: data.name, code: data.code, currencyCode: data.currencyCode }
      });
      return NextResponse.json({ success: true, data: result });
    }
    
    if (action === 'ADD_CURRENCY') {
      const result = await prisma.currency.create({
         data: { code: data.code, name: data.name, symbol: data.symbol }
      });
      return NextResponse.json({ success: true, data: result });
    }

    if (action === 'DELETE_COUNTRY') {
      await prisma.country.delete({ where: { id: data.id } });
      return NextResponse.json({ success: true });
    }

    if (action === 'DELETE_CURRENCY') {
      await prisma.currency.delete({ where: { code: data.code } });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error.message }, { status: 500 });
  }
}
