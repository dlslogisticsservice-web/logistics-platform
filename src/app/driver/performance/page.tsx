"use client";
import { useState, useEffect } from "react";

const DARK  = { bg:"#000000", card:"#1C1C1E", card2:"#2C2C2E", border:"#3A3A3C", blue:"#276EF1", green:"#05944F", red:"#E11900", gold:"#F59E0B", text:"#FFFFFF", muted:"#8E8E93" };
const LIGHT = { bg:"#F2F2F7", card:"#FFFFFF",  card2:"#E5E5EA", border:"#D1D1D6", blue:"#276EF1", green:"#34C759", red:"#FF3B30", gold:"#FF9500", text:"#000000", muted:"#6E6E73" };
const PERIODS = ["Today","Week","Month"] as const;
type Period = typeof PERIODS[number];

function toFiniteNumber(value: unknown, fallback = 0) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function clampPercent(value: unknown) {
  const numeric = Math.round(toFiniteNumber(value, 0));
  return Math.max(0, Math.min(100, numeric));
}

export default function DriverPerformancePage() {
  const [sess, setSess]       = useState<any>(null);
  const [orders, setOrders]   = useState<any[]>([]);
  const [perf, setPerf]       = useState<any>(null);
  const [period, setPeriod]   = useState<Period>("Today");
  const [loading, setLoading] = useState(true);
  const [ppo, setPPO]         = useState(25);
  const [bonus, setBonus]     = useState(0);
  const [dark, setDark]       = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const s = localStorage.getItem("dls_driver_session");
      if (s) setSess(JSON.parse(s));
      const p = localStorage.getItem("dls_ppo");
      if (p) setPPO(Number(p));
      setDark(localStorage.getItem("dls_theme") !== "light");
    } catch {}
  }, []);

  useEffect(() => {
    if (!sess) return;
    setLoading(true);
    Promise.all([
      fetch("/api/driver/orders?driverId=" + sess.id).then(r => r.json()),
      fetch("/api/admin/drivers/config?driverId=" + sess.id).then(r => r.json()).catch(() => ({})),
      fetch("/api/driver/performance?driverId=" + sess.id).then(r => r.json()).catch(() => null),
    ]).then(([od, cd, pd]) => {
      const safeOrders = Array.isArray(od?.orders) ? od.orders : [];
      setOrders(safeOrders);

      const nextPPO = toFiniteNumber(cd?.driver?.pricePerOrder, ppo);
      const nextBonus = toFiniteNumber(cd?.driver?.bonusRate, bonus);
      setPPO(nextPPO > 0 ? nextPPO : ppo);
      setBonus(Math.max(0, nextBonus));

      if (pd && typeof pd === "object") {
        setPerf(pd);
      } else {
        setPerf({
          today: { total: 0, delivered: 0, failed: 0, active: 0, rate: 0, codTotal: 0, salary: 0, fee: 0, bonus: 0 },
          week: { total: 0, delivered: 0, failed: 0, active: 0, rate: 0, codTotal: 0, salary: 0, fee: 0, bonus: 0 },
          month: { total: 0, delivered: 0, failed: 0, active: 0, rate: 0, codTotal: 0, salary: 0, fee: 0, bonus: 0 },
          degraded: true,
        });
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, [sess]);

  if (!mounted) return null;

  const G = dark ? DARK : LIGHT;
  const FONT = "'SF Pro Display',-apple-system,'Helvetica Neue',Arial,sans-serif";
  const B = { border:"none", borderRadius:12, padding:"10px 16px", fontWeight:700, fontSize:14, cursor:"pointer" } as React.CSSProperties;

  function filter(list: any[]) {
    const now = new Date();
    return list.filter(o => {
      const d = new Date(o.createdAt);
      if (period === "Today") return d.toDateString() === now.toDateString();
      if (period === "Week")  return (now.getTime()-d.getTime()) <= 7*86400000;
      return d.getMonth()===now.getMonth() && d.getFullYear()===now.getFullYear();
    });
  }

  const f   = filter(orders);
  const periodKey = period === "Today" ? "today" : period === "Week" ? "week" : "month";
  const perfStats = perf?.[periodKey] || null;

  const deliveredCount = Math.max(0, Math.round(toFiniteNumber(perfStats?.delivered, f.filter(o => o.status === "DELIVERED").length)));
  const failedCount = Math.max(0, Math.round(toFiniteNumber(perfStats?.failed, f.filter(o => o.status === "FAILED").length)));
  const activeCount = Math.max(0, Math.round(toFiniteNumber(perfStats?.active, f.filter(o => !["DELIVERED","FAILED"].includes(o.status)).length)));
  const totalCount = Math.max(0, Math.round(toFiniteNumber(perfStats?.total, f.length)));
  const rate = clampPercent(perfStats?.rate ?? (f.length > 0 ? (deliveredCount / f.length) * 100 : 0));
  const base = Math.max(0, toFiniteNumber(perfStats?.fee, deliveredCount * ppo));
  const bon  = Math.max(0, toFiniteNumber(perfStats?.bonus, Math.round(base * bonus/100)));
  const total = Math.max(0, toFiniteNumber(perfStats?.salary, base + bon));
  const cod  = Math.max(0, toFiniteNumber(perfStats?.codTotal, f.filter(o => o.status === "DELIVERED").reduce((s:number,o:any)=>s+toFiniteNumber(o.codAmount,0),0)));

  const today = new Date();
  const dom = today.getDate();
  const dim = new Date(today.getFullYear(),today.getMonth()+1,0).getDate();
  const mDel = Math.max(0, Math.round(toFiniteNumber(perf?.month?.delivered, orders.filter(o=>{const d=new Date(o.createdAt);return d.getMonth()===today.getMonth()&&o.status==="DELIVERED";}).length)));
  const avg  = dom>0 ? mDel/dom : 0;
  const proj = Math.round(avg*dim*ppo);

  const rColor = rate>=90?G.green:rate>=70?G.gold:G.red;
  const score  = rate>=90?"ممتاز 🌟":rate>=70?"جيد جدا ✅":rate>=50?"جيد 👍":"يحتاج تحسين ⚠️";

  return (
    <div style={{minHeight:"100dvh",background:G.bg,color:G.text,fontFamily:FONT,direction:"rtl",paddingBottom:40,WebkitFontSmoothing:"antialiased" as any}}>
      {/* Header */}
      <div style={{background:G.card,padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:`1px solid ${G.border}`,position:"sticky",top:0,zIndex:50}}>
        <a href="/driver" style={{background:G.card2,border:"none",borderRadius:10,padding:"8px 14px",color:G.text,fontWeight:700,fontSize:13,textDecoration:"none"}}>← رجوع</a>
        <h1 style={{margin:0,fontSize:16,fontWeight:800,color:G.text}}>إحصائياتي</h1>
        <button onClick={()=>{const n=!dark;setDark(n);localStorage.setItem("dls_theme",n?"dark":"light");}} style={{background:G.card2,border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 10px",color:G.muted,cursor:"pointer",fontSize:15}}>{dark?"☀️":"🌙"}</button>
      </div>

      <div style={{padding:16}}>
        {/* Period selector */}
        <div style={{display:"flex",gap:8,marginBottom:20}}>
          {PERIODS.map(p=>(
            <button key={p} onClick={()=>setPeriod(p)}
              style={{...B,flex:1,background:period===p?G.blue:G.card,color:period===p?"#fff":G.muted,border:`1px solid ${period===p?G.blue:G.border}`}}>
              {p==="Today"?"اليوم":p==="Week"?"الأسبوع":"الشهر"}
            </button>
          ))}
        </div>

        {loading ? (
          <div style={{textAlign:"center",padding:"40px 0",color:G.muted}}>جاري التحميل...</div>
        ) : <>
          {/* Score */}
          <div style={{background:G.card,border:`1px solid ${rColor}40`,borderRadius:20,padding:20,marginBottom:14,textAlign:"center"}}>
            <p style={{color:G.muted,fontSize:11,margin:"0 0 6px",fontWeight:700,textTransform:"uppercase" as const}}>تقييم الأداء</p>
            <p style={{fontSize:28,fontWeight:900,margin:"0 0 12px",color:rColor}}>{score}</p>
            <div style={{display:"flex",alignItems:"center",gap:10}}>
              <div style={{flex:1,height:8,background:G.border,borderRadius:4,overflow:"hidden"}}>
                <div style={{height:"100%",width:`${rate}%`,background:rColor,borderRadius:4,transition:"width 0.5s"}} />
              </div>
              <span style={{color:rColor,fontWeight:900,fontSize:20,minWidth:50}}>{rate}%</span>
            </div>
            <p style={{color:G.muted,fontSize:11,margin:"6px 0 0"}}>نسبة التسليم الناجح</p>
          </div>

          {/* Stats grid */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
            {[
                {l:"تم التوصيل",v:deliveredCount,  c:G.green},
                {l:"فشل",       v:failedCount, c:G.red  },
                {l:"نشطة",      v:activeCount,  c:G.blue },
                {l:"إجمالي",    v:totalCount,    c:G.gold },
            ].map(s=>(
              <div key={s.l} style={{background:s.c+"18",border:`1px solid ${s.c}30`,borderRadius:16,padding:16,textAlign:"center"}}>
                <p style={{fontSize:28,fontWeight:900,margin:0,color:s.c}}>{s.v}</p>
                <p style={{fontSize:12,color:G.muted,margin:"4px 0 0"}}>{s.l}</p>
              </div>
            ))}
          </div>

          {/* COD */}
          <div style={{background:G.card,border:`1px solid ${G.border}`,borderRadius:20,padding:18,marginBottom:14}}>
            <p style={{color:G.muted,fontSize:11,margin:"0 0 10px",fontWeight:700,textTransform:"uppercase" as const}}>💰 تحصيل COD</p>
            <div style={{display:"flex",justifyContent:"space-between"}}>
              <span style={{color:G.muted,fontSize:14}}>إجمالي المحصل</span>
              <span style={{color:G.gold,fontWeight:900,fontSize:22}}>{cod.toLocaleString()} EGP</span>
            </div>
          </div>

          {/* Salary */}
          <div style={{background:G.card,border:`1px solid ${G.gold}40`,borderRadius:20,padding:18,marginBottom:14}}>
            <p style={{color:G.gold,fontSize:13,margin:"0 0 14px",fontWeight:800}}>💵 الراتب المتوقع</p>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
              <span style={{color:G.muted,fontSize:13,minWidth:80}}>سعر الأوردر</span>
              <span style={{color:G.text,fontWeight:800,fontSize:16,flex:1,textAlign:"left" as const}}>{ppo} EGP</span>
              <span style={{color:G.muted,fontSize:11}}>من الإدارة</span>
            </div>
            {bonus>0&&<div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
              <span style={{color:G.muted,fontSize:13,minWidth:80}}>مكافأة</span>
              <span style={{color:G.green,fontWeight:800,fontSize:16,flex:1,textAlign:"left" as const}}>{bonus}%</span>
            </div>}
            <div style={{background:dark?"#1A1200":"#FFF8E1",borderRadius:14,padding:16}}>
              {[
                {l:`${deliveredCount} أوردر × ${ppo}`,v:base,c:G.text},
                ...(bon>0?[{l:`مكافأة ${bonus}%`,v:bon,c:G.green}]:[]),
              ].map(r=>(
                <div key={r.l} style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
                  <span style={{color:G.muted,fontSize:12}}>{r.l}</span>
                  <span style={{color:r.c,fontWeight:700}}>{r.v.toLocaleString()} EGP</span>
                </div>
              ))}
              <div style={{height:1,background:G.border,margin:"10px 0"}} />
              <div style={{display:"flex",justifyContent:"space-between"}}>
                <span style={{color:G.gold,fontWeight:800,fontSize:15}}>الإجمالي</span>
                <span style={{color:G.gold,fontWeight:900,fontSize:22}}>{total.toLocaleString()} EGP</span>
              </div>
            </div>
            {period==="Today"&&<div style={{background:G.card2,borderRadius:12,padding:14,marginTop:12}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div><p style={{color:G.muted,fontSize:11,margin:"0 0 2px"}}>المتوقع هذا الشهر</p><p style={{color:G.blue,fontWeight:900,fontSize:18,margin:0}}>{proj.toLocaleString()} EGP</p></div>
                <div style={{textAlign:"center"}}><p style={{color:G.muted,fontSize:10,margin:"0 0 2px"}}>متوسط يومي</p><p style={{color:G.text,fontWeight:700,fontSize:14,margin:0}}>{Math.round(avg*ppo).toLocaleString()} EGP</p></div>
              </div>
              <p style={{color:G.muted,fontSize:10,margin:"10px 0 0",textAlign:"center",borderTop:`1px solid ${G.border}`,paddingTop:8}}>
                ⚠️ هذا المبلغ تقديري وقابل للزيادة أو النقصان
              </p>
            </div>}
          </div>

          {/* Orders list */}
          <div style={{background:G.card,border:`1px solid ${G.border}`,borderRadius:20,overflow:"hidden"}}>
            <div style={{padding:"14px 16px",borderBottom:`1px solid ${G.border}`}}>
              <p style={{margin:0,fontWeight:800,fontSize:14,color:G.text}}>الأوردرات ({f.length})</p>
            </div>
            {f.length===0?<div style={{padding:32,textAlign:"center",color:G.muted}}>لا توجد أوردرات في هذه الفترة</div>
            :f.map((o:any)=>{
              const col=o.status==="DELIVERED"?G.green:o.status==="FAILED"?G.red:G.blue;
              return (
                <div key={o.id} style={{padding:"12px 16px",borderBottom:`1px solid ${G.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <div>
                    <p style={{margin:0,fontWeight:700,fontSize:13,color:G.text}}>{o.customerName}</p>
                    <p style={{margin:"2px 0 0",fontSize:11,color:G.muted,fontFamily:"monospace"}}>{o.trackingId}</p>
                  </div>
                  <div style={{textAlign:"center"}}>
                    <span style={{background:col+"25",color:col,borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:700,display:"block",marginBottom:4}}>
                      {o.status==="DELIVERED"?"تم":o.status==="FAILED"?"فشل":"نشط"}
                    </span>
                    {o.codAmount>0&&<span style={{color:G.gold,fontSize:11,fontWeight:700}}>{o.codAmount.toLocaleString()} EGP</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </>}
      </div>
    </div>
  );
}
