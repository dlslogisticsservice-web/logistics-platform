import { logger } from '@/lib/logger';

export type WhatsAppPayload = {
  to: string;
  message: string;
};

function toE164(phone: string): string {
  const clean = phone.replace(/[\s\-\(\)]/g, '');
  if (clean.startsWith('+2')) return clean;
  if (clean.startsWith('2')) return '+' + clean;
  if (clean.startsWith('0')) return '+2' + clean;
  return '+2' + clean;
}

// Provider: WhatsApp Business API (Meta)
async function sendViaMetaWhatsApp(payload: WhatsAppPayload): Promise<boolean> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;

  if (!token || !phoneId) return false;

  try {
    const res = await fetch(
      `https://graph.facebook.com/v18.0/${phoneId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: toE164(payload.to),
          type: 'text',
          text: { body: payload.message },
        }),
      }
    );
    if (!res.ok) {
      const err = await res.text();
      logger.warn('WhatsApp Meta API error', { status: res.status, err });
    }
    return res.ok;
  } catch (err) {
    logger.warn('WhatsApp Meta send failed', { error: String(err) });
    return false;
  }
}

// Provider: Wassenger (Egyptian market, easier setup)
async function sendViaWassenger(payload: WhatsAppPayload): Promise<boolean> {
  const apiKey = process.env.WASSENGER_API_KEY;
  if (!apiKey) return false;

  try {
    const res = await fetch('https://api.wassenger.com/v1/messages', {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone: toE164(payload.to),
        message: payload.message,
      }),
    });
    return res.ok;
  } catch (err) {
    logger.warn('Wassenger send failed', { error: String(err) });
    return false;
  }
}

// Main send function
export async function sendWhatsApp(payload: WhatsAppPayload): Promise<void> {
  if (!payload.to || !payload.message) return;

  const sent =
    (await sendViaMetaWhatsApp(payload)) ||
    (await sendViaWassenger(payload));

  if (sent) {
    logger.info('WhatsApp sent', { to: payload.to });
  } else {
    // Development fallback
    console.log('\n💬 WhatsApp (dev mode)');
    console.log('  To:     ', toE164(payload.to));
    console.log('  Message:', payload.message);
    console.log('  (Set WHATSAPP_TOKEN+WHATSAPP_PHONE_ID or WASSENGER_API_KEY in .env)\n');
  }
}

// Message templates
export function getOrderWhatsAppMessage(params: {
  status: string;
  customerName: string;
  trackingId: string;
  driverName?: string;
  driverPhone?: string;
  codAmount?: number;
}): string | null {
  const { status, customerName, trackingId, driverName, driverPhone, codAmount } = params;

  const trackUrl = `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/track/${trackingId}`;

  switch (status) {
    case 'CONFIRMED':
      return `مرحباً ${customerName} 👋\n\nتم تأكيد طلبك بنجاح ✅\n🔖 رقم التتبع: *${trackingId}*\n\nتابع شحنتك:\n${trackUrl}\n\n_Dynamic Logistics_`;

    case 'OUT_FOR_DELIVERY':
      return `مرحباً ${customerName} 🛵\n\nطلبك في طريقه إليك الآن!\n🔖 رقم التتبع: *${trackingId}*` +
        (driverName ? `\n👤 السائق: ${driverName}` : '') +
        (driverPhone ? `\n📞 للتواصل: ${driverPhone}` : '') +
        (codAmount && codAmount > 0 ? `\n💰 مبلغ التحصيل: *${codAmount.toLocaleString()} EGP*` : '') +
        `\n\nتابع موقع الشحنة:\n${trackUrl}\n\n_Dynamic Logistics_`;

    case 'DELIVERED':
      return `مرحباً ${customerName} 🎉\n\nتم توصيل طلبك بنجاح!\n🔖 رقم التتبع: *${trackingId}*\n\nشكراً لثقتك بـ *Dynamic Logistics* ❤️\nنتطلع لخدمتك مرة أخرى!`;

    case 'FAILED':
      return `مرحباً ${customerName} ⚠️\n\nتعذر توصيل طلبك (${trackingId}) اليوم.\nسيتواصل معك فريقنا قريباً لإعادة الجدولة.\n\nللاستفسار:\n${trackUrl}\n\n_Dynamic Logistics_`;

    case 'RETURN_REQUESTED':
      return `مرحباً ${customerName}\n\nطلبك (${trackingId}) قيد الإرجاع.\nللاستفسار تواصل معنا.\n\n_Dynamic Logistics_`;

    default:
      return null;
  }
}
