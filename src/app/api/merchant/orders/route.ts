import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const merchantId = searchParams.get('merchantId');
    const status     = searchParams.get('status');
    const search     = searchParams.get('search');
    const page       = parseInt(searchParams.get('page') || '1');
    const limit      = parseInt(searchParams.get('limit') || '20');

    if (!merchantId) {
      return NextResponse.json({ error: 'merchantId is required' }, { status: 400 });
    }

    const where: any = { merchantId };
    if (status && status !== 'ALL') where.status = status;
    if (search) {
      where.OR = [
        { trackingId:    { contains: search } },
        { customerName:  { contains: search } },
        { customerPhone: { contains: search } },
      ];
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        select: {
          id: true, trackingId: true, customerName: true,
          customerPhone: true, deliveryAddress: true, governorate: true,
          codAmount: true, status: true, notes: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return NextResponse.json({ orders, total, page, limit });
  } catch (error: any) {
    console.error('[Merchant Orders]', error);
    return NextResponse.json({ error: 'Failed to fetch orders' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { merchantId, customerName, customerPhone, deliveryAddress, governorate, codAmount, productName, notes, quantity } = body;

    if (!merchantId || !customerName || !customerPhone || !deliveryAddress) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { id: true, organizationId: true },
    });

    if (!merchant) {
      return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });
    }

    const trackingId = 'TRK-' + crypto.randomUUID().slice(0, 8).toUpperCase();

    const order = await prisma.order.create({
      data: {
        trackingId,
        customerName,
        customerPhone,
        deliveryAddress,
        governorate: governorate || '',
        codAmount: Number(codAmount) || 0,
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
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 });
  }
}
