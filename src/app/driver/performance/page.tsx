"use client";
import { useState, useEffect } from "react";

const G = { bg:"#000000", card:"#1C1C1E", card2:"#2C2C2E", border:"#3A3A3C", blue:"#276EF1", green:"#05944F", red:"#E11900", gold:"#F59E0B", text:"#FFFFFF", muted:"#8E8E93" };
const PERIODS = ["اليوم","الأسبوع","الشهر"] as const;
type Period = typeof PERIODS[number];

export default function DriverPerformancePage() {
  const [sess, setSess]         = useState<any>(null);
  const [orders, setOrders]     = useState<any[]>([]);
  const [period, setPeriod]     = useState<Period>("اليوم");
  const [loading, setLoading]   = useState(true);
  const [pricePerOrder, setPPO] = useState(25);
  const [bonusRate, setBR]      = useState(0);
  const [mounted, setMounted]   = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const s = localStorage.getItem("dls_drv");
      if (s) setSess(JSON.parse(s));
      const p = localStorage.getItem("dls_ppo");
      if (p) setPPO(Number(p));
    } catch {}
  }, []);

  useEffect(() => {
    if (!sess) return;
    setLoading(true);
    Promise.all([
      fetch("/api/driver/orders?driverId=" + sess.id).then(r => r.json()),
      fetch("/api/admin/drivers/config?driverId=" + sess.id).then(r => r.json()),
    ]).then(([ordersData, configData]) => {
      setOrders(ordersData.orders || []);
      if (configData?.driver) {
        const cfg = configData.driver;
        if (cfg.pricePerOrder) setPPO(cfg.pricePerOrder);
        if (cfg.bonusRate)     setBR(cfg.bonusRate);
      }
    }).catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [sess]);

  if (!mounted) return null;

  if (!sess) return (
    <div style={{ minHeight:"100dvh", background:G.bg, display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", gap:16 }}>
      <p style={{ color:G.muted, fontSize:16 }}>يرجى تسجيل الدخول أولاً</p>
      <a href="/driver" style={{ background:G.blue, color:"#fff", padding:"10px 24px", borderRadius:12, textDecoration:"none", fontWeight:700 }}>العودة للتطبيق</a>
    </div>
  );

  function filterByPeriod(list: any[]) {
    const now = new Date();
    return list.filter(o => {
      const d = new Date(o.createdAt);
      if (period === "اليوم")    return d.toDateString() === now.toDateString();
      if (period === "الأسبوع") return (now.getTime() - d.getTime()) <= 7 * 86400000;
      if (period === "الشهر")   return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      return true;
    });
  }

  const filtered  = filterByPeriod(orders);
  const delivered = filtered.filter(o => o.status === "DELIVERED");
  const failed    = filtered.filter(o => o.status === "FAILED");
  const active    = filtered.filter(o => !["DELIVERED","FAILED"].includes(o.status));
  const total     = filtered.length;
  const rate      = total > 0 ? Math.round((delivered.length / total) * 100) : 0;

  const baseSalary  = delivered.length * pricePerOrder;
  const bonus       = Math.round(baseSalary * bonusRate / 100);
  const totalSalary = baseSalary + bonus;
  const totalCOD    = delivered.reduce((s:number, o:any) => s + (o.codAmount || 0), 0);

  const today       = new Date();
  const dayOfMonth  = today.getDate();
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const monthDone   = orders.filter(o => { const d = new Date(o.createdAt); return d.getMonth() === today.getMonth() && o.status === "DELIVERED"; }).length;
  const dailyAvg    = dayOfMonth > 0 ? monthDone / dayOfMonth : 0;
  const projected   = Math.round(dailyAvg * daysInMonth * pricePerOrder);

  const scoreLabel = rate >= 90 ? "ممتاز 🌟" : rate >= 75 ? "جيد جداً ✅" : rate >= 60 ? "جيد 👍" : "يحتاج تحسين ⚠️";
  const scoreColor = rate >= 90 ? G.green : rate >= 75 ? G.blue : rate >= 60 ? G.gold : G.red;

  const B = { border:"none", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer" } as React.CSSProperties;

  return (
    <div style={{ minHeight:"100dvh", background:G.bg, color:G.text, fontFamily:"-apple-system,sans-serif", direction:"rtl", paddingBottom:40 }}>
      <div style={{ background:G.card, padding:"14px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", borderBottom:`1px solid ${G.border}`, position:"sticky", top:0, zIndex:50 }}>
        <a href="/driver" style={{ background:G.card2, border:"none", borderRadius:10, padding:"8px 14px", color:G.text, cursor:"pointer", fontWeight:700, fontSize:13, textDecoration:"none" }}>← رجوع</a>
        <h1 style={{ margin:0, fontSize:16, fontWeight:800 }}>إحصائياتي</h1>
        <span style={{ fontSize:13, color:G.muted }}>{sess.name}</span>
      </div>

      <div style={{ padding:16 }}>
        {/* Period */}
        <div style={{ display:"flex", gap:8, marginBottom:20 }}>
          {PERIODS.map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              style={{ ...B, flex:1, background:period===p?G.blue:G.card, color:period===p?"#fff":G.muted, border:`1px solid ${period===p?G.blue:G.border}` }}>
              {p}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign:"center", padding:"40px 0", color:G.muted }}>جاري التحميل...</div>
        ) : (
          <>
            {/* Score */}
            <div style={{ background:G.card, border:`1px solid ${scoreColor}40`, borderRadius:20, padding:20, marginBottom:14, textAlign:"center" }}>
              <p style={{ color:G.muted, fontSize:11, margin:"0 0 6px", fontWeight:700, textTransform:"uppercase" as const }}>تقييم الأداء</p>
              <p style={{ fontSize:28, fontWeight:900, margin:"0 0 12px", color:scoreColor }}>{scoreLabel}</p>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ flex:1, height:8, background:G.border, borderRadius:4, overflow:"hidden" }}>
                  <div style={{ height:"100%", width:`${rate}%`, background:scoreColor, borderRadius:4, transition:"width 0.5s" }} />
                </div>
                <span style={{ color:scoreColor, fontWeight:900, fontSize:20, minWidth:50 }}>{rate}%</span>
              </div>
              <p style={{ color:G.muted, fontSize:11, margin:"6px 0 0" }}>نسبة التسليم الناجح</p>
            </div>

            {/* Stats */}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:14 }}>
              {[
                { label:"تم التوصيل", value:delivered.length, color:G.green },
                { label:"فشل",        value:failed.length,    color:G.red   },
                { label:"نشطة",       value:active.length,    color:G.blue  },
                { label:"إجمالي",     value:total,            color:G.gold  },
              ].map(s => (
                <div key={s.label} style={{ background:s.color+"18", border:`1px solid ${s.color}30`, borderRadius:16, padding:16, textAlign:"center" }}>
                  <p style={{ fontSize:28, fontWeight:900, margin:0, color:s.color }}>{s.value}</p>
                  <p style={{ fontSize:12, color:G.muted, margin:"4px 0 0" }}>{s.label}</p>
                </div>
              ))}
            </div>

            {/* COD */}
            <div style={{ background:G.card, border:`1px solid ${G.border}`, borderRadius:20, padding:18, marginBottom:14 }}>
              <p style={{ color:G.muted, fontSize:11, margin:"0 0 12px", fontWeight:700, textTransform:"uppercase" as const }}>💰 تحصيل COD</p>
              <div style={{ display:"flex", justifyContent:"space-between" }}>
                <span style={{ color:G.muted, fontSize:13 }}>إجمالي المحصّل</span>
                <span style={{ color:G.gold, fontWeight:900, fontSize:20 }}>{totalCOD.toLocaleString()} EGP</span>
              </div>
            </div>

            {/* Salary */}
            <div style={{ background:G.card, border:`1px solid ${G.gold}40`, borderRadius:20, padding:18, marginBottom:14 }}>
              <p style={{ color:G.gold, fontSize:13, margin:"0 0 14px", fontWeight:800 }}>💵 الراتب المتوقع</p>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
                <span style={{ color:G.muted, fontSize:13, minWidth:90 }}>سعر الأوردر</span>
                <input type="number" value={pricePerOrder} onChange={e => { setPPO(Number(e.target.value)); localStorage.setItem("dls_ppo", e.target.value); }}
                  style={{ flex:1, background:G.card2, border:`1px solid ${G.border}`, borderRadius:10, padding:"8px 12px", color:G.text, fontSize:14, outline:"none", direction:"ltr" as const }} />
                <span style={{ color:G.muted, fontSize:12 }}>EGP</span>
              </div>
                <p style={{ color:G.muted, fontSize:10, margin:"4px 0 0", textAlign:"center" }}>يتم تحديده من الإدارة</p>
              <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:16 }}>
                <span style={{ color:G.muted, fontSize:13, minWidth:90 }}>مكافأة %</span>
                <input type="number" value={bonusRate} onChange={e => setBR(Number(e.target.value))} min={0} max={100}
                  style={{ flex:1, background:G.card2, border:`1px solid ${G.border}`, borderRadius:10, padding:"8px 12px", color:G.text, fontSize:14, outline:"none", direction:"ltr" as const }} />
                <span style={{ color:G.muted, fontSize:12 }}>%</span>
              </div>
              <div style={{ background:"#1A1200", borderRadius:14, padding:16 }}>
                {[
                  { label:`${delivered.length} أوردر × ${pricePerOrder} EGP`, value:baseSalary, color:G.text },
                  { label:`مكافأة ${bonusRate}%`, value:bonus, color:G.green },
                ].map(r => (
                  <div key={r.label} style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
                    <span style={{ color:G.muted, fontSize:12 }}>{r.label}</span>
                    <span style={{ color:r.color, fontWeight:700 }}>{r.value.toLocaleString()} EGP</span>
                  </div>
                ))}
                <div style={{ height:1, background:G.border, margin:"10px 0" }} />
                <div style={{ display:"flex", justifyContent:"space-between" }}>
                  <span style={{ color:G.gold, fontWeight:800, fontSize:15 }}>الإجمالي</span>
                  <span style={{ color:G.gold, fontWeight:900, fontSize:22 }}>{totalSalary.toLocaleString()} EGP</span>
                </div>
              </div>

              {period === "اليوم" && (
                <div style={{ background:G.card2, borderRadius:12, padding:14, marginTop:12 }}>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <div>
                      <p style={{ color:G.muted, fontSize:11, margin:"0 0 2px" }}>المتوقع هذا الشهر</p>
                      <p style={{ color:G.blue, fontWeight:900, fontSize:20, margin:0 }}>{projected.toLocaleString()} EGP</p>
                    </div>
                    <div style={{ textAlign:"center" }}>
                      <p style={{ color:G.muted, fontSize:11, margin:"0 0 2px" }}>متوسط يومي</p>
                      <p style={{ color:G.text, fontWeight:700, fontSize:14, margin:0 }}>{Math.round(dailyAvg * pricePerOrder).toLocaleString()} EGP</p>
                    </div>
                  </div>
                  <p style={{ color:G.muted, fontSize:11, margin:"10px 0 0", textAlign:"center", borderTop:`1px solid ${G.border}`, paddingTop:8 }}>
                    ⚠️ هذا المبلغ تقديري وقابل للزيادة أو النقصان حسب الأداء الفعلي
                  </p>
                </div>
              )}
            </div>

            {/* Orders list */}
            <div style={{ background:G.card, border:`1px solid ${G.border}`, borderRadius:20, overflow:"hidden" }}>
              <div style={{ padding:"14px 16px", borderBottom:`1px solid ${G.border}` }}>
                <p style={{ margin:0, fontWeight:800, fontSize:14 }}>الأوردرات ({filtered.length})</p>
              </div>
              {filtered.length === 0 ? (
                <div style={{ padding:32, textAlign:"center", color:G.muted }}>لا توجد أوردرات في هذه الفترة</div>
              ) : filtered.map((o:any) => {
                const col = o.status==="DELIVERED" ? G.green : o.status==="FAILED" ? G.red : G.blue;
                return (
                  <div key={o.id} style={{ padding:"12px 16px", borderBottom:`1px solid ${G.border}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <div>
                      <p style={{ margin:0, fontWeight:700, fontSize:13 }}>{o.customerName}</p>
                      <p style={{ margin:"2px 0 0", fontSize:11, color:G.muted, fontFamily:"monospace" }}>{o.trackingId}</p>
                    </div>
                    <div style={{ textAlign:"center" }}>
                      <span style={{ background:col+"25", color:col, borderRadius:20, padding:"3px 10px", fontSize:11, fontWeight:700, display:"block", marginBottom:4 }}>
                        {o.status==="DELIVERED"?"تم":o.status==="FAILED"?"فشل":"نشط"}
                      </span>
                      {o.codAmount > 0 && <span style={{ color:G.gold, fontSize:12, fontWeight:700 }}>{o.codAmount.toLocaleString()} EGP</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
