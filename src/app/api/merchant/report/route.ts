import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const merchantId = searchParams.get('merchantId');
    const month      = searchParams.get('month'); // format: 2024-01
    const format     = searchParams.get('format') || 'json';

    if (!merchantId) {
      return NextResponse.json({ error: 'merchantId required' }, { status: 400 });
    }

    const merchant = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { id: true, name: true, companyName: true, phone: true, email: true },
    });

    if (!merchant) {
      return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });
    }

    // Build date filter
    let dateFilter: any = {};
    if (month) {
      const [year, mon] = month.split('-').map(Number);
      dateFilter = {
        createdAt: {
          gte: new Date(year, mon - 1, 1),
          lt:  new Date(year, mon, 1),
        },
      };
    }

    const orders = await prisma.order.findMany({
      where: { merchantId, ...dateFilter },
      select: {
        id: true, trackingId: true, customerName: true,
        customerPhone: true, deliveryAddress: true, governorate: true,
        codAmount: true, status: true, notes: true,
        createdAt: true, productName: true, quantity: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    // Summary stats
    const delivered    = orders.filter(o => o.status === 'DELIVERED');
    const failed       = orders.filter(o => o.status === 'FAILED');
    const active       = orders.filter(o =>
      ['CREATED','CONFIRMED','ASSIGNED','PICKED_UP','IN_TRANSIT','OUT_FOR_DELIVERY'].includes(o.status)
    );
    const totalCOD     = delivered.reduce((s, o) => s + (o.codAmount || 0), 0);
    const DELIVERY_FEE = 45;
    const totalFees    = orders.length * DELIVERY_FEE;
    const netAmount    = totalCOD - totalFees;

    const reportData = {
      merchant: {
        name:        merchant.companyName || merchant.name,
        phone:       merchant.phone,
        email:       merchant.email,
      },
      period:     month || 'All Time',
      generatedAt: new Date().toISOString(),
      summary: {
        totalOrders:     orders.length,
        delivered:       delivered.length,
        failed:          failed.length,
        active:          active.length,
        successRate:     orders.length > 0 ? Math.round((delivered.length / orders.length) * 100) : 0,
        totalCOD,
        totalFees,
        netAmount,
        deliveryFeePerOrder: DELIVERY_FEE,
      },
      orders: orders.map(o => ({
        trackingId:      o.trackingId,
        customerName:    o.customerName,
        customerPhone:   o.customerPhone,
        deliveryAddress: o.deliveryAddress,
        governorate:     o.governorate,
        productName:     o.productName,
        quantity:        o.quantity,
        codAmount:       o.codAmount,
        status:          o.status,
        date:            new Date(o.createdAt).toLocaleDateString('ar-EG'),
      })),
    };

    if (format === 'html') {
      // Return HTML that the browser can print as PDF
      const html = generateReportHTML(reportData);
      return new NextResponse(html, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
        },
      });
    }

    return NextResponse.json(reportData);
  } catch (error: any) {
    console.error('[Merchant Report]', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

function generateReportHTML(data: any): string {
  const STATUS_AR: Record<string, string> = {
    CREATED: 'جديد', CONFIRMED: 'مؤكد', ASSIGNED: 'معيّن',
    PICKED_UP: 'تم الاستلام', IN_TRANSIT: 'في الطريق',
    OUT_FOR_DELIVERY: 'خرج للتوصيل', DELIVERED: 'تم التوصيل',
    FAILED: 'فشل', RETURN_REQUESTED: 'طلب إرجاع',
  };
  const STATUS_COLOR: Record<string, string> = {
    DELIVERED: '#16a34a', FAILED: '#dc2626',
    OUT_FOR_DELIVERY: '#d97706', CONFIRMED: '#2563eb',
  };

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>تقرير الشحنات — ${data.merchant.name}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #fff; color: #1e293b; font-size: 13px; direction: rtl; }
    .header { background: #0f172a; color: #fff; padding: 24px 32px; display: flex; justify-content: space-between; align-items: center; }
    .logo { font-size: 20px; font-weight: 900; }
    .logo span { color: #facc15; }
    .header-info { text-align: left; font-size: 12px; color: #94a3b8; }
    .content { padding: 24px 32px; }
    .merchant-info { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 20px; display: flex; gap: 32px; flex-wrap: wrap; }
    .merchant-info div { }
    .merchant-info label { font-size: 11px; color: #64748b; font-weight: 600; display: block; margin-bottom: 2px; }
    .merchant-info span { font-weight: 700; color: #0f172a; font-size: 14px; }
    .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .stat { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; text-align: center; }
    .stat .val { font-size: 24px; font-weight: 900; margin-bottom: 4px; }
    .stat .lbl { font-size: 11px; color: #64748b; font-weight: 600; }
    .stat.green { border-color: #bbf7d0; background: #f0fdf4; }
    .stat.green .val { color: #16a34a; }
    .stat.red { border-color: #fecaca; background: #fff5f5; }
    .stat.red .val { color: #dc2626; }
    .stat.blue { border-color: #bfdbfe; background: #eff6ff; }
    .stat.blue .val { color: #2563eb; }
    .stat.amber { border-color: #fde68a; background: #fffbeb; }
    .stat.amber .val { color: #d97706; }
    .section-title { font-size: 15px; font-weight: 800; color: #0f172a; margin-bottom: 12px; padding-bottom: 6px; border-bottom: 2px solid #e2e8f0; }
    .finance { background: #0f172a; color: #fff; border-radius: 12px; padding: 16px 20px; margin-bottom: 24px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
    .finance-item label { font-size: 11px; color: #94a3b8; display: block; margin-bottom: 3px; }
    .finance-item .amount { font-size: 18px; font-weight: 900; }
    .finance-item .amount.green { color: #4ade80; }
    .finance-item .amount.red { color: #f87171; }
    .finance-item .amount.yellow { color: #fbbf24; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #f1f5f9; padding: 8px 10px; text-align: right; font-weight: 700; color: #475569; border-bottom: 2px solid #e2e8f0; white-space: nowrap; }
    td { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    tr:hover td { background: #f8fafc; }
    .badge { padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; display: inline-block; }
    .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; text-align: center; color: #94a3b8; font-size: 11px; }
    @media print {
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>

<div class="no-print" style="background:#2563eb;color:#fff;padding:12px 24px;display:flex;justify-content:space-between;align-items:center;">
  <span style="font-weight:700">📄 تقرير جاهز للطباعة أو الحفظ كـ PDF</span>
  <button onclick="window.print()" style="background:#fff;color:#2563eb;border:none;padding:8px 20px;border-radius:8px;font-weight:700;cursor:pointer;font-size:14px">🖨️ طباعة / حفظ PDF</button>
</div>

<div class="header">
  <div>
    <div class="logo">Dynamic <span>Logistics</span></div>
    <div style="font-size:12px;color:#94a3b8;margin-top:4px">تقرير الشحنات الشهري</div>
  </div>
  <div class="header-info">
    <div>الفترة: <strong style="color:#fff">${data.period}</strong></div>
    <div>تاريخ الإصدار: <strong style="color:#fff">${new Date(data.generatedAt).toLocaleDateString('ar-EG')}</strong></div>
  </div>
</div>

<div class="content">

  <div class="merchant-info">
    <div><label>اسم الشركة</label><span>${data.merchant.name}</span></div>
    <div><label>رقم الهاتف</label><span>${data.merchant.phone || '—'}</span></div>
    <div><label>البريد الإلكتروني</label><span>${data.merchant.email || '—'}</span></div>
    <div><label>الفترة</label><span>${data.period}</span></div>
  </div>

  <div class="stats">
    <div class="stat blue"><div class="val">${data.summary.totalOrders}</div><div class="lbl">إجمالي الأوردرات</div></div>
    <div class="stat green"><div class="val">${data.summary.delivered}</div><div class="lbl">تم التوصيل</div></div>
    <div class="stat red"><div class="val">${data.summary.failed}</div><div class="lbl">فشل التوصيل</div></div>
    <div class="stat amber"><div class="val">${data.summary.successRate}%</div><div class="lbl">نسبة النجاح</div></div>
  </div>

  <div class="finance">
    <div class="finance-item">
      <label>إجمالي COD المحصّل</label>
      <div class="amount yellow">${data.summary.totalCOD.toLocaleString()} EGP</div>
    </div>
    <div class="finance-item">
      <label>رسوم الشحن (${data.summary.deliveryFeePerOrder} EGP × ${data.summary.totalOrders})</label>
      <div class="amount red">- ${data.summary.totalFees.toLocaleString()} EGP</div>
    </div>
    <div class="finance-item">
      <label>صافي المستحق للمتجر</label>
      <div class="amount green">${data.summary.netAmount.toLocaleString()} EGP</div>
    </div>
  </div>

  <div class="section-title">تفاصيل الأوردرات (${data.orders.length})</div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>رقم التتبع</th>
        <th>العميل</th>
        <th>المحافظة</th>
        <th>المنتج</th>
        <th>COD</th>
        <th>الحالة</th>
        <th>التاريخ</th>
      </tr>
    </thead>
    <tbody>
      ${data.orders.map((o: any, i: number) => `
        <tr>
          <td style="color:#94a3b8">${i + 1}</td>
          <td style="font-family:monospace;font-weight:700;color:#2563eb">${o.trackingId}</td>
          <td>
            <div style="font-weight:700">${o.customerName}</div>
            <div style="color:#94a3b8;font-size:11px">${o.customerPhone}</div>
          </td>
          <td style="color:#64748b">${o.governorate || '—'}</td>
          <td style="color:#64748b">${o.productName || '—'}</td>
          <td style="font-weight:800;color:${o.codAmount > 0 ? '#d97706' : '#94a3b8'}">${o.codAmount > 0 ? o.codAmount.toLocaleString() + ' EGP' : '—'}</td>
          <td>
            <span class="badge" style="background:${(STATUS_COLOR[o.status] || '#64748b') + '25'};color:${STATUS_COLOR[o.status] || '#64748b'}">
              ${STATUS_AR[o.status] || o.status}
            </span>
          </td>
          <td style="color:#94a3b8;white-space:nowrap">${o.date}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  <div class="footer">
    <p>تم إصدار هذا التقرير بواسطة نظام Dynamic Logistics</p>
    <p style="margin-top:4px">${new Date().toLocaleString('ar-EG')}</p>
  </div>

</div>
</body>
</html>`;
}
