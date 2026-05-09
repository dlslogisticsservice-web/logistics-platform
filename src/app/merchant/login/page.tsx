"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MerchantLogin() {
  const router = useRouter();
  const [phone, setPhone]     = useState("");
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!phone.trim()) return;
    setLoading(true); setError("");
    try {
      const res = await fetch("/api/merchant/auth?phone=" + encodeURIComponent(phone.trim()));
      const data = await res.json();
      if (!res.ok || !data.merchant) { setError(data.error || "رقم الهاتف غير مسجل."); return; }
      localStorage.setItem("dls_merchant_session", JSON.stringify({
        merchantId:   data.merchant.id,
        merchantName: data.merchant.contactName || data.merchant.name,
        companyName:  data.merchant.companyName || data.merchant.name,
        phone:        data.merchant.phone,
      }));
      router.push("/merchant");
    } catch { setError("حدث خطأ. تحقق من الاتصال."); }
    finally { setLoading(false); }
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "Inter, system-ui, sans-serif" }}>
      <style>{`
        @keyframes slideUp { from { opacity: 0; transform: translateY(24px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes ds-spin  { to { transform: rotate(360deg); } }
        @keyframes shimmer  { 0% { background-position: -200% center; } 100% { background-position: 200% center; } }
        .login-card { animation: slideUp 0.5s cubic-bezier(.4,0,.2,1) both; }
        .login-input:focus { border-color: var(--primary) !important; box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary) 20%, transparent) !important; }
        .login-btn:not(:disabled):hover { transform: translateY(-2px); box-shadow: 0 8px 24px color-mix(in srgb, var(--primary) 45%, transparent) !important; }
        .login-btn:not(:disabled):active { transform: translateY(0); }
      `}</style>

      <div className="login-card" style={{ width: "100%", maxWidth: 400 }}>
        {/* Logo area */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ width: 72, height: 72, background: "var(--primary)", borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px", boxShadow: "0 12px 40px color-mix(in srgb, var(--primary) 40%, transparent)" }}>
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
              <rect x="2" y="8" width="22" height="16" rx="2" stroke="white" strokeWidth="2.5"/>
              <path d="M24 14h4l4 4v6h-8V14z" stroke="white" strokeWidth="2.5" strokeLinejoin="round"/>
              <circle cx="8" cy="26" r="3" stroke="white" strokeWidth="2.5"/>
              <circle cx="28" cy="26" r="3" stroke="white" strokeWidth="2.5"/>
            </svg>
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 900, margin: 0, color: "var(--text)", letterSpacing: "-0.02em" }}>Dynamic Logistics</h1>
          <p style={{ color: "var(--muted)", marginTop: 6, fontSize: 14 }}>Merchant Portal</p>
        </div>

        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 24, padding: 28, boxShadow: "var(--shadow-lg)" }}>
          <label style={{ display: "block", color: "var(--muted)", fontSize: 12, marginBottom: 8, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em" }}>
            رقم الهاتف المسجل
          </label>
          <input type="tel" placeholder="01XXXXXXXXX" value={phone}
            onChange={e => setPhone(e.target.value)} onKeyDown={e => e.key === "Enter" && handleLogin()}
            className="login-input"
            style={{ width: "100%", background: "var(--input-bg-alt)", border: "1px solid var(--border)", borderRadius: 14, padding: "13px 16px", color: "var(--text)", fontSize: 16, outline: "none", boxSizing: "border-box", direction: "ltr", transition: "all 0.2s", marginBottom: 8 }} />
          {error && <p style={{ color: "var(--danger)", fontSize: 13, marginBottom: 8 }}>{error}</p>}
          <button onClick={handleLogin} disabled={loading || !phone.trim()}
            className="login-btn"
            style={{ width: "100%", background: phone.trim() ? "var(--primary)" : "var(--border)", color: phone.trim() ? "#fff" : "var(--muted)", border: "none", borderRadius: 14, padding: "14px 20px", fontWeight: 800, fontSize: 15, cursor: phone.trim() ? "pointer" : "not-allowed", transition: "all 0.2s", boxShadow: phone.trim() ? "0 4px 16px color-mix(in srgb, var(--primary) 35%, transparent)" : "none" }}>
            {loading
              ? <span style={{ display: "inline-block", width: 16, height: 16, border: "2.5px solid currentColor", borderTopColor: "transparent", borderRadius: "50%", animation: "ds-spin 0.7s linear infinite", verticalAlign: "middle" }} />
              : "دخول →"
            }
          </button>
          <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 12, marginTop: 16, marginBottom: 0 }}>
            هل أنت Admin <a href="/login" style={{ color: "var(--primary)", fontWeight: 700 }}>Admin Panel</a>
          </p>
        </div>
      </div>
    </div>
  );
}
