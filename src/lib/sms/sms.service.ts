import { logger } from '@/lib/logger';

export type SMSPayload = {
  to: string;
  message: string;
};

// Normalize Egyptian phone to international format
function toE164(phone: string): string {
  const clean = phone.replace(/[\s\-\(\)]/g, '');
  if (clean.startsWith('+2')) return clean;
  if (clean.startsWith('2')) return '+' + clean;
  if (clean.startsWith('0')) return '+2' + clean;
  return '+2' + clean;
}

// Provider: Infobip
async function sendViaInfobip(payload: SMSPayload): Promise<boolean> {
  const baseUrl = process.env.INFOBIP_BASE_URL;
  const apiKey = process.env.INFOBIP_API_KEY;
  const senderId = process.env.SMS_SENDER_ID || 'DLS';

  if (!baseUrl || !apiKey) return false;

  try {
    const res = await fetch(`https://${baseUrl}/sms/2/text/advanced`, {
      method: 'POST',
      headers: {
        Authorization: `App ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        messages: [{
          from: senderId,
          destinations: [{ to: toE164(payload.to) }],
          text: payload.message,
        }],
      }),
    });
    return res.ok;
  } catch (err) {
    logger.warn('Infobip SMS failed', { error: String(err) });
    return false;
  }
}

// Provider: Twilio
async function sendViaTwilio(payload: SMSPayload): Promise<boolean> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;

  if (!accountSid || !authToken || !from) return false;

  try {
    const credentials = Buffer.from(`${accountSid}:${authToken}`).toString('base64');
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          To: toE164(payload.to),
          From: from,
          Body: payload.message,
        }).toString(),
      }
    );
    return res.ok;
  } catch (err) {
    logger.warn('Twilio SMS failed', { error: String(err) });
    return false;
  }
}

// Main send function
export async function sendSMS(payload: SMSPayload): Promise<void> {
  if (!payload.to || !payload.message) return;

  const sent =
    (await sendViaInfobip(payload)) ||
    (await sendViaTwilio(payload));

  if (sent) {
    logger.info('SMS sent', { to: payload.to });
  } else {
    // Development fallback log when no provider credentials are configured.
    console.log('\n📱 SMS (dev mode)');
    console.log('  To:', toE164(payload.to));
    console.log('  Message:', payload.message);
    console.log('  (Set INFOBIP_API_KEY or TWILIO_ACCOUNT_SID in .env to send real SMS)\n');
  }
}

// Order status SMS templates
export function getOrderSMSMessage(params: {
  status: string;
  customerName: string;
  trackingId: string;
  driverName?: string;
  driverPhone?: string;
}): string | null {
  const { status, customerName, trackingId, driverName, driverPhone } = params;

  switch (status) {
    case 'OUT_FOR_DELIVERY':
      return `عزيزي ${customerName}، طردك (${trackingId}) في طريقه إليك الآن` +
        (driverName ? `\nالسائق: ${driverName}` : '') +
        (driverPhone ? `\nللتواصل: ${driverPhone}` : '') +
        '\nDynamic Logistics';

    case 'DELIVERED':
      return `عزيزي ${customerName}، تم توصيل طردك (${trackingId}) بنجاح ✅\nشكراً لثقتك بـ Dynamic Logistics`;

    case 'FAILED':
      return `عزيزي ${customerName}، تعذر توصيل طردك (${trackingId}) اليوم.\nسيتواصل معك فريقنا لإعادة الجدولة.\nDynamic Logistics`;

    case 'RETURN_REQUESTED':
      return `عزيزي ${customerName}، طردك (${trackingId}) قيد الإرجاع.\nللاستفسار تواصل معنا.\nDynamic Logistics`;

    default:
      return null;
  }
}
