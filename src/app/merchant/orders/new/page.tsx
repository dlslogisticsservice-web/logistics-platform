"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Package, Phone, DollarSign, FileText, CheckCircle, ArrowRight } from "lucide-react";

const GOVS = ["Cairo","Giza","Alexandria","Qalyubia","Gharbia","Dakahlia","Sharqia","Monufia","Beheira","Kafr El-Sheikh","Damietta","Port Said","Ismailia","Suez","Faiyum","Beni Suef","Minya","Asyut","Sohag","Qena","Luxor","Aswan","Red Sea","Matrouh","North Sinai","South Sinai","New Valley"];

export default function MerchantNewOrderPage() {
  const router = useRouter();
  const [merchantId, setMerchantId] = useState("");
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState("");
  const [error, setError]       = useState("");
  const [form, setForm] = useState({ customerName: "", customerPhone: "", deliveryAddress: "", governorate: "Cairo", productName: "", quantity: "1", codAmount: "", notes: "" });

  useEffect(() => {
    try {
      const s = localStorage.getItem("dls_merchant_session");
      if (s) setMerchantId(JSON.parse(s).merchantId);
    } catch {}
  }, []);

  const set = (field: string, val: string) => setForm(prev => ({ ...prev, [field]: val }));

  async function handleSubmit() {
    if (!form.customerName || !form.customerPhone || !form.deliveryAddress) { setError("الاسم والهاتف والعنوان مطلوبة"); return; }
    if (!merchantId) { setError("Session expired. Please login again."); return; }
    setLoading(true); setError(""); setSuccess("");
    try {
      const res = await fetch("/api/merchant/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchantId, customerName: form.customerName, customerPhone: form.customerPhone, deliveryAddress: form.deliveryAddress, governorate: form.governorate, productName: form.productName || "Delivery Item", quantity: Number(form.quantity) || 1, codAmount: Number(form.codAmount) || 0, notes: form.notes }),
      });
      const data = await res.json();
      if (res.ok && data.order) {
        setSuccess(`تم إنشاء الأوردر — ${data.order.trackingId}`);
        setForm({ customerName: "", customerPhone: "", deliveryAddress: "", governorate: "Cairo", productName: "", quantity: "1", codAmount: "", notes: "" });
        setTimeout(() => router.push("/merchant/orders"), 2500);
      } else { setError(data.error || "Failed to create order"); }
    } catch { setError("Connection error. Try again."); }
    finally { setLoading(false); }
  }

  const inp: React.CSSProperties = { width: "100%", background: "var(--background)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px 14px", color: "var(--text)", fontSize: 14, boxSizing: "border-box", outline: "none" };
  const lbl: React.CSSProperties = { display: "block", color: "var(--muted)", fontSize: 12, fontWeight: 700, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" };
  const card: React.CSSProperties = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 20, padding: 20, marginBottom: 16 };

  return (
    <div style={{ padding: 24, maxWidth: 640, margin: "0 auto" }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 20, fontWeight: 900, color: "var(--text)" }}>إنشاء أوردر جديد</h1>
        <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>أدخل بيانات العميل والطلب</p>
      </div>

      {success && (
        <div style={{ background: "#052e16", border: "1px solid #16a34a", borderRadius: 14, padding: "14px 18px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
          <CheckCircle size={18} color="#4ade80" />
          <p style={{ margin: 0, fontWeight: 800, color: "#4ade80" }}>✅ {success}</p>
        </div>
      )}

      {error && (
        <div style={{ background: "#450a0a", border: "1px solid #991b1b", borderRadius: 14, padding: "12px 16px", marginBottom: 16 }}>
          <p style={{ margin: 0, color: "#f87171", fontWeight: 700 }}>❌ {error}</p>
        </div>
      )}

      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
          <Phone size={16} color="var(--primary)" />
          <p style={{ margin: 0, fontWeight: 800, color: "var(--text)", fontSize: 14 }}>بيانات العميل</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div style={{ gridColumn: "1/-1" }}>
            <label style={lbl}>اسم العميل *</label>
            <input value={form.customerName} onChange={e => set("customerName", e.target.value)} placeholder="الاسم الكامل" style={inp} />
          </div>
          <div>
            <label style={lbl}>رقم الهاتف *</label>
            <input value={form.customerPhone} onChange={e => set("customerPhone", e.target.value)} placeholder="01XXXXXXXXX" type="tel" style={{ ...inp, direction: "ltr" }} />
          </div>
          <div>
            <label style={lbl}>المحافظة</label>
            <select value={form.governorate} onChange={e => set("governorate", e.target.value)} style={inp}>
              {GOVS.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
          <div style={{ gridColumn: "1/-1" }}>
            <label style={lbl}>العنوان التفصيلي *</label>
            <input value={form.deliveryAddress} onChange={e => set("deliveryAddress", e.target.value)} placeholder="الشارع، المبنى، الدور..." style={inp} />
          </div>
        </div>
      </div>

      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
          <Package size={16} color="var(--primary)" />
          <p style={{ margin: 0, fontWeight: 800, color: "var(--text)", fontSize: 14 }}>تفاصيل الطلب</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <label style={lbl}>اسم المنتج</label>
            <input value={form.productName} onChange={e => set("productName", e.target.value)} placeholder="مثال: هاتف محمول" style={inp} />
          </div>
          <div>
            <label style={lbl}>الكمية</label>
            <input value={form.quantity} onChange={e => set("quantity", e.target.value)} type="number" min="1" style={inp} />
          </div>
        </div>
      </div>

      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <DollarSign size={16} color="#f59e0b" />
          <p style={{ margin: 0, fontWeight: 800, color: "var(--text)", fontSize: 14 }}>مبلغ التحصيل (COD)</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <input value={form.codAmount} onChange={e => set("codAmount", e.target.value)} type="number" min="0" placeholder="0" style={{ ...inp, fontSize: 22, fontWeight: 900, textAlign: "center", width: 160 }} />
          <span style={{ color: "#f59e0b", fontWeight: 800, fontSize: 18 }}>EGP</span>
        </div>
      </div>

      <div style={card}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <FileText size={16} color="var(--primary)" />
          <p style={{ margin: 0, fontWeight: 800, color: "var(--text)", fontSize: 14 }}>ملاحظات للسائق</p>
        </div>
        <textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={3} placeholder="مثال: اتصل قبل التوصيل..." style={{ ...inp, resize: "none" }} />
      </div>

      <button onClick={handleSubmit} disabled={loading}
        style={{ width: "100%", background: loading ? "var(--border)" : "var(--primary)", color: "#fff", border: "none", borderRadius: 16, padding: "16px 24px", fontWeight: 900, fontSize: 16, cursor: loading ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
        {loading ? "جاري الإنشاء..." : "إنشاء الأوردر"}
      </button>
    </div>
  );
}
