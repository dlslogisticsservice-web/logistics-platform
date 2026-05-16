"use client";
import { usePathname } from "next/navigation";
import { LogOut, Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslation } from "@/components/I18nContext";
import { useState, useEffect } from "react";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { setTheme, resolvedTheme } = useTheme();
  const { language, setLanguage } = useTranslation();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const handleLogout = async () => {
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    window.location.assign("/login");
  };

  if (!mounted) return null;

  const isDark = resolvedTheme === "dark";
  const isAr   = language === "ar";

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const NAV = [
    {
      labelAr: "العمليات", labelEn: "Operations",
      items: [
        { href: "/admin",                     labelAr: "لوحة التحكم",    labelEn: "Dashboard"          },
        { href: "/admin/analytics",           labelAr: "تحليلات متقدمة", labelEn: "Analytics"          },
        { href: "/admin/orders",              labelAr: "حالة الطلبات",   labelEn: "Order Status"       },
        { href: "/admin/failed-orders",       labelAr: "التوصيل الفاشل", labelEn: "Failed Deliveries"  },
        { href: "/admin/tracking",            labelAr: "التتبع",          labelEn: "Tracking"           },
        { href: "/admin/drivers",             labelAr: "المندوبين",       labelEn: "Drivers"            },
        { href: "/admin/drivers/performance", labelAr: "أداء السائقين",  labelEn: "Driver Performance" },
        { href: "/admin/drivers/config",      labelAr: "رواتب المناديب",  labelEn: "Driver Salaries"    },
        { href: "/admin/dispatch",            labelAr: "التوزيع",         labelEn: "Dispatch"           },
        { href: "/admin/orders/label",        labelAr: "طباعة البوليصة",  labelEn: "Print Label"        },
      ],
    },
    {
      labelAr: "المالية", labelEn: "Finance",
      items: [
        { href: "/admin/finance",       labelAr: "تسويات COD",         labelEn: "COD Settlements"    },
        { href: "/admin/settlements",   labelAr: "سجل التسويات",       labelEn: "Settlement History" },
        { href: "/admin/accounting",    labelAr: "المحاسبة والتسويات", labelEn: "Accounting"         },
        { href: "/admin/subscriptions", labelAr: "الاشتراكات",          labelEn: "Subscriptions"      },
        { href: "/admin/pricing",       labelAr: "أسعار التوصيل",      labelEn: "Delivery Pricing"   },
      ],
    },
    {
      labelAr: "المخازن", labelEn: "Warehouse",
      items: [
        { href: "/admin/warehouse", labelAr: "المستودعات", labelEn: "Warehouses" },
      ],
    },
    {
      labelAr: "المنصة", labelEn: "Platform",
      items: [
        { href: "/admin/merchants", labelAr: "التجار",     labelEn: "Merchants" },
        { href: "/admin/users",     labelAr: "المستخدمين", labelEn: "Users"     },
      ],
    },
  ];

  return (
    <div className="ds-page flex min-h-screen" dir={isAr ? "rtl" : "ltr"}
      style={{ background: "var(--bg)", color: "var(--text)" }}>

      <aside style={{ width: 220, background: "var(--surface-1)", borderInlineEnd: "1px solid var(--border)", position: "sticky", top: 0, height: "100vh", overflowY: "auto", flexShrink: 0, display: "flex", flexDirection: "column", boxShadow: "var(--shadow-lg)" }}>
        <div style={{ padding: "18px 14px 12px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 32, height: 32, background: "linear-gradient(135deg, var(--primary), var(--accent))", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, boxShadow: "0 10px 26px rgba(59,130,246,0.28)" }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>
              </svg>
            </div>
            <div>
              <p style={{ margin: 0, fontWeight: 800, fontSize: 13, color: "var(--text)" }}>
                {isAr ? "لوحة الادمن" : "Admin Panel"}
              </p>
              <p style={{ margin: 0, fontSize: 11, color: "var(--muted)" }}>Dynamic Logistics</p>
            </div>
          </div>
        </div>

        <nav style={{ flex: 1, padding: "8px 8px", overflowY: "auto" }}>
          {NAV.map(section => (
            <div key={section.labelEn} style={{ marginBottom: 16 }}>
              <p style={{ margin: "0 0 4px", padding: "0 8px", fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.12em", color: "var(--muted)" }}>
                {isAr ? section.labelAr : section.labelEn}
              </p>
              {section.items.map(item => {
                const active = isActive(item.href);
                return (
                  <a key={item.href} href={item.href}
                    style={{ display: "flex", alignItems: "center", padding: "9px 10px", borderRadius: 12, marginBottom: 2, textDecoration: "none", fontSize: 13, fontWeight: active ? 700 : 500, background: active ? "linear-gradient(135deg, rgba(37,99,235,0.96), rgba(124,92,255,0.88))" : "rgba(255,255,255,0.02)", color: active ? "#fff" : "var(--text)", border: active ? "1px solid rgba(99,102,241,0.35)" : "1px solid transparent", boxShadow: active ? "0 10px 22px rgba(37,99,235,0.22), 0 0 0 1px rgba(124,92,255,0.18)" : "none", transition: "all 0.16s ease" }}>
                    {isAr ? item.labelAr : item.labelEn}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>

        <div style={{ padding: "10px 8px 14px", borderTop: "1px solid var(--border)" }}>
          <button onClick={handleLogout}
            style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "9px 10px", borderRadius: 12, border: "1px solid var(--border)", background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))", color: "var(--danger)", cursor: "pointer", fontSize: 13, fontWeight: 600, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.02)" }}>
            <LogOut size={14} />
            {isAr ? "تسجيل الخروج" : "Sign Out"}
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, minWidth: 0, background: "var(--bg)", color: "var(--text)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 8, padding: "10px 20px", borderBottom: "1px solid var(--border)", background: "var(--surface-1)", backdropFilter: "blur(12px)", position: "sticky", top: 0, zIndex: 40, boxShadow: "var(--shadow-sm)" }}>
          <button onClick={() => setTheme(isDark ? "light" : "dark")}
            style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))", color: "var(--text)", cursor: "pointer", fontSize: 12, fontWeight: 600, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.02)" }}>
            {isDark ? <Sun size={13} /> : <Moon size={13} />}
            {isDark ? (isAr ? "فاتح" : "Light") : (isAr ? "داكن" : "Dark")}
          </button>
          <button onClick={() => setLanguage(isAr ? "en" : "ar")}
            style={{ padding: "6px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "linear-gradient(180deg, rgba(37,99,235,0.12), rgba(255,255,255,0.02))", color: "var(--text)", cursor: "pointer", fontSize: 12, fontWeight: 700, boxShadow: "0 10px 20px rgba(0,0,0,0.12)" }}>
            {isAr ? "EN" : "AR"}
          </button>
        </div>

        <div className="page-enter" style={{ padding: "20px 24px" }}>
          {children}
        </div>
      </main>
    </div>
  );
}
