"use client";
import { useState, useEffect } from "react";
import { Save, RefreshCw, TrendingUp, DollarSign, Star, ChevronRight } from "lucide-react";

type Driver = { id:string; name:string; phone:string; status:string; vehicleType:string; pricePerOrder:number; bonusRate:number; bonusTarget:number; notes:string|null; isActive:boolean };

export default function DriverConfigPage() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [selected, setSelected] = useState<Driver|null>(null);
  const [form, setForm] = useState({ pricePerOrder:25, bonusRate:0, bonusTarget:0, notes:"", isActive:true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => { fetchDrivers(); }, []);

  async function fetchDrivers() {
    setLoading(true);
    try {
      const r = await fetch("/api/drivers");
      const d = await r.json();
      setDrivers(d.data || d.drivers || []);
    } catch {} finally { setLoading(false); }
  }

  async function selectDriver(driver: Driver) {
    try {
      const r = await fetch("/api/admin/drivers/config?driverId=" + driver.id);
      const d = await r.json();
      const dr = d.driver || driver;
      setSelected(dr);
      setForm({ pricePerOrder: dr.pricePerOrder || 25, bonusRate: dr.bonusRate || 0, bonusTarget: dr.bonusTarget || 0, notes: dr.notes || "", isActive: dr.isActive !== false });
    } catch {
      setSelected(driver);
      setForm({ pricePerOrder: 25, bonusRate: 0, bonusTarget: 0, notes: "", isActive: true });
    }
  }

  async function saveConfig() {
    if (!selected) return;
    setSaving(true); setMsg("");
    try {
      const r = await fetch("/api/admin/drivers/config", { method:"PUT", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ driverId: selected.id, ...form }) });
      const d = await r.json();
      if (r.ok) { setMsg("✅ تم الحفظ بنجاح"); await fetchDrivers(); }
      else setMsg("❌ " + d.error);
    } catch { setMsg("❌ خطأ في الاتصال"); }
    finally { setSaving(false); setTimeout(() => setMsg(""), 4000); }
  }

  const STATUS_COLOR: Record<string,string> = { AVAILABLE:"#10b981", BUSY:"#f59e0b", OFFLINE:"#6b7280", ON_DELIVERY:"#3b82f6" };

  const projectedMonthly = Math.round(form.pricePerOrder * (form.bonusTarget || 20) * (1 + form.bonusRate / 100));

  return (
    <div style={{ maxWidth: 1000, margin: "0 auto" }}>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin:0, fontSize:22, fontWeight:900, color:"var(--text)" }}>إعدادات رواتب المناديب</h1>
        <p style={{ margin:"4px 0 0", color:"var(--muted)", fontSize:13 }}>تحديد سعر الأوردر ونسبة المكافأة لكل سائق</p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns: selected ? "280px 1fr" : "1fr", gap:16 }}>
        {/* Drivers list */}
        <div style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:20, overflow:"hidden" }}>
          <div style={{ padding:"14px 16px", borderBottom:"1px solid var(--border)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <h2 style={{ margin:0, fontSize:14, fontWeight:800, color:"var(--text)" }}>المناديب ({drivers.length})</h2>
            <button onClick={fetchDrivers} style={{ background:"var(--input-bg-alt)", border:"1px solid var(--border)", borderRadius:8, padding:"5px 8px", cursor:"pointer", color:"var(--muted)" }}>
              <RefreshCw size={13} />
            </button>
          </div>
          {loading ? (
            <div style={{ padding:32, textAlign:"center", color:"var(--muted)" }}>جاري التحميل...</div>
          ) : drivers.map(d => (
            <div key={d.id} onClick={() => selectDriver(d)}
              style={{ padding:"12px 16px", borderBottom:"1px solid var(--border)", cursor:"pointer", background: selected?.id===d.id ? "var(--primary)" : "transparent", transition:"all 0.15s" }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <div>
                  <p style={{ margin:0, fontWeight:700, fontSize:13, color: selected?.id===d.id ? "#fff" : "var(--text)" }}>{d.name}</p>
                  <p style={{ margin:"2px 0 0", fontSize:11, color: selected?.id===d.id ? "rgba(255,255,255,0.7)" : "var(--muted)" }}>{d.phone}</p>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:6 }}>
                  <span style={{ background:(STATUS_COLOR[d.status]||"#6b7280")+"25", color:STATUS_COLOR[d.status]||"#6b7280", borderRadius:20, padding:"2px 8px", fontSize:10, fontWeight:700 }}>
                    {d.status==="AVAILABLE"?"متاح":d.status==="BUSY"?"مشغول":"غير متاح"}
                  </span>
                  <ChevronRight size={14} color={selected?.id===d.id?"#fff":"var(--muted)"} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Config form */}
        {selected && (
          <div>
            <div style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:20, padding:20, marginBottom:16 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                <div>
                  <h2 style={{ margin:0, fontSize:18, fontWeight:900, color:"var(--text)" }}>{selected.name}</h2>
                  <p style={{ margin:"2px 0 0", color:"var(--muted)", fontSize:13 }}>{selected.phone} · {selected.vehicleType}</p>
                </div>
                <label style={{ display:"flex", alignItems:"center", gap:8, cursor:"pointer" }}>
                  <span style={{ color:"var(--muted)", fontSize:13 }}>{form.isActive ? "نشط" : "موقوف"}</span>
                  <div onClick={() => setForm(f=>({...f, isActive:!f.isActive}))}
                    style={{ width:44, height:24, borderRadius:12, background:form.isActive?"var(--primary)":"var(--border)", position:"relative", transition:"all 0.2s", cursor:"pointer" }}>
                    <div style={{ position:"absolute", top:2, left:form.isActive?20:2, width:20, height:20, borderRadius:"50%", background:"#fff", transition:"all 0.2s" }} />
                  </div>
                </label>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
                {/* Price per order */}
                <div style={{ gridColumn:"1/-1" }}>
                  <label style={{ display:"block", color:"var(--muted)", fontSize:11, fontWeight:700, marginBottom:6, textTransform:"uppercase", letterSpacing:"0.08em" }}>
                    💰 سعر الأوردر الواحد (EGP)
                  </label>
                  <input type="number" min={0} value={form.pricePerOrder} onChange={e=>setForm(f=>({...f,pricePerOrder:Number(e.target.value)}))}
                    style={{ width:"100%", background:"var(--input-bg-alt)", border:"1px solid var(--border)", borderRadius:12, padding:"13px 16px", color:"var(--text)", fontSize:20, fontWeight:900, outline:"none", boxSizing:"border-box" as const, direction:"ltr" as const }} />
                </div>

                {/* Bonus rate */}
                <div>
                  <label style={{ display:"block", color:"var(--muted)", fontSize:11, fontWeight:700, marginBottom:6, textTransform:"uppercase", letterSpacing:"0.08em" }}>
                    ⭐ نسبة المكافأة (%)
                  </label>
                  <input type="number" min={0} max={100} value={form.bonusRate} onChange={e=>setForm(f=>({...f,bonusRate:Number(e.target.value)}))}
                    style={{ width:"100%", background:"var(--input-bg-alt)", border:"1px solid var(--border)", borderRadius:12, padding:"12px 14px", color:"var(--text)", fontSize:16, fontWeight:700, outline:"none", boxSizing:"border-box" as const, direction:"ltr" as const }} />
                </div>

                {/* Bonus target */}
                <div>
                  <label style={{ display:"block", color:"var(--muted)", fontSize:11, fontWeight:700, marginBottom:6, textTransform:"uppercase", letterSpacing:"0.08em" }}>
                    🎯 هدف الأوردرات الشهري
                  </label>
                  <input type="number" min={0} value={form.bonusTarget} onChange={e=>setForm(f=>({...f,bonusTarget:Number(e.target.value)}))}
                    style={{ width:"100%", background:"var(--input-bg-alt)", border:"1px solid var(--border)", borderRadius:12, padding:"12px 14px", color:"var(--text)", fontSize:16, fontWeight:700, outline:"none", boxSizing:"border-box" as const, direction:"ltr" as const }} />
                </div>

                {/* Notes */}
                <div style={{ gridColumn:"1/-1" }}>
                  <label style={{ display:"block", color:"var(--muted)", fontSize:11, fontWeight:700, marginBottom:6, textTransform:"uppercase", letterSpacing:"0.08em" }}>
                    📝 ملاحظات
                  </label>
                  <input value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="مثال: سائق VIP، منطقة مخصصة..."
                    style={{ width:"100%", background:"var(--input-bg-alt)", border:"1px solid var(--border)", borderRadius:12, padding:"12px 14px", color:"var(--text)", fontSize:14, outline:"none", boxSizing:"border-box" as const }} />
                </div>
              </div>
            </div>

            {/* Salary preview */}
            <div style={{ background:"var(--card)", border:"1px solid var(--border)", borderRadius:20, padding:20, marginBottom:16 }}>
              <h3 style={{ margin:"0 0 16px", fontSize:14, fontWeight:800, color:"var(--text)" }}>📊 معاينة الراتب المتوقع</h3>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12 }}>
                {[
                  { label:"لو وصّل 10 أوردر", orders:10 },
                  { label:"لو وصّل 20 أوردر", orders:20 },
                  { label:`هدف ${form.bonusTarget} أوردر`, orders:form.bonusTarget },
                ].map(s => {
                  const base  = s.orders * form.pricePerOrder;
                  const bonus = Math.round(base * form.bonusRate / 100);
                  const total = base + bonus;
                  return (
                    <div key={s.label} style={{ background:"var(--input-bg-alt)", borderRadius:14, padding:14, textAlign:"center" }}>
                      <p style={{ margin:"0 0 4px", fontSize:11, color:"var(--muted)" }}>{s.label}</p>
                      <p style={{ margin:0, fontSize:20, fontWeight:900, color:"var(--primary)" }}>{total.toLocaleString()}</p>
                      <p style={{ margin:"2px 0 0", fontSize:10, color:"var(--muted)" }}>EGP</p>
                      {form.bonusRate > 0 && <p style={{ margin:"4px 0 0", fontSize:10, color:"#10b981" }}>+ {bonus.toLocaleString()} مكافأة</p>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Message */}
            {msg && (
              <div style={{ background:msg.startsWith("✅")?"#052e16":"#450a0a", border:`1px solid ${msg.startsWith("✅")?"#16a34a":"#991b1b"}`, borderRadius:12, padding:"12px 16px", marginBottom:16, fontWeight:700, color:msg.startsWith("✅")?"#4ade80":"#f87171" }}>
                {msg}
              </div>
            )}

            {/* Save */}
            <button onClick={saveConfig} disabled={saving}
              style={{ width:"100%", background:"var(--primary)", color:"#fff", border:"none", borderRadius:16, padding:"16px 24px", fontWeight:900, fontSize:16, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", gap:8, opacity:saving?0.7:1 }}>
              <Save size={18} />
              {saving ? "جاري الحفظ..." : "حفظ الإعدادات"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
