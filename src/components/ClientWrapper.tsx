'use client';

import { useTranslation } from "./I18nContext";
import { useEffect } from "react";
import { safeFetchJson } from "@/lib/http/safeFetch";
import { logger } from "@/lib/logger";

type ClientWrapperProps = {
  children: React.ReactNode;
};

const dictionary: Record<string, string> = {
  // GENERAL
  "Dashboard": "لوحة التحكم",
  "Orders": "الطلبات",
  "Users": "المستخدمين",
  "Drivers": "المندوبين",
  "Organizations": "الشركات",
  "Tracking": "التتبع",
  "Admin Panel": "لوحة الادمن",

  // DRIVERS
  "Fleet Drivers": "المندوبين",
  "Available": "متاح",
  "Vehicle": "المركبة",
  "Car": "سيارة",
  "Truck": "شاحنة",
  "Motorcycle": "موتوسيكل",
  "Settle Driver": "تسوية الحساب",

  // USERS
  "Users Management": "إدارة المستخدمين",
  "Add User": "إضافة مستخدم",
  "Name": "الاسم",
  "Email": "البريد",
  "Role": "الدور",
  "Organization": "الشركة",

  // EXTRA
  "Payment Ledger": "سجل المدفوعات",
  "Excel": "اكسل",
  "CSV": "ملف CSV"
};

function translatePage(language: string) {
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_TEXT,
    null
  );

  let node: Node | null;
  while ((node = walker.nextNode())) {
    const text = node.nodeValue?.trim();

    if (!text) continue;

    if (language === "ar" && dictionary[text]) {
      node.nodeValue = dictionary[text];
    }
  }
}

export default function ClientWrapper({ children }: ClientWrapperProps) {
  const { language } = useTranslation();

  useEffect(() => {
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = language;

    setTimeout(() => {
      translatePage(language);
    }, 200);
  }, [language]);

  useEffect(() => {
    let mounted = true;

    const applyTenantTheme = async () => {
      const result = await safeFetchJson<{ data?: { brandColor?: string } }>(
        '/api/tenant/theme',
        { cache: 'no-store' },
        {},
        'ClientWrapper.applyTenantTheme'
      );

      const brandColor = result.data?.data?.brandColor;
      if (mounted && typeof brandColor === 'string' && brandColor.trim()) {
        document.documentElement.style.setProperty('--accent', brandColor.trim());
      } else if (!result.ok) {
        logger.warn('Tenant theme unavailable, default accent kept', {
          reason: result.error,
        });
      }
    };

    void applyTenantTheme();

    return () => {
      mounted = false;
    };
  }, []);

  return <>{children}</>;
}