"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { getAffectedOrderIds, publishWorkflowSync, subscribeWorkflowSync } from "@/lib/runtime-sync";
import { getAllowedNextStatuses, isTerminalShipmentStatus, normalizeShipmentStatus } from "@/lib/orders/status";

type Order = { id:string; trackingId:string; customerName:string; customerPhone:string; deliveryAddress:string; governorate:string; codAmount:number; status:string; notes:string|null };
type GPSStatus = "idle"|"requesting"|"active"|"denied"|"error";
type DriverSession = { id:string; name:string; phone:string; photoUrl?:string };

const GPS_MS = 30_000;
const SL: Record<string,string> = { CREATED:"جديد", CONFIRMED:"مؤكد", ASSIGNED:"معيّن", HANDED_TO_DRIVER:"سُلِّم للسائق", PICKUP_CONFIRMED:"تم تأكيد الاستلام", PICKED_UP:"تم الاستلام", IN_TRANSIT:"في الطريق", OUT_FOR_DELIVERY:"خرج للتوصيل", DELIVERED:"تم التوصيل", FAILED:"فشل", FAILED_DELIVERY:"فشل التوصيل", DELIVERY_REJECTED:"رُفض التوصيل" };
const SC: Record<string,string> = { ASSIGNED:"#276EF1", HANDED_TO_DRIVER:"#276EF1", PICKUP_CONFIRMED:"#7356BF", PICKED_UP:"#7356BF", IN_TRANSIT:"#6366F1", OUT_FOR_DELIVERY:"#05944F", DELIVERED:"#05944F", FAILED:"#E11900", FAILED_DELIVERY:"#E11900", DELIVERY_REJECTED:"#E11900" };
const NL: Record<string,string> = { ASSIGNED:"استلمت الطرد", HANDED_TO_DRIVER:"تأكيد استلام الشحنة", PICKUP_CONFIRMED:"خرجت للتوصيل", PICKED_UP:"في الطريق", IN_TRANSIT:"خرجت للتوصيل", OUT_FOR_DELIVERY:"تم التوصيل" };
const STATUS_ICONS: Record<string,string> = { ASSIGNED:"📌", HANDED_TO_DRIVER:"📤", PICKUP_CONFIRMED:"🚚", PICKED_UP:"📦", IN_TRANSIT:"🛣️", OUT_FOR_DELIVERY:"🚨", DELIVERED:"✅", FAILED:"❌", FAILED_DELIVERY:"⚠️", DELIVERY_REJECTED:"⛔" };
const DRIVER_ACTION_PRIORITY = ["PICKUP_CONFIRMED", "PICKED_UP", "IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"] as const;

const STATUS_STEPS = [
  { id: "PICKED_UP", label: "استلام الشحنة" },
  { id: "IN_TRANSIT", label: "في الطريق" },
  { id: "OUT_FOR_DELIVERY", label: "خرج للتوصيل" },
  { id: "DELIVERED", label: "تم التوصيل" },
];

function getPrimaryDriverNextStatus(status: string): string | null {
  const allowed = getAllowedNextStatuses(normalizeShipmentStatus(status));
  return DRIVER_ACTION_PRIORITY.find((candidate) => allowed.includes(candidate)) || null;
}

function getStatusStepIndex(status: string) {
  return STATUS_STEPS.findIndex((item) => item.id === status);
}

function getStatusProgress(status: string) {
  const index = getStatusStepIndex(status);
  return STATUS_STEPS.map((step, idx) => ({
    ...step,
    active: idx <= index,
    current: idx === index,
  }));
}

function sanitizePhone(phone: string) {
  return phone.replace(/[^0-9+]/g, '');
}

async function copyToClipboard(value: string, callback: (label: string) => void) {
  try {
    await navigator.clipboard.writeText(value);
    callback('✅ تم نسخ العنوان');
  } catch {
    callback('❌ فشل نسخ العنوان');
  }
}

const STEPS = [
  { icon:"📱", title:"مرحباً بك", desc:"تطبيق Dynamic Driver — سريع، موثوق، سهل." },
  { icon:"🔑", title:"تسجيل الدخول", desc:"ادخل برقم هاتفك المسجل لدى الإدارة." },
  { icon:"📍", title:"GPS تلقائي", desc:"يرسل موقعك كل 30 ثانية بمجرد الدخول." },
  { icon:"📦", title:"إدارة الأوردرات", desc:"اضغط على أي أوردر لتحديث حالته." },
  { icon:"✅", title:"تأكيد التوصيل", desc:"التقط صورة كإثبات ثم اضغط تأكيد." },
];

const DARK  = { bg:"#000000", card:"#1C1C1E", card2:"#2C2C2E", border:"#3A3A3C", blue:"#276EF1", green:"#05944F", red:"#E11900", text:"#FFFFFF", muted:"#8E8E93" };
const LIGHT = { bg:"#F2F2F7", card:"#FFFFFF",  card2:"#E5E5EA", border:"#D1D1D6", blue:"#276EF1", green:"#34C759", red:"#FF3B30", text:"#000000", muted:"#6E6E73" };

export default function DriverApp() {
  const [session, setSession] = useState<DriverSession|null>(null);
  const [dark, setDark] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [phone, setPhone] = useState("");
  const [loginErr, setLoginErr] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Order|null>(null);
  const [gps, setGps] = useState<GPSStatus>("idle");
  const [gpsErr, setGpsErr] = useState<string|null>(null);
  const [lastSent, setLastSent] = useState<Date|null>(null);
  const [updating, setUpdating] = useState(false);
  const [msg, setMsg] = useState("");
  const [failForm, setFailForm] = useState(false);
  const [failReason, setFailReason] = useState("");
  const [photo, setPhoto] = useState<string|null>(null);
  const [photoForm, setPhotoForm] = useState(false);
  const [onboarding, setOnboarding] = useState(false);
  const [step, setStep] = useState(0);
  const watchRef = useRef<number|null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval>|null>(null);
  const coordsRef = useRef<{lat:number;lng:number}|null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const mountedRef = useRef(false);
  const ordersAbortRef = useRef<AbortController | null>(null);
  const statusAbortRef = useRef<AbortController | null>(null);
  const loginAbortRef = useRef<AbortController | null>(null);
  const proofAbortRef = useRef<AbortController | null>(null);
  const msgTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deselectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    setMounted(true);
    try {
      const s = localStorage.getItem("dls_driver_session");
      if (s) setSession(JSON.parse(s));
      setDark(localStorage.getItem("dls_theme") !== "light");
      // Restore photo draft from localStorage
      const photoDraft = localStorage.getItem("dls_photo_draft");
      if (photoDraft) setPhoto(photoDraft);
    } catch {}

    return () => {
      mountedRef.current = false;
      ordersAbortRef.current?.abort();
      statusAbortRef.current?.abort();
      loginAbortRef.current?.abort();
      proofAbortRef.current?.abort();
      if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
      if (deselectTimeoutRef.current) clearTimeout(deselectTimeoutRef.current);
    };
  }, []);

  // Persist photo draft to localStorage whenever it changes
  useEffect(() => {
    if (photo) {
      localStorage.setItem("dls_photo_draft", photo);
    } else {
      localStorage.removeItem("dls_photo_draft");
    }
  }, [photo]);

  const sendLoc = useCallback(async (lat:number, lng:number) => {
    if (!session) return;
    try {
      await fetch("/api/driver/location",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({driverId:session.id,latitude:lat,longitude:lng})});
      if (mountedRef.current) {
        setLastSent(new Date());
      }
    } catch {}
  }, [session]);

  const startGPS = useCallback(() => {
    if (!navigator.geolocation) { setGps("error"); setGpsErr("GPS غير متاح"); return; }
    setGps("requesting"); setGpsErr(null);
    watchRef.current = navigator.geolocation.watchPosition(
      p => { coordsRef.current={lat:p.coords.latitude,lng:p.coords.longitude}; setGps("active"); setGpsErr(null); },
      e => { setGps(e.code===1?"denied":"error"); setGpsErr(e.code===1?"فعّل إذن الموقع من الإعدادات":"تعذّر تحديد الموقع"); },
      {enableHighAccuracy:true,maximumAge:10000,timeout:15000}
    );
    timerRef.current = setInterval(()=>{ const c=coordsRef.current; if(c) sendLoc(c.lat,c.lng); },GPS_MS);
  }, [sendLoc]);

  const stopGPS = useCallback(() => {
    if (watchRef.current!==null) navigator.geolocation.clearWatch(watchRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  useEffect(() => {
    if (!session) return;
    void fetchOrders();
    startGPS();
    return ()=>stopGPS();
  }, [session, startGPS, stopGPS]);

  useEffect(() => {
    if (!session) return;

    return subscribeWorkflowSync((event) => {
      const affectedOrderIds = getAffectedOrderIds(event);
      const shouldRefresh = event.driverId === session.id || affectedOrderIds.some((orderId) => orders.some((order) => order.id === orderId));

      if (!shouldRefresh) return;

      void fetchOrders();
    });
  }, [session, orders, fetchOrders]);

  async function login() {
    if (!phone.trim()) return;
    loginAbortRef.current?.abort();
    const controller = new AbortController();
    loginAbortRef.current = controller;
    if (mountedRef.current) {
      setLoggingIn(true);
      setLoginErr("");
    }
    try {
      const r = await fetch("/api/driver/orders?phone="+encodeURIComponent(phone.trim()), { signal: controller.signal });
      const d = await r.json();
      if (!mountedRef.current) return;
      if (!r.ok||!d.driver) { setLoginErr("رقم الهاتف غير مسجل."); return; }
      const s:DriverSession = {id:d.driver.id,name:d.driver.name,phone:d.driver.phone};
      setSession(s); localStorage.setItem("dls_driver_session",JSON.stringify(s)); setOrders(d.orders||[]);
    } catch (error: any) {
      if (error?.name !== 'AbortError' && mountedRef.current) {
        setLoginErr("خطأ في الاتصال.");
      }
    }
    finally { if (mountedRef.current) setLoggingIn(false); }
  }

  function logout() {
    stopGPS();
    ordersAbortRef.current?.abort();
    statusAbortRef.current?.abort();
    loginAbortRef.current?.abort();
    proofAbortRef.current?.abort();
    if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
    if (deselectTimeoutRef.current) clearTimeout(deselectTimeoutRef.current);
    setSession(null); setOrders([]); setSelected(null); setPhoto(null); localStorage.removeItem("dls_driver_session");
  }

  async function fetchOrders() {
    if (!session) return;
    ordersAbortRef.current?.abort();
    const controller = new AbortController();
    ordersAbortRef.current = controller;
    if (mountedRef.current) {
      setLoading(true);
    }
    try {
      const r = await fetch("/api/driver/orders?driverId="+session.id, { signal: controller.signal });
      const d = await r.json();
      if (!mountedRef.current) return;
      setOrders(d.orders||[]);
      if (selected) { const u=(d.orders||[]).find((o:Order)=>o.id===selected.id); if(u) setSelected(u); }
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
    } finally { if (mountedRef.current) setLoading(false); }
  }

  async function doUpdate(orderId:string, status:string, reason?:string) {
    statusAbortRef.current?.abort();
    const controller = new AbortController();
    statusAbortRef.current = controller;
    if (mountedRef.current) {
      setUpdating(true);
      setMsg("");
    }
    try {
      const r = await fetch("/api/driver/status",{method:"POST",signal: controller.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,status,driverId:session?.id,failReason:reason})});
      const d = await r.json();
      if (!mountedRef.current) return;
      if (r.ok) {
        publishWorkflowSync({ source:"driver-status", driverId:session?.id, orderId, status, action:"DRIVER_STATUS" });
        setMsg(status==="DELIVERED"?"🎉 تم التوصيل!":"✅ تم التحديث");
        setFailForm(false); setPhotoForm(false); setFailReason(""); setPhoto(null);
        await fetchOrders();
        if(status==="DELIVERED") {
          if (deselectTimeoutRef.current) clearTimeout(deselectTimeoutRef.current);
          deselectTimeoutRef.current = setTimeout(()=>{
            if (mountedRef.current) {
              setSelected(null);
            }
          },2000);
        }
      }
      else setMsg("❌ "+(d.message||"حدث خطأ"));
    } catch (error: any) {
      if (error?.name !== 'AbortError' && mountedRef.current) {
        setMsg("❌ خطأ في الاتصال");
      }
    }
    finally {
      if (mountedRef.current) {
        setUpdating(false);
        if (msgTimeoutRef.current) clearTimeout(msgTimeoutRef.current);
        msgTimeoutRef.current = setTimeout(()=>{
          if (mountedRef.current) {
            setMsg("");
          }
        },3500);
      }
    }
  }

  if (!mounted) return null;

  const G = dark ? DARK : LIGHT;
  const STY = {
    page: {minHeight:"100dvh",background:G.bg,color:G.text,fontFamily:"'SF Pro Display',-apple-system,'Helvetica Neue',Arial,sans-serif",direction:"rtl" as const},
    hdr:  {background:G.card,padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:`1px solid ${G.border}`,position:"sticky" as const,top:0,zIndex:50},
    card: {background:G.card,border:`1px solid ${G.border}`,borderRadius:18,padding:16,marginBottom:12},
    btn:  {border:"none",borderRadius:14,padding:"15px 20px",fontWeight:700,fontSize:15,cursor:"pointer",width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:8} as React.CSSProperties,
    inp:  {background:G.card2,border:`1px solid ${G.border}`,borderRadius:12,padding:"13px 16px",color:G.text,fontSize:16,width:"100%",boxSizing:"border-box" as const,outline:"none",direction:"ltr" as const},
  };

  /* ONBOARDING */
  if (onboarding) {
    const s = STEPS[step]; const last = step===STEPS.length-1;
    return (
      <div style={{...STY.page,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
        <style>{`@keyframes su{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}`}</style>
        <div style={{width:"100%",maxWidth:360,animation:"su 0.4s ease both"}}>
          <div style={{display:"flex",justifyContent:"center",gap:6,marginBottom:28}}>
            {STEPS.map((_,i)=><div key={i} style={{width:i===step?24:8,height:8,borderRadius:4,background:i===step?G.blue:G.border,transition:"all 0.3s"}} />)}
          </div>
          <div style={{...STY.card,padding:28,textAlign:"center"}}>
            <div style={{fontSize:54,marginBottom:14}}>{s.icon}</div>
            <h2 style={{fontSize:20,fontWeight:800,margin:"0 0 10px"}}>{s.title}</h2>
            <p style={{color:G.muted,fontSize:15,lineHeight:1.6,margin:0}}>{s.desc}</p>
          </div>
          <div style={{display:"flex",gap:10,marginTop:16}}>
            {step>0&&<button onClick={()=>setStep(p=>p-1)} style={{...STY.btn,background:G.card2,color:G.muted,flex:1,padding:"13px"}}>السابق</button>}
            <button onClick={()=>{if(last){localStorage.setItem("dls_onb","1");setOnboarding(false);}else setStep(p=>p+1);}} style={{...STY.btn,background:last?G.green:G.blue,color:"#fff",flex:2}}>
              {last?"ابدأ الاستخدام ←":"التالي →"}
            </button>
          </div>
          {!last&&<button onClick={()=>{localStorage.setItem("dls_onb","1");setOnboarding(false);}} style={{background:"transparent",border:"none",color:G.muted,cursor:"pointer",width:"100%",marginTop:12,fontSize:14,padding:8}}>تخطي</button>}
        </div>
      </div>
    );
  }

  /* LOGIN */
  if (!session) return (
    <div style={{...STY.page,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <style>{`@keyframes su{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}} @keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{width:"100%",maxWidth:360,animation:"su 0.4s ease both"}}>
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{width:72,height:72,background:G.blue,borderRadius:20,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px",boxShadow:`0 12px 36px ${G.blue}50`}}>
            <span style={{fontSize:32}}>🚚</span>
          </div>
          <h1 style={{fontSize:26,fontWeight:900,margin:0,letterSpacing:"-0.02em"}}>Dynamic Driver</h1>
          <p style={{color:G.muted,marginTop:6,fontSize:14}}>بوابة المندوب</p>
        </div>
        <div style={{...STY.card,padding:24}}>
          <label style={{display:"block",color:G.muted,fontSize:12,marginBottom:8,fontWeight:700,textTransform:"uppercase" as const,letterSpacing:"0.08em"}}>رقم الهاتف</label>
          <input type="tel" placeholder="01XXXXXXXXX" value={phone} onChange={e=>setPhone(e.target.value)} onKeyDown={e=>e.key==="Enter"&&login()} style={STY.inp} />
          {loginErr&&<p style={{color:G.red,fontSize:13,marginTop:8}}>{loginErr}</p>}
          <button onClick={login} disabled={loggingIn||!phone.trim()} style={{...STY.btn,background:phone.trim()?G.blue:G.border,color:"#fff",marginTop:16,opacity:loggingIn?0.7:1}}>
            {loggingIn?<span style={{width:18,height:18,border:"2.5px solid #fff",borderTopColor:"transparent",borderRadius:"50%",display:"inline-block",animation:"spin 0.7s linear infinite"}} />:"دخول"}
          </button>
          <button onClick={()=>setOnboarding(true)} style={{background:"transparent",border:"none",color:G.blue,cursor:"pointer",width:"100%",marginTop:12,fontSize:13,padding:8,fontWeight:600}}>كيف أستخدم التطبيق؟</button>
        </div>
      </div>
    </div>
  );

  /* ORDER DETAIL */
  if (selected) {
    const ns = getPrimaryDriverNextStatus(selected.status);
    const nl = NL[selected.status];
    const col = SC[selected.status] || G.muted;
    const progress = getStatusProgress(selected.status);
    const statusIcon = STATUS_ICONS[selected.status] || "•";
    const whatsappPhone = sanitizePhone(selected.customerPhone);

    return (
      <div style={{...STY.page, paddingBottom: 120}}>
        <style>{`@keyframes su{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}} @keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={STY.hdr}>
          <button onClick={()=>{setSelected(null);setFailForm(false);setPhotoForm(false);setPhoto(null);setMsg("");}} style={{background:G.card2,border:"none",borderRadius:14,padding:"10px 16px",color:G.text,cursor:"pointer",fontWeight:700,fontSize:13}}>← رجوع</button>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
            <span style={{fontSize:11,color:G.muted}}>شحنة #{selected.id.slice(0,8)}</span>
            <span style={{fontFamily:"monospace",color:G.blue,fontWeight:800,fontSize:13,letterSpacing:0.5}}>{selected.trackingId}</span>
            <span style={{background:col+"16",color:col,borderRadius:18,padding:"6px 12px",fontSize:12,fontWeight:700,display:"inline-flex",alignItems:"center",gap:6}}>{statusIcon} {SL[selected.status]||selected.status}</span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <span style={{fontSize:12,color:G.muted}}>{selected.customerPhone}</span>
          </div>
        </div>
        <div style={{padding:16,animation:"su 0.3s ease both"}}>
          <div style={{...STY.card,borderLeft:`5px solid ${col}`,padding:18}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,flexWrap:"wrap"}}>
              <div style={{flex:1,minWidth:0}}>
                <p style={{color:G.muted,fontSize:11,margin:"0 0 6px",fontWeight:700,textTransform:"uppercase" as const}}>العميل</p>
                <p style={{fontSize:22,fontWeight:900,margin:"0 0 10px"}}>{selected.customerName}</p>
                <p style={{color:G.muted,fontSize:13,margin:"0 6px 8px",fontWeight:700}}>📍 {selected.governorate || "المنطقة غير محددة"}</p>
                <p style={{color:G.muted,fontSize:14,margin:0,lineHeight:1.75}}>{selected.deliveryAddress}</p>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:10,alignItems:"flex-end"}}>
                <span style={{background:col+"16",color:col,borderRadius:18,padding:"7px 14px",fontSize:12,fontWeight:800,display:"inline-flex",alignItems:"center",gap:6}}>{selected.codAmount>0?"💰 COD":"✅"} {selected.codAmount>0?`${selected.codAmount.toLocaleString()} EGP`:"بدون COD"}</span>
                <span style={{color:G.muted,fontSize:12,whiteSpace:"nowrap"}}>رقم الطلب #{selected.id.slice(0, 8)}</span>
              </div>
            </div>
            <div style={{display:"flex",gap:8,marginTop:18,overflowX:"auto",paddingBottom:2}}>
              {progress.map((step) => (
                <div key={step.id} style={{flex:"1 0 auto",minWidth:110,background:step.active?G.card2:G.bg,borderRadius:14,padding:"12px 14px",border:step.current?`1px solid ${col}`:"1px solid transparent"}}>
                  <p style={{fontSize:12,color:step.active?G.text:G.muted,margin:0,fontWeight:700}}>{step.label}</p>
                  <div style={{height:6,marginTop:8,borderRadius:6,background:step.active?col+"40":G.border}} />
                </div>
              ))}
            </div>
          </div>
          {selected.codAmount > 0 && (
            <div style={{...STY.card,background:"#0f1730",borderColor:"#3B82F640"}}>
              <p style={{color:"#3B82F6",fontSize:12,margin:"0 0 4px",fontWeight:700}}>💰 مبلغ التحصيل</p>
              <p style={{fontSize:32,fontWeight:900,color:"#60A5FA",margin:0}}>{selected.codAmount.toLocaleString()} <span style={{fontSize:16}}>EGP</span></p>
            </div>
          )}

          <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10,marginTop:14}}>
            <a href={`tel:${selected.customerPhone}`} style={{...STY.btn,background:G.card2,color:G.text,fontWeight:700,fontSize:14,padding:"16px",minHeight:52,display:"inline-flex",justifyContent:"center",alignItems:"center",gap:8,borderRadius:16}}>📞 اتصال</a>
            <a href={`https://wa.me/${whatsappPhone}`} target="_blank" rel="noopener noreferrer" style={{...STY.btn,background:"#25D366",color:"#fff",fontWeight:700,fontSize:14,padding:"16px",minHeight:52,display:"inline-flex",justifyContent:"center",alignItems:"center",gap:8,borderRadius:16}}>💬 واتساب</a>
            <button onClick={()=>copyToClipboard(selected.deliveryAddress, setMsg)} style={{...STY.btn,background:G.card2,color:G.text,fontWeight:700,fontSize:14,padding:"16px",minHeight:52,display:"inline-flex",justifyContent:"center",alignItems:"center",gap:8,borderRadius:16}}>📋 نسخ العنوان</button>
            <a href={`https://maps.google.com/?q=${encodeURIComponent(selected.deliveryAddress)}`} target="_blank" rel="noopener noreferrer" style={{...STY.btn,background:G.blue,color:"#fff",fontWeight:700,fontSize:14,padding:"16px",minHeight:52,display:"inline-flex",justifyContent:"center",alignItems:"center",gap:8,borderRadius:16}}>🗺️ افتح الخريطة</a>
          </div>

          {selected.notes && (
            <div style={{...STY.card,background:G.card2,marginTop:14}}>
              <p style={{color:G.muted,fontSize:12,margin:"0 0 8px",fontWeight:700}}>ملاحظات الطلب</p>
              <p style={{margin:0,fontSize:14,lineHeight:1.7}}>{selected.notes}</p>
            </div>
          )}

          {msg && (
            <div style={{background:msg.startsWith("❌")?"#2D0A0A":"#062314",border:`1px solid ${msg.startsWith("❌")?G.red:G.green}`,borderRadius:14,padding:"12px 16px",marginTop:14,textAlign:"center",fontWeight:700,color:msg.startsWith("❌")?"#FCA5A5":"#6EE7B7"}}>{msg}</div>
          )}
          {ns==="DELIVERED"&&!photoForm?(
            <button onClick={()=>setPhotoForm(true)} style={{...STY.btn,background:G.green,color:"#fff",marginBottom:12,padding:"16px",fontSize:15,fontWeight:800,borderRadius:16}}>✅ تأكيد التوصيل</button>
          ) : photoForm ? (
            <div style={STY.card}>
              <p style={{color:"#34D399",fontWeight:800,margin:"0 0 12px"}}>📸 تأكيد التوصيل</p>
              <button onClick={()=>fileRef.current?.click()} style={{...STY.btn,background:photo?"#062314":G.card2,color:photo?"#34D399":G.muted,border:`1px solid ${photo?G.green:G.border}`,marginBottom:10,fontSize:14}}>
                {photo?"✅ تم التقاط الصورة":"📷 التقاط صورة (اختياري)"}
              </button>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{display:"none"}} onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>setPhoto(ev.target?.result as string);r.readAsDataURL(f);}} />
              {photo&&<img src={photo} alt="proof" style={{width:"100%",borderRadius:12,marginBottom:10,maxHeight:200,objectFit:"cover"}} />}
              <div style={{display:"flex",gap:8,marginTop:8}}>
                <button onClick={async()=>{if(photo){try{proofAbortRef.current?.abort();const proofController=new AbortController();proofAbortRef.current=proofController;await fetch("/api/driver/proof",{method:"POST",signal:proofController.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:selected.id,driverId:session?.id,photoBase64:photo})});}catch{}}await doUpdate(selected.id,"DELIVERED");}} disabled={updating} style={{...STY.btn,background:G.green,color:"#fff",flex:1,padding:"12px",opacity:updating?0.6:1}}>{updating?"...":"✅ تأكيد"}</button>
                <button onClick={()=>setPhotoForm(false)} style={{...STY.btn,background:G.card2,color:G.muted,flex:1,padding:"12px"}}>إلغاء</button>
              </div>
            </div>
          ):ns&&nl?(<button onClick={()=>doUpdate(selected.id,ns)} disabled={updating} style={{...STY.btn,background:G.blue,color:"#fff",marginBottom:12,opacity:updating?0.6:1}}>{updating?"⏳ جاري...":nl}</button>):null}
          {selected.status==="OUT_FOR_DELIVERY"&&!photoForm&&(!failForm?(
            <button onClick={()=>setFailForm(true)} style={{...STY.btn,background:"#2D0A0A",color:"#FCA5A5",border:`1px solid ${G.red}50`,padding:"16px",fontSize:15,fontWeight:800,borderRadius:16}}>❌ فشل التوصيل</button>
          ):(
            <div style={STY.card}>
              <p style={{color:"#FCA5A5",fontWeight:800,margin:"0 0 12px"}}>سبب عدم التوصيل</p>
              {["العميل غير متواجد","رفض الاستلام","عنوان غير صحيح","طلب تأجيل"].map(r=>(
                <button key={r} onClick={()=>setFailReason(r)} style={{...STY.btn,background:failReason===r?"#3D1010":G.card2,color:failReason===r?"#FCA5A5":G.muted,border:`1px solid ${failReason===r?G.red:G.border}`,marginBottom:8,fontSize:14,padding:"11px"}}>{r}</button>
              ))}
              <input value={failReason} onChange={e=>setFailReason(e.target.value)} placeholder="أو اكتب سبباً آخر..." style={{...STY.inp,marginTop:4,marginBottom:12}} />
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>{if(failReason)doUpdate(selected.id,"FAILED",failReason);}} disabled={!failReason||updating} style={{...STY.btn,background:G.red,color:"#fff",flex:1,padding:"12px",opacity:(!failReason||updating)?0.5:1}}>تأكيد</button>
                <button onClick={()=>setFailForm(false)} style={{...STY.btn,background:G.card2,color:G.muted,flex:1,padding:"12px"}}>إلغاء</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* DASHBOARD */
  const active = orders.filter(o=>!isTerminalShipmentStatus(o.status));
  const done   = orders.filter(o=> isTerminalShipmentStatus(o.status));
  const gpsOk  = gps==="active";

  return (
    <div style={STY.page}>
      <style>{`@keyframes su{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}} @keyframes spin{to{transform:rotate(360deg)}} @keyframes pr{0%{transform:scale(1);opacity:.8}100%{transform:scale(2.5);opacity:0}}`}</style>
      <div style={STY.hdr}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{position:"relative",cursor:"pointer"}} onClick={()=>photoRef.current?.click()}>
            <div style={{width:44,height:44,borderRadius:"50%",border:`2px solid ${gpsOk?G.green:G.border}`,padding:2,overflow:"hidden",background:G.card2,transition:"border-color 0.3s"}}>
              {session.photoUrl?<img src={session.photoUrl} alt="me" style={{width:"100%",height:"100%",borderRadius:"50%",objectFit:"cover"}} />:<div style={{width:"100%",height:"100%",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:G.blue,fontSize:18}}>👤</div>}
            </div>
            <div style={{position:"absolute",bottom:0,right:0,width:16,height:16,background:G.card,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,border:`1px solid ${G.border}`}}>📷</div>
            <input ref={photoRef} type="file" accept="image/*" capture="user" style={{display:"none"}} onChange={e=>{const f=e.target.files?.[0];if(!f||!session)return;const r=new FileReader();r.onload=ev=>{const u={...session,photoUrl:ev.target?.result as string};setSession(u);localStorage.setItem("dls_driver_session",JSON.stringify(u));};r.readAsDataURL(f);}} />
          </div>
          <div>
            <p style={{margin:0,fontWeight:800,fontSize:15}}>{session.name}</p>
            <div style={{display:"flex",alignItems:"center",gap:5,marginTop:2}}>
              <div style={{position:"relative",width:8,height:8}}>
                <div style={{position:"absolute",inset:0,borderRadius:"50%",background:gpsOk?G.green:G.muted}} />
                {gpsOk&&<div style={{position:"absolute",inset:-3,borderRadius:"50%",border:`2px solid ${G.green}`,animation:"pr 1.5s ease-out infinite",opacity:0}} />}
              </div>
              <span style={{color:gpsOk?G.green:G.muted,fontSize:11,fontWeight:600}}>{gpsOk?`GPS نشط · ${lastSent?lastSent.toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}):""}`:gps==="requesting"?"جاري التفعيل...":"GPS غير نشط"}</span>
            </div>
          </div>
        </div>
        <div style={{display:"flex",gap:8}}>
          <a href="/driver/performance" style={{background:G.card2,border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 12px",color:G.muted,cursor:"pointer",fontSize:12,textDecoration:"none",display:"inline-flex",alignItems:"center"}}>إحصائياتي</a>
          <button onClick={()=>setOnboarding(true)} style={{background:G.card2,border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 12px",color:G.muted,cursor:"pointer",fontSize:12}}>❓</button>
          <button onClick={()=>{const n=!dark;setDark(n);localStorage.setItem("dls_theme",n?"dark":"light");}} style={{background:G.card2,border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 12px",color:G.muted,cursor:"pointer",fontSize:14}}>
            {dark?"☀️":"🌙"}
          </button>
          <button onClick={logout} style={{background:"transparent",border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 12px",color:G.muted,cursor:"pointer",fontSize:12}}>خروج</button>
        </div>
      </div>

      <div style={{padding:16,animation:"su 0.4s ease both"}}>
        {gpsErr&&<div style={{background:"#2D0A0A",border:`1px solid ${G.red}50`,borderRadius:14,padding:"10px 14px",marginBottom:12,fontSize:13,color:"#FCA5A5",display:"flex",alignItems:"center",gap:8}}>⚠️ {gpsErr}<button onClick={startGPS} style={{marginRight:"auto",background:G.red,border:"none",borderRadius:8,padding:"4px 10px",color:"#fff",cursor:"pointer",fontSize:11,fontWeight:700}}>إعادة</button></div>}

        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10,marginBottom:18}}>
          {[{label:"نشطة",value:active.length,color:G.blue},{label:"تم",value:done.filter(o=>o.status==="DELIVERED").length,color:G.green},{label:"فشل",value:done.filter(o=>o.status==="FAILED").length,color:G.red}].map(s=>(
            <div key={s.label} style={{background:s.color+"18",border:`1px solid ${s.color}30`,borderRadius:18,padding:"16px 14px",textAlign:"center",minHeight:108,display:"flex",flexDirection:"column",justifyContent:"center",gap:6}}>
              <p style={{fontSize:28,fontWeight:900,margin:0,color:s.color}}>{s.value}</p>
              <p style={{fontSize:12,color:G.muted,margin:0,letterSpacing:"0.02em"}}>{s.label}</p>
            </div>
          ))}
        </div>

        <button onClick={fetchOrders} disabled={loading} style={{...STY.btn,background:G.card,color:G.muted,border:`1px solid ${G.border}`,padding:"14px",marginBottom:16,fontSize:14,opacity:loading?0.6:1}}>
          {loading?<><span style={{width:14,height:14,border:"2px solid currentColor",borderTopColor:"transparent",borderRadius:"50%",display:"inline-block",animation:"spin 0.6s linear infinite"}}/> جاري...</>:"🔄 تحديث الأوردرات"}
        </button>

        {active.length===0?(
          <div style={{textAlign:"center",padding:"48px 20px",color:G.muted}}>
            <div style={{fontSize:52,marginBottom:12,opacity:.35}}>📭</div>
            <p style={{fontSize:16,fontWeight:700,color:G.text}}>لا توجد أوردرات نشطة</p>
            <p style={{fontSize:13,marginTop:6}}>ستظهر الأوردرات المعيّنة لك هنا. اضغط تحديث للبحث مجدداً.</p>
          </div>
        ):active.map((o,i)=>{
          const col=SC[o.status]||G.muted;
          const urgent = o.status.startsWith("FAILED") || o.status === "DELIVERY_REJECTED";
          return (
            <div key={o.id} onClick={()=>setSelected(o)} style={{background:G.card,border:`1px solid ${urgent?G.red: G.border}`,borderRadius:20,padding:18,marginBottom:12,cursor:"pointer",borderRight:`5px solid ${urgent?G.red:col}`,animation:`su 0.3s ease ${i*0.05}s both`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:10,flexWrap:"wrap"}}>
                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontSize:16,fontWeight:900,margin:0,lineHeight:1.3}}>{o.customerName}</p>
                  <p style={{color:G.muted,fontSize:13,margin:"8px 0 0",overflowWrap:"anywhere"}}>📍 {o.governorate || o.deliveryAddress}</p>
                </div>
                <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6}}>
                  <span style={{background:col+"18",color:urgent?G.red:col,borderRadius:18,padding:"6px 12px",fontSize:11,fontWeight:700,display:"inline-flex",alignItems:"center",gap:6}}>{STATUS_ICONS[o.status]||"•"} {SL[o.status]||o.status}</span>
                  <span style={{fontSize:11,color:G.muted,fontFamily:"monospace"}}>#{i+1}</span>
                </div>
              </div>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,marginTop:14}}>
                <span style={{fontSize:12,color:G.muted,fontFamily:"monospace"}}>{o.trackingId}</span>
                <span style={{background:o.codAmount>0?"#EFF6FF":"transparent",color:o.codAmount>0?"#1D4ED8":G.muted,fontWeight:800,fontSize:13,borderRadius:16,padding:o.codAmount>0?"8px 12px":"0"}}>{o.codAmount>0?`💰 ${o.codAmount.toLocaleString()} EGP`:"بدون COD"}</span>
              </div>
              {NL[o.status]&&(
                <div style={{marginTop:12,background:`${G.blue}15`,borderRadius:14,padding:"10px 12px",color:"#2563EB",fontSize:13,fontWeight:700,textAlign:"center"}}>{STATUS_ICONS[o.status]||"➡️"} اضغط للتحديث</div>
              )}
            </div>
          );
        })}

        {done.length>0&&(
          <details style={{marginTop:8}}>
            <summary style={{color:G.muted,fontSize:13,cursor:"pointer",marginBottom:8,fontWeight:600}}>الأوردرات المكتملة ({done.length})</summary>
            {done.map(o=>(
              <div key={o.id} style={{...STY.card,opacity:.55}}>
                <div style={{display:"flex",justifyContent:"space-between"}}>
                  <span style={{fontWeight:700}}>{o.customerName}</span>
                  <span style={{color:o.status==="DELIVERED"?G.green:"#FCA5A5",fontWeight:700,fontSize:13}}>{SL[o.status]}</span>
                </div>
                <p style={{color:G.muted,fontSize:11,margin:"3px 0 0",fontFamily:"monospace"}}>{o.trackingId}</p>
              </div>
            ))}
          </details>
        )}
      </div>
    </div>
  );
}
