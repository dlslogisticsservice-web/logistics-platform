import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import crypto from 'crypto';

export async function POST(request: Request) {
  try {
    const data = await request.json();

    // Fawry Server-to-Server Webhook validation (Example)
    // Validate signature:
    // const hash = crypto.createHash('sha256').update(merchantCode + referenceNumber + merchantRefNumber + paymentAmount + orderStatus + secureKey).digest('hex');
    // if(hash !== data.signature) throw new Error("Invalid Signature");

    const orderStatus = data.orderStatus;
    const fawryReferenceId = data.merchantRefNumber;

    if (orderStatus === 'PAID') {
       // Extend subscription status locally
       await prisma.organization.updateMany({
           where: { fawryReferenceId: fawryReferenceId },
           data: { 
              subscriptionState: 'ACTIVE'
           }
       });
    } else if (orderStatus === 'EXPIRED') {
       await prisma.organization.updateMany({
           where: { fawryReferenceId: fawryReferenceId },
           data: { 
              subscriptionState: 'EXPIRED'
           }
       });
    }

    return NextResponse.json({ success: true, message: 'Fawry IPN Acknowledged' });
  } catch (error) {
    console.error("Fawry IPN Handling Error:", error);
    return NextResponse.json({ success: false, message: 'Fawry Verification Failed' }, { status: 400 });
  }
}
