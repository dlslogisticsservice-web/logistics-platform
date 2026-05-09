import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

function normalizePhone(p: string): string {
  return p
    .replace(/[\s\-]/g, "")
    .replace(/^\+20/, "0")
    .replace(/^20(\d{9})$/, "0$1");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const phone = searchParams.get("phone")?.trim();

    if (!phone) {
      return NextResponse.json({ error: "Phone is required" }, { status: 400 });
    }

    const normalizedInput = normalizePhone(phone);
    console.log("[Merchant Auth] looking for phone:", normalizedInput);

    const allMerchants = await prisma.merchant.findMany({
      select: {
        id: true, name: true, companyName: true,
        contactName: true, phone: true, email: true,
        shippingStatus: true, balance: true,
      },
    });

    const merchant = allMerchants.find(
      (m: any) => normalizePhone(m.phone || "") === normalizedInput
    );

    console.log("[Merchant Auth] found:", merchant?.name || "NOT FOUND");

    if (!merchant) {
      return NextResponse.json({ error: "Merchant not found" }, { status: 404 });
    }

    if ((merchant as any).shippingStatus === "REJECTED") {
      return NextResponse.json(
        { error: "????? ?????. ????? ?? ???????." },
        { status: 403 }
      );
    }

    return NextResponse.json({ merchant });
  } catch (error: any) {
    console.error("[Merchant Auth]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
