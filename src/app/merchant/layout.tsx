"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useTranslation } from "@/components/I18nContext";
import { LayoutDashboard, Package, Upload, FileText, User, LogOut, Menu, X, TrendingUp, Sun, Moon } from "lucide-react";
import DLSWatermark from "@/components/DLSWatermark";

type MerchantSession = { merchantId: string; merchantName: string; companyName: string; phone: string; logoUrl?: string };

const NAV = [
  { href: "/merchant",             label: "Dashboard",   labelAr: "الرئيسية",    icon: LayoutDashboard },
  { href: "/merchant/orders",      label: "My Orders",   labelAr: "أوردراتي",    icon: Package         },
  { href: "/merchant/orders/new",  label: "New Order",   labelAr: "أوردر جديد",  icon: TrendingUp      },
  { href: "/merchant/import",      label: "Bulk Import", labelAr: "رفع Excel",   icon: Upload          },
  { href: "/merchant/settlements", label: "Settlements", labelAr: "التسويات",    icon: FileText        },
  { href: "/merchant/profile",     label: "Profile",     labelAr: "الملف الشخصي", icon: User           },
];

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router   = useRouter();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { language, setLanguage } = useTranslation();
  const [session, setSession]   = useState<MerchantSession | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [checking, setChecking] = useState(true);
  const [mounted, setMounted]   = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const s = localStorage.getItem("dls_merchant_session");
      if (s) setSession(JSON.parse(s));
      else if (pathname !== "/merchant/login") router.push("/merchant/login");
    } catch { router.push("/merchant/login"); }
    finally { setChecking(false); }
  }, [pathname]);

  function logout() {
    localStorage.removeItem("dls_merchant_session");
    router.push("/merchant/login");
  }

  const isAr = language === "ar";
  const isDark = mounted ? resolvedTheme === "dark" : false;
  const t = (en: string, ar: string) => isAr ? ar : en;

  if (checking) return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <div style={{ width: 48, height: 48, border: "3px solid var(--primary)", borderTopColor: "transparent", borderRadius: "50%", animation: "ds-spin 0.7s linear infinite" }} />
        <p style={{ color: "var(--muted)", fontSize: 14 }}>Loading...</p>
      </div>
    </div>
  );

  if (pathname === "/merchant/login") return <>{children}</>;
  if (!session) return null;

  const isActive = (href: string) => href === "/merchant" ? pathname === "/merchant" : pathname.startsWith(href);

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex" }} dir={isAr ? "rtl" : "ltr"}>

      {/* Sidebar desktop */}
      <aside style={{ width: 220, background: "var(--card)", borderRight: isAr ? "none" : "1px solid var(--border)", borderLeft: isAr ? "1px solid var(--border)" : "none", display: "flex", flexDirection: "column", position: "fixed", top: 0, bottom: 0, left: isAr ? "auto" : 0, right: isAr ? 0 : "auto", zIndex: 40, boxShadow: "var(--shadow-sm)" }}
        className="hidden md:flex">

        {/* Logo */}
        <div style={{ padding: "18px 16px 12px", borderBottom: "1px solid var(--border)" }}>
          {session.logoUrl ? (
            <img src={session.logoUrl} alt="logo" style={{ height: 36, objectFit: "contain", marginBottom: 6 }} />
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 38, height: 38, background: "var(--primary)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Package size={18} color="#fff" />
              </div>
              <div>
                <p style={{ margin: 0, fontWeight: 800, fontSize: 13, color: "var(--text)" }}>{session.companyName}</p>
                <p style={{ margin: 0, fontSize: 11, color: "var(--muted)" }}>Merchant Portal</p>
              </div>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: "10px 8px", overflowY: "auto" }}>
          {NAV.map(item => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <a key={item.href} href={item.href}
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, marginBottom: 2, textDecoration: "none", fontWeight: active ? 700 : 500, fontSize: 13, background: active ? "var(--primary)" : "transparent", color: active ? "#fff" : "var(--muted)", transition: "all 0.15s" }}>
                <Icon size={16} />
                {t(item.label, item.labelAr)}
              </a>
            );
          })}
        </nav>

        {/* Bottom controls */}
        <div style={{ padding: "10px 8px", borderTop: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 4 }}>
          {/* Language + Theme row */}
          <div style={{ display: "flex", gap: 4, padding: "0 4px" }}>
            <button onClick={() => setLanguage(isAr ? "en" : "ar")}
              style={{ flex: 1, background: "var(--input-bg-alt)", border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", cursor: "pointer", color: "var(--text)", fontWeight: 700, fontSize: 11, letterSpacing: "0.05em" }}>
              {isAr ? "EN" : "AR"}
            </button>
            <button onClick={() => setTheme(isDark ? "light" : "dark")}
              style={{ flex: 1, background: "var(--input-bg-alt)", border: "1px solid var(--border)", borderRadius: 8, padding: "6px 8px", cursor: "pointer", color: "var(--text)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {isDark ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          </div>
          <button onClick={logout}
            style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "9px 12px", borderRadius: 10, border: "none", background: "transparent", color: "var(--danger)", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
            <LogOut size={15} />
            {t("Logout", "تسجيل الخروج")}
          </button>
        </div>
      </aside>

      {/* Mobile header */}
      <header style={{ position: "fixed", top: 0, left: 0, right: 0, height: 56, background: "var(--card)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", zIndex: 50, boxShadow: "var(--shadow-sm)" }}
        className="flex md:hidden">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ width: 28, height: 28, background: "var(--primary)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Package size={14} color="#fff" />
          </div>
          <span style={{ fontWeight: 800, fontSize: 13, color: "var(--text)" }}>{session.companyName}</span>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <button onClick={() => setLanguage(isAr ? "en" : "ar")}
            style={{ background: "var(--input-bg-alt)", border: "1px solid var(--border)", borderRadius: 6, padding: "4px 8px", cursor: "pointer", color: "var(--text)", fontWeight: 700, fontSize: 10 }}>
            {isAr ? "EN" : "AR"}
          </button>
          <button onClick={() => setTheme(isDark ? "light" : "dark")}
            style={{ background: "var(--input-bg-alt)", border: "1px solid var(--border)", borderRadius: 6, padding: "5px 6px", cursor: "pointer", color: "var(--text)" }}>
            {isDark ? <Sun size={13} /> : <Moon size={13} />}
          </button>
          <button onClick={() => setMenuOpen(o => !o)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text)" }}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </header>

      {/* Mobile menu */}
      {menuOpen && (
        <div style={{ position: "fixed", top: 56, left: 0, right: 0, bottom: 0, background: "var(--card)", zIndex: 45, padding: 16, overflowY: "auto", animation: "slideUp 0.25s ease" }}
          className="flex md:hidden flex-col">
          {NAV.map(item => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", borderRadius: 14, marginBottom: 4, textDecoration: "none", fontWeight: active ? 700 : 500, fontSize: 15, background: active ? "var(--primary)" : "transparent", color: active ? "#fff" : "var(--muted)" }}>
                <Icon size={18} />
                {t(item.label, item.labelAr)}
              </a>
            );
          })}
          <button onClick={logout}
            style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 16px", borderRadius: 14, border: "none", background: "transparent", color: "var(--danger)", cursor: "pointer", fontSize: 15, fontWeight: 600, marginTop: 8 }}>
            <LogOut size={18} />
            {t("Logout", "تسجيل الخروج")}
          </button>
        </div>
      )}

      {/* Main content */}
      <main className="page-enter md:mr-0" style={{ flex: 1, marginLeft: isAr ? 0 : 0, marginRight: isAr ? 0 : 0, paddingTop: 56 }}
        style={{ flex: 1, paddingTop: 56, marginLeft: isAr ? 0 : 220, marginRight: isAr ? 220 : 0 }}>
        {children}
      </main>

      <DLSWatermark />
    </div>
  );
}