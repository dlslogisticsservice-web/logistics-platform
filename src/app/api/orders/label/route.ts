import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId  = searchParams.get("orderId");
    const template = searchParams.get("template") || "1";

    if (!orderId) return NextResponse.json({ error: "orderId required" }, { status: 400 });

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true, trackingId: true, customerName: true, customerPhone: true,
        deliveryAddress: true, governorate: true, codAmount: true,
        productName: true, quantity: true, notes: true, createdAt: true,
        merchant: { select: { name: true, companyName: true, phone: true } },
        driver:   { select: { name: true, phone: true } },
      },
    });

    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const org = await prisma.organization.findFirst({ select: { name: true } });
    const companyName = org?.name || "Dynamic Logistics";

    const html = generateLabel(order, companyName, template);
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

function qrUrl(text: string) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(text)}`;
}

function barcodeUrl(text: string) {
  return `https://barcodeapi.org/api/128/${encodeURIComponent(text)}`;
}

function generateLabel(order: any, companyName: string, template: string): string {
  const trackUrl = `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/track/${order.trackingId}`;
  const merchant = order.merchant?.companyName || order.merchant?.name || "—";
  const cod      = order.codAmount > 0 ? `${order.codAmount.toLocaleString()} EGP` : "مجاني";
  const date     = new Date(order.createdAt).toLocaleDateString("ar-EG");

  const printBtn = `<div class="no-print" style="position:fixed;top:12px;left:12px;z-index:999;display:flex;gap:8px;">
    <button onclick="window.print()" style="background:#1e1f6e;color:#fff;border:none;padding:10px 20px;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;">🖨️ طباعة</button>
    <button onclick="window.close()" style="background:#6b7280;color:#fff;border:none;padding:10px 20px;border-radius:8px;font-size:14px;cursor:pointer;">✕ إغلاق</button>
  </div>`;

  if (template === "1") return template1(order, companyName, merchant, cod, date, trackUrl, printBtn);
  if (template === "2") return template2(order, companyName, merchant, cod, date, trackUrl, printBtn);
  if (template === "3") return template3(order, companyName, merchant, cod, date, trackUrl, printBtn);
  if (template === "4") return template4(order, companyName, merchant, cod, date, trackUrl, printBtn);
  return template5(order, companyName, merchant, cod, date, trackUrl, printBtn);
}

function baseStyle() {
  return `<style>
    *{box-sizing:border-box;margin:0;padding:0;}
    body{font-family:"Arial",sans-serif;background:#f0f0f0;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;}
    .label{background:#fff;width:100%;max-width:400px;}
    @media print{body{background:#fff;padding:0;}  .no-print{display:none!important;} .label{box-shadow:none;max-width:100%;}}
  </style>`;
}

function template1(o:any,co:string,merchant:string,cod:string,date:string,url:string,btn:string):string {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>بوليصة - ${o.trackingId}</title>${baseStyle()}<style>
    .label{border:2px solid #1e1f6e;border-radius:8px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.15);}
    .header{background:#1e1f6e;color:#fff;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;}
    .logo-txt{font-size:16px;font-weight:900;letter-spacing:.05em;}
    .tracking{font-family:monospace;font-size:22px;font-weight:900;color:#1e1f6e;padding:12px 16px;border-bottom:1px dashed #1e1f6e;text-align:center;letter-spacing:.1em;}
    .body{padding:14px 16px;}
    .row{display:flex;justify-content:space-between;margin-bottom:8px;font-size:13px;}
    .label-txt{color:#6b7280;font-weight:600;}
    .value-txt{font-weight:700;color:#111;text-align:left;}
    .cod-box{background:#fef3c7;border:2px solid #f59e0b;border-radius:8px;padding:10px;text-align:center;margin:10px 0;}
    .cod-amount{font-size:26px;font-weight:900;color:#d97706;}
    .footer{background:#f8fafc;border-top:1px solid #e5e7eb;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;}
  </style></head><body>
  ${btn}
  <div class="label">
    <div class="header">
      <div class="logo-txt">${co}</div>
      <div style="font-size:11px;opacity:.8">${date}</div>
    </div>
    <div class="tracking">${o.trackingId}</div>
    <div class="body">
      <div class="row"><span class="label-txt">المستلم:</span><span class="value-txt">${o.customerName}</span></div>
      <div class="row"><span class="label-txt">الهاتف:</span><span class="value-txt" dir="ltr">${o.customerPhone}</span></div>
      <div class="row"><span class="label-txt">العنوان:</span><span class="value-txt" style="max-width:60%;text-align:right">${o.deliveryAddress}</span></div>
      <div class="row"><span class="label-txt">المحافظة:</span><span class="value-txt">${o.governorate||"—"}</span></div>
      <div class="row"><span class="label-txt">المتجر:</span><span class="value-txt">${merchant}</span></div>
      <div class="row"><span class="label-txt">المنتج:</span><span class="value-txt">${o.productName||"—"}</span></div>
      <div class="cod-box">
        <div style="font-size:11px;color:#92400e;margin-bottom:2px">مبلغ التحصيل عند الاستلام</div>
        <div class="cod-amount">${cod}</div>
      </div>
      ${o.notes ? `<div style="background:#f1f5f9;border-radius:6px;padding:8px;font-size:12px;color:#475569;">📝 ${o.notes}</div>` : ""}
    </div>
    <div class="footer">
      <img src="${qrUrl(url)}" width="80" height="80" />
      <img src="${barcodeUrl(o.trackingId)}" height="50" style="max-width:180px;" />
    </div>
  </div>
  </body></html>`;
}

function template2(o:any,co:string,merchant:string,cod:string,date:string,url:string,btn:string):string {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>بوليصة - ${o.trackingId}</title>${baseStyle()}<style>
    .label{border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.1);}
    .header{background:linear-gradient(135deg,#1e1f6e,#4a4fd4);color:#fff;padding:16px;text-align:center;}
    .tracking-box{background:#000;color:#00ff88;font-family:monospace;font-size:24px;font-weight:900;padding:14px;text-align:center;letter-spacing:.15em;}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:#e5e7eb;}
    .cell{background:#fff;padding:10px 14px;}
    .cell-label{font-size:10px;color:#9ca3af;font-weight:700;text-transform:uppercase;margin-bottom:3px;}
    .cell-value{font-size:13px;font-weight:800;color:#111;}
    .cod-stripe{background:#dc2626;color:#fff;text-align:center;padding:12px;font-size:22px;font-weight:900;}
    .bottom{padding:12px 16px;display:flex;justify-content:space-between;align-items:center;background:#f9fafb;}
  </style></head><body>
  ${btn}
  <div class="label">
    <div class="header">
      <div style="font-size:18px;font-weight:900">${co}</div>
      <div style="font-size:12px;opacity:.8;margin-top:2px">Shipping Label · ${date}</div>
    </div>
    <div class="tracking-box">${o.trackingId}</div>
    <div class="grid">
      <div class="cell" style="grid-column:1/-1"><div class="cell-label">المستلم</div><div class="cell-value" style="font-size:16px">${o.customerName}</div></div>
      <div class="cell"><div class="cell-label">هاتف</div><div class="cell-value" dir="ltr">${o.customerPhone}</div></div>
      <div class="cell"><div class="cell-label">المحافظة</div><div class="cell-value">${o.governorate||"—"}</div></div>
      <div class="cell" style="grid-column:1/-1"><div class="cell-label">العنوان</div><div class="cell-value">${o.deliveryAddress}</div></div>
      <div class="cell"><div class="cell-label">المتجر</div><div class="cell-value">${merchant}</div></div>
      <div class="cell"><div class="cell-label">المنتج</div><div class="cell-value">${o.productName||"—"}</div></div>
    </div>
    <div class="cod-stripe">COD: ${cod}</div>
    <div class="bottom">
      <img src="${qrUrl(url)}" width="70" height="70" />
      <img src="${barcodeUrl(o.trackingId)}" height="45" style="max-width:180px;" />
    </div>
  </div>
  </body></html>`;
}

function template3(o:any,co:string,merchant:string,cod:string,date:string,url:string,btn:string):string {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>بوليصة - ${o.trackingId}</title>${baseStyle()}<style>
    .label{border:3px solid #111;font-family:"Courier New",monospace;}
    .header{background:#111;color:#fff;padding:10px 16px;display:flex;justify-content:space-between;}
    .tracking{font-size:28px;font-weight:900;text-align:center;padding:16px;border-bottom:3px dashed #111;letter-spacing:.2em;}
    .section{border-bottom:2px solid #111;padding:10px 14px;}
    .section-title{font-size:10px;text-transform:uppercase;font-weight:900;color:#666;margin-bottom:6px;}
    .big{font-size:16px;font-weight:900;}
    .cod{background:#111;color:#fff;text-align:center;padding:14px;font-size:28px;font-weight:900;}
    .footer{display:flex;justify-content:space-between;align-items:center;padding:12px;}
  </style></head><body>
  ${btn}
  <div class="label">
    <div class="header"><span style="font-size:15px;font-weight:900">${co}</span><span style="font-size:11px;opacity:.7">${date}</span></div>
    <div class="tracking">${o.trackingId}</div>
    <div class="section"><div class="section-title">Ship To</div><div class="big">${o.customerName}</div><div>${o.customerPhone}</div><div>${o.deliveryAddress}</div></div>
    <div class="section" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <div><div class="section-title">From</div><div style="font-weight:700">${merchant}</div></div>
      <div><div class="section-title">Product</div><div style="font-weight:700">${o.productName||"—"}</div></div>
    </div>
    <div class="cod">COD: ${cod}</div>
    <div class="footer">
      <img src="${qrUrl(url)}" width="80" height="80" />
      <div style="text-align:center">
        <img src="${barcodeUrl(o.trackingId)}" height="50" style="max-width:160px;" /><br/>
        <span style="font-size:10px;color:#666">${o.trackingId}</span>
      </div>
    </div>
  </div>
  </body></html>`;
}

function template4(o:any,co:string,merchant:string,cod:string,date:string,url:string,btn:string):string {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>بوليصة - ${o.trackingId}</title>${baseStyle()}<style>
    .label{border:1px solid #d1d5db;border-radius:16px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,.12);}
    .header{background:linear-gradient(135deg,#059669,#10b981);color:#fff;padding:16px 20px;}
    .tracking{background:#064e3b;color:#6ee7b7;font-family:monospace;font-size:20px;font-weight:900;padding:12px 20px;letter-spacing:.12em;}
    .body{padding:16px 20px;}
    .info-row{display:flex;align-items:flex-start;gap:8px;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #e5e7eb;}
    .info-row:last-child{border:none;}
    .info-label{font-size:11px;color:#9ca3af;font-weight:700;min-width:60px;}
    .info-val{font-size:13px;font-weight:700;color:#111;}
    .cod-pill{background:#ecfdf5;border:2px solid #059669;border-radius:24px;padding:10px 20px;text-align:center;margin:12px 0;}
    .footer{background:#f0fdf4;border-top:1px solid #d1fae5;padding:12px 20px;display:flex;justify-content:space-between;align-items:center;}
  </style></head><body>
  ${btn}
  <div class="label">
    <div class="header">
      <div style="font-size:18px;font-weight:900">${co}</div>
      <div style="font-size:11px;opacity:.85;margin-top:3px">Shipping Label · ${date}</div>
    </div>
    <div class="tracking">${o.trackingId}</div>
    <div class="body">
      <div class="info-row"><span class="info-label">المستلم</span><span class="info-val" style="font-size:16px">${o.customerName}</span></div>
      <div class="info-row"><span class="info-label">الهاتف</span><span class="info-val" dir="ltr">${o.customerPhone}</span></div>
      <div class="info-row"><span class="info-label">العنوان</span><span class="info-val">${o.deliveryAddress}${o.governorate?", "+o.governorate:""}</span></div>
      <div class="info-row"><span class="info-label">المتجر</span><span class="info-val">${merchant}</span></div>
      <div class="info-row"><span class="info-label">المنتج</span><span class="info-val">${o.productName||"—"} ${o.quantity>1?"× "+o.quantity:""}</span></div>
      <div class="cod-pill">
        <div style="font-size:11px;color:#059669;margin-bottom:2px">مبلغ الاستلام النقدي</div>
        <div style="font-size:24px;font-weight:900;color:#059669">${cod}</div>
      </div>
      ${o.notes?`<div style="background:#f0fdf4;border-radius:8px;padding:8px;font-size:12px;color:#065f46;">📝 ${o.notes}</div>`:""}
    </div>
    <div class="footer">
      <img src="${qrUrl(url)}" width="75" height="75" />
      <img src="${barcodeUrl(o.trackingId)}" height="50" style="max-width:170px;" />
    </div>
  </div>
  </body></html>`;
}

function template5(o:any,co:string,merchant:string,cod:string,date:string,url:string,btn:string):string {
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>بوليصة - ${o.trackingId}</title>${baseStyle()}<style>
    .label{border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;}
    .top{display:grid;grid-template-columns:1fr auto;background:#fff;padding:14px 16px;border-bottom:4px solid #f59e0b;}
    .company{font-size:16px;font-weight:900;color:#1e1f6e;}
    .tracking-big{font-family:monospace;font-size:13px;font-weight:700;color:#6b7280;}
    .address-box{background:#1e1f6e;color:#fff;padding:14px 16px;}
    .to-label{font-size:10px;opacity:.7;text-transform:uppercase;margin-bottom:4px;}
    .to-name{font-size:20px;font-weight:900;}
    .to-addr{font-size:13px;opacity:.85;margin-top:4px;}
    .meta{display:grid;grid-template-columns:1fr 1fr 1fr;gap:1px;background:#e5e7eb;}
    .meta-cell{background:#fff;padding:10px 12px;}
    .meta-label{font-size:10px;color:#9ca3af;margin-bottom:2px;}
    .meta-val{font-size:13px;font-weight:800;color:#111;}
    .cod-bar{background:#f59e0b;padding:12px;text-align:center;color:#fff;font-size:22px;font-weight:900;}
    .bottom{background:#fffbeb;padding:10px 16px;display:flex;justify-content:space-between;align-items:center;}
  </style></head><body>
  ${btn}
  <div class="label">
    <div class="top">
      <div><div class="company">${co}</div><div class="tracking-big">${o.trackingId} · ${date}</div></div>
      <img src="${qrUrl(url)}" width="65" height="65" />
    </div>
    <div class="address-box">
      <div class="to-label">التسليم إلى</div>
      <div class="to-name">${o.customerName}</div>
      <div class="to-addr">${o.customerPhone} · ${o.deliveryAddress}${o.governorate?", "+o.governorate:""}</div>
    </div>
    <div class="meta">
      <div class="meta-cell"><div class="meta-label">المتجر</div><div class="meta-val">${merchant}</div></div>
      <div class="meta-cell"><div class="meta-label">المنتج</div><div class="meta-val">${o.productName||"—"}</div></div>
      <div class="meta-cell"><div class="meta-label">الكمية</div><div class="meta-val">${o.quantity||1}</div></div>
    </div>
    <div class="cod-bar">💰 COD: ${cod}</div>
    <div class="bottom">
      <div style="font-size:11px;color:#92400e">${o.notes||""}</div>
      <img src="${barcodeUrl(o.trackingId)}" height="40" style="max-width:160px;" />
    </div>
  </div>
  </body></html>`;
}
