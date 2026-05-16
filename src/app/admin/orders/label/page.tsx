"use client";
import { useState, useEffect } from "react";
import { Printer, Search, Package } from "lucide-react";

const TEMPLATES = [
  { id:"1", name:"Classic Navy",   desc:"أزرق كلاسيكي مع QR + Barcode",  color:"#1e1f6e" },
  { id:"2", name:"Dark Modern",    desc:"أسود عصري مع ألوان نيون",         color:"#000000" },
  { id:"3", name:"Courier Style",  desc:"ستايل شحن كلاسيكي أبيض/أسود",   color:"#374151" },
  { id:"4", name:"Fresh Green",    desc:"أخضر حديث وأنيق",                color:"#059669" },
  { id:"5", name:"Indigo Express", desc:"نيلي عصري مع QR كبير",           color:"#4f46e5" },
];

export default function PrintLabelPage() {
  const [search, setSearch]     = useState("");
  const [orders, setOrders]     = useState<any[]>([]);
  const [loading, setLoading]   = useState(false);
  const [searchErr, setSearchErr] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [template, setTemplate] = useState("1");
  const [copies, setCopies]     = useState(1);

  async function searchOrders() {
    const q = search.trim();
    if (!q) return;
    setLoading(true);
    setSearchErr("");
    setSelected(null);
    setHasSearched(true);
    try {
      const r = await fetch(`/api/orders?search=${encodeURIComponent(q)}&limit=10`);
      if (!r.ok) {
        setSearchErr(`خطأ في البحث (${r.status})`);
        setOrders([]);
        return;
      }
      const d = await r.json();
      // API returns { success, data, nextCursor } — support legacy shapes too
      const list: any[] = Array.isArray(d.data) ? d.data
        : Array.isArray(d.orders) ? d.orders
        : [];
      setOrders(list);
      if (list.length === 0) setSearchErr("لا توجد نتائج مطابقة");
    } catch {
      setSearchErr("تعذر الاتصال بالخادم");
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  function handleSelect(o: any) {
    // Ensure the object has the id the label API needs
    if (o?.id) setSelected(o);
  }

  function printLabel(orderId: string) {
    if (!orderId) return;
    for (let i = 0; i < copies; i++) {
      setTimeout(() => {
        window.open(`/api/orders/label?orderId=${encodeURIComponent(orderId)}&template=${template}`, "_blank");
      }, i * 300);
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: "0 auto" }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "var(--text)", display: "flex", alignItems: "center", gap: 10 }}>
          <Printer size={22} color="var(--primary)" /> طباعة بوليصة الشحن
        </h1>
        <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>اختر الأوردر والتصميم ثم اطبع</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* Left: Search + Orders */}
        <div>
          {/* Search */}
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16, marginBottom: 14 }}>
            <label style={{ display: "block", color: "var(--muted)", fontSize: 11, fontWeight: 700, marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.08em" }}>
              بحث بـ Tracking ID أو اسم العميل
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              <input value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === "Enter" && searchOrders()}
                placeholder="TRK-... أو اسم العميل"
                style={{ flex: 1, background: "var(--input-bg-alt)", border: "1px solid var(--border)", borderRadius: 10, padding: "10px 14px", color: "var(--text)", fontSize: 14, outline: "none" }} />
              <button onClick={searchOrders} disabled={loading}
                style={{ background: "var(--primary)", color: "#fff", border: "none", borderRadius: 10, padding: "10px 16px", cursor: "pointer", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                <Search size={15} /> بحث
              </button>
            </div>
          </div>

          {/* Orders list */}
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, overflow: "hidden" }}>
            <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)" }}>
              <p style={{ margin: 0, fontWeight: 700, color: "var(--text)", fontSize: 14 }}>نتائج البحث ({orders.length})</p>
            </div>
            {loading ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>جاري البحث...</div>
            ) : searchErr ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>
                <Package size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
                <p style={{ fontSize: 13 }}>{searchErr}</p>
              </div>
            ) : !hasSearched ? (
              <div style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>
                <Package size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
                <p>ابحث عن أوردر للطباعة</p>
              </div>
            ) : orders.map(o => (
              <div key={o.id} onClick={() => handleSelect(o)}
                style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)", cursor: "pointer", background: selected?.id === o.id ? "var(--primary)" : "transparent", transition: "all 0.15s" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: selected?.id === o.id ? "#fff" : "var(--text)" }}>{o.customerName}</p>
                    <p style={{ margin: "2px 0 0", fontFamily: "monospace", fontSize: 12, color: selected?.id === o.id ? "rgba(255,255,255,0.8)" : "var(--primary)" }}>{o.trackingId}</p>
                    <p style={{ margin: "2px 0 0", fontSize: 11, color: selected?.id === o.id ? "rgba(255,255,255,0.7)" : "var(--muted)" }}>{o.deliveryAddress}</p>
                  </div>
                  {o.codAmount > 0 && (
                    <span style={{ background: selected?.id === o.id ? "rgba(255,255,255,0.2)" : "#2563eb20", color: selected?.id === o.id ? "#93c5fd" : "#3b82f6", borderRadius: 8, padding: "3px 8px", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>
                      {o.codAmount.toLocaleString()} EGP
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Template selector + Print */}
        <div>
          {/* Template selector */}
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16, marginBottom: 14 }}>
            <p style={{ margin: "0 0 12px", fontWeight: 700, color: "var(--text)", fontSize: 14 }}>اختر تصميم البوليصة</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {TEMPLATES.map(t => (
                <div key={t.id} onClick={() => setTemplate(t.id)}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 12, border: `2px solid ${template === t.id ? t.color : "var(--border)"}`, background: template === t.id ? t.color + "15" : "var(--input-bg-alt)", cursor: "pointer", transition: "all 0.15s" }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: t.color, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 14, fontWeight: 900 }}>
                    {t.id}
                  </div>
                  <div>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: "var(--text)" }}>{t.name}</p>
                    <p style={{ margin: 0, fontSize: 11, color: "var(--muted)" }}>{t.desc}</p>
                  </div>
                  {template === t.id && <div style={{ marginRight: "auto", color: t.color, fontWeight: 900 }}>✓</div>}
                </div>
              ))}
            </div>
          </div>

          {/* Copies + Print button */}
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <label style={{ color: "var(--muted)", fontSize: 13, fontWeight: 600 }}>عدد النسخ:</label>
              <input type="number" min={1} max={10} value={copies} onChange={e => setCopies(Number(e.target.value))}
                style={{ width: 70, background: "var(--input-bg-alt)", border: "1px solid var(--border)", borderRadius: 10, padding: "8px 12px", color: "var(--text)", fontSize: 16, fontWeight: 700, outline: "none", textAlign: "center" }} />
            </div>

            {selected ? (
              <div>
                <div style={{ background: "var(--input-bg-alt)", borderRadius: 12, padding: 12, marginBottom: 12 }}>
                  <p style={{ margin: "0 0 4px", color: "var(--muted)", fontSize: 11, fontWeight: 700 }}>الأوردر المحدد</p>
                  <p style={{ margin: 0, fontWeight: 800, color: "var(--text)" }}>{selected.customerName}</p>
                  <p style={{ margin: "2px 0 0", fontFamily: "monospace", color: "var(--primary)", fontSize: 13 }}>{selected.trackingId}</p>
                </div>
                <button onClick={() => printLabel(selected.id)}
                  style={{ width: "100%", background: "var(--primary)", color: "#fff", border: "none", borderRadius: 14, padding: "14px 20px", fontWeight: 900, fontSize: 15, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                  <Printer size={18} /> طباعة {copies > 1 ? `${copies} نسخ` : "البوليصة"}
                </button>
                <button onClick={() => window.open(`/api/orders/label?orderId=${selected.id}&template=${template}`, "_blank")}
                  style={{ width: "100%", background: "transparent", color: "var(--muted)", border: "1px solid var(--border)", borderRadius: 14, padding: "10px 20px", fontWeight: 700, fontSize: 13, cursor: "pointer", marginTop: 8 }}>
                  👁️ معاينة أولاً
                </button>
              </div>
            ) : (
              <div style={{ textAlign: "center", padding: "20px 0", color: "var(--muted)" }}>
                <Printer size={28} style={{ marginBottom: 8, opacity: 0.3 }} />
                <p style={{ fontSize: 13 }}>اختر أوردر من القائمة</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
