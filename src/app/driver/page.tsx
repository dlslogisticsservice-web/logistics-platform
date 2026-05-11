"use client";
import { useState, useEffect, useRef, useCallback } from "react";

type Order = { id:string; trackingId:string; customerName:string; customerPhone:string; deliveryAddress:string; governorate:string; codAmount:number; status:string; notes:string|null };
type GPSStatus = "idle"|"requesting"|"active"|"denied"|"error";
type DriverSession = { id:string; name:string; phone:string; photoUrl?:string };

const GPS_MS = 30_000;
const SL: Record<string,string> = { CREATED:"جديد", CONFIRMED:"مؤكد", ASSIGNED:"معيّن", PICKED_UP:"تم الاستلام", IN_TRANSIT:"في الطريق", OUT_FOR_DELIVERY:"خرج للتوصيل", DELIVERED:"تم التوصيل", FAILED:"فشل" };
const SC: Record<string,string> = { ASSIGNED:"#276EF1", PICKED_UP:"#7356BF", IN_TRANSIT:"#FF6937", OUT_FOR_DELIVERY:"#05944F", DELIVERED:"#05944F", FAILED:"#E11900" };
const NS: Record<string,string> = { ASSIGNED:"PICKED_UP", PICKED_UP:"IN_TRANSIT", IN_TRANSIT:"OUT_FOR_DELIVERY", OUT_FOR_DELIVERY:"DELIVERED" };
const NL: Record<string,string> = { ASSIGNED:"استلمت الطرد", PICKED_UP:"في الطريق", IN_TRANSIT:"خرجت للتوصيل", OUT_FOR_DELIVERY:"تم التوصيل" };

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

  useEffect(() => {
    setMounted(true);
    try {
      const s = localStorage.getItem("dls_driver_session");
      if (s) setSession(JSON.parse(s));
      setDark(localStorage.getItem("dls_theme") !== "light");
    } catch {}
  }, []);

  const sendLoc = useCallback(async (lat:number, lng:number) => {
    if (!session) return;
    try { await fetch("/api/driver/location",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({driverId:session.id,latitude:lat,longitude:lng})}); setLastSent(new Date()); } catch {}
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

  useEffect(() => { if (!session) return; fetchOrders(); startGPS(); return ()=>stopGPS(); }, [session]);

  async function login() {
    if (!phone.trim()) return;
    setLoggingIn(true); setLoginErr("");
    try {
      const r = await fetch("/api/driver/orders?phone="+encodeURIComponent(phone.trim()));
      const d = await r.json();
      if (!r.ok||!d.driver) { setLoginErr("رقم الهاتف غير مسجل."); return; }
      const s:DriverSession = {id:d.driver.id,name:d.driver.name,phone:d.driver.phone};
      setSession(s); localStorage.setItem("dls_driver_session",JSON.stringify(s)); setOrders(d.orders||[]);
    } catch { setLoginErr("خطأ في الاتصال."); }
    finally { setLoggingIn(false); }
  }

  function logout() { stopGPS(); setSession(null); setOrders([]); setSelected(null); localStorage.removeItem("dls_driver_session"); }

  async function fetchOrders() {
    if (!session) return; setLoading(true);
    try {
      const r = await fetch("/api/driver/orders?driverId="+session.id);
      const d = await r.json(); setOrders(d.orders||[]);
      if (selected) { const u=(d.orders||[]).find((o:Order)=>o.id===selected.id); if(u) setSelected(u); }
    } catch {} finally { setLoading(false); }
  }

  async function doUpdate(orderId:string, status:string, reason?:string) {
    setUpdating(true); setMsg("");
    try {
      const r = await fetch("/api/driver/status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,status,driverId:session?.id,failReason:reason})});
      const d = await r.json();
      if (r.ok) { setMsg(status==="DELIVERED"?"🎉 تم التوصيل!":"✅ تم التحديث"); setFailForm(false); setPhotoForm(false); setFailReason(""); await fetchOrders(); if(status==="DELIVERED") setTimeout(()=>setSelected(null),2000); }
      else setMsg("❌ "+(d.message||"حدث خطأ"));
    } catch { setMsg("❌ خطأ في الاتصال"); }
    finally { setUpdating(false); setTimeout(()=>setMsg(""),3500); }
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
    const ns=NS[selected.status],nl=NL[selected.status],col=SC[selected.status]||G.muted;
    return (
      <div style={STY.page}>
        <style>{`@keyframes su{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}} @keyframes spin{to{transform:rotate(360deg)}}`}</style>
        <div style={STY.hdr}>
          <button onClick={()=>{setSelected(null);setFailForm(false);setPhotoForm(false);setMsg("");}} style={{background:G.card2,border:"none",borderRadius:10,padding:"8px 16px",color:G.text,cursor:"pointer",fontWeight:700,fontSize:13}}>← رجوع</button>
          <span style={{fontFamily:"monospace",color:G.blue,fontWeight:700,fontSize:12}}>{selected.trackingId}</span>
          <span style={{background:col+"30",color:col,borderRadius:20,padding:"4px 12px",fontSize:11,fontWeight:700}}>{SL[selected.status]||selected.status}</span>
        </div>
        <div style={{padding:16,animation:"su 0.3s ease both"}}>
          <div style={STY.card}>
            <p style={{color:G.muted,fontSize:11,margin:"0 0 4px",fontWeight:700,textTransform:"uppercase" as const}}>العميل</p>
            <p style={{fontSize:20,fontWeight:800,margin:"0 0 14px"}}>{selected.customerName}</p>
            <a href={`tel:${selected.customerPhone}`} style={{display:"flex",alignItems:"center",gap:8,background:"#05944F20",border:"1px solid #05944F40",borderRadius:12,padding:"12px 16px",color:"#34D399",textDecoration:"none",fontWeight:700,marginBottom:10,justifyContent:"center"}}>
              📞 {selected.customerPhone}
            </a>
            <a href={`https://maps.google.com/?q=${encodeURIComponent(selected.deliveryAddress)}`} target="_blank" rel="noopener noreferrer" style={{display:"flex",alignItems:"center",gap:8,background:`${G.blue}20`,border:`1px solid ${G.blue}40`,borderRadius:12,padding:"12px 16px",color:"#60A5FA",textDecoration:"none",fontWeight:700,justifyContent:"center"}}>
              📍 افتح في الخريطة
            </a>
            <p style={{color:G.muted,fontSize:13,margin:"10px 0 0",textAlign:"center"}}>{selected.deliveryAddress}</p>
          </div>
          {selected.codAmount>0&&<div style={{...STY.card,background:"#1A1200",borderColor:"#F59E0B40"}}><p style={{color:"#F59E0B",fontSize:12,margin:"0 0 4px",fontWeight:700}}>💰 مبلغ التحصيل</p><p style={{fontSize:32,fontWeight:900,color:"#FCD34D",margin:0}}>{selected.codAmount.toLocaleString()} <span style={{fontSize:16}}>EGP</span></p></div>}
          {selected.notes&&<div style={{...STY.card,background:`${G.blue}10`,borderColor:`${G.blue}30`}}><p style={{color:"#93C5FD",fontSize:13,margin:"0 0 4px",fontWeight:700}}>📝 ملاحظات</p><p style={{margin:0,fontSize:14}}>{selected.notes}</p></div>}
          {msg&&<div style={{background:msg.startsWith("❌")?"#2D0A0A":"#062314",border:`1px solid ${msg.startsWith("❌")?G.red:G.green}`,borderRadius:14,padding:"12px 16px",marginBottom:12,textAlign:"center",fontWeight:700,color:msg.startsWith("❌")?"#FCA5A5":"#6EE7B7"}}>{msg}</div>}
          {ns==="DELIVERED"&&!photoForm?(<button onClick={()=>setPhotoForm(true)} style={{...STY.btn,background:G.green,color:"#fff",marginBottom:12}}>✅ تأكيد التوصيل</button>)
          :photoForm?(
            <div style={STY.card}>
              <p style={{color:"#34D399",fontWeight:800,margin:"0 0 12px"}}>📸 تأكيد التوصيل</p>
              <button onClick={()=>fileRef.current?.click()} style={{...STY.btn,background:photo?"#062314":G.card2,color:photo?"#34D399":G.muted,border:`1px solid ${photo?G.green:G.border}`,marginBottom:10,fontSize:14}}>
                {photo?"✅ تم التقاط الصورة":"📷 التقاط صورة (اختياري)"}
              </button>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{display:"none"}} onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>setPhoto(ev.target?.result as string);r.readAsDataURL(f);}} />
              {photo&&<img src={photo} alt="proof" style={{width:"100%",borderRadius:12,marginBottom:10,maxHeight:200,objectFit:"cover"}} />}
              <div style={{display:"flex",gap:8,marginTop:8}}>
                <button onClick={async()=>{if(photo){await fetch("/api/driver/proof",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:selected.id,driverId:session?.id,photoBase64:photo})});}doUpdate(selected.id,"DELIVERED");}} disabled={updating} style={{...STY.btn,background:G.green,color:"#fff",flex:1,padding:"12px",opacity:updating?0.6:1}}>{updating?"...":"✅ تأكيد"}</button>
                <button onClick={()=>setPhotoForm(false)} style={{...STY.btn,background:G.card2,color:G.muted,flex:1,padding:"12px"}}>إلغاء</button>
              </div>
            </div>
          ):ns&&nl?(<button onClick={()=>doUpdate(selected.id,ns)} disabled={updating} style={{...STY.btn,background:G.blue,color:"#fff",marginBottom:12,opacity:updating?0.6:1}}>{updating?"⏳ جاري...":nl}</button>):null}
          {selected.status==="OUT_FOR_DELIVERY"&&!photoForm&&(!failForm?(
            <button onClick={()=>setFailForm(true)} style={{...STY.btn,background:"#2D0A0A",color:"#FCA5A5",border:`1px solid ${G.red}50`}}>❌ فشل التوصيل</button>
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
  const active = orders.filter(o=>!["DELIVERED","FAILED","RETURNED_TO_MERCHANT"].includes(o.status));
  const done   = orders.filter(o=> ["DELIVERED","FAILED"].includes(o.status));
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

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:18}}>
          {[{label:"نشطة",value:active.length,color:G.blue},{label:"تم",value:done.filter(o=>o.status==="DELIVERED").length,color:G.green},{label:"فشل",value:done.filter(o=>o.status==="FAILED").length,color:G.red}].map(s=>(
            <div key={s.label} style={{background:s.color+"18",border:`1px solid ${s.color}30`,borderRadius:16,padding:"14px 10px",textAlign:"center"}}>
              <p style={{fontSize:28,fontWeight:900,margin:0,color:s.color}}>{s.value}</p>
              <p style={{fontSize:11,color:G.muted,margin:"3px 0 0"}}>{s.label}</p>
            </div>
          ))}
        </div>

        <button onClick={fetchOrders} disabled={loading} style={{...STY.btn,background:G.card,color:G.muted,border:`1px solid ${G.border}`,padding:"11px",marginBottom:16,fontSize:13,opacity:loading?0.6:1}}>
          {loading?<><span style={{width:14,height:14,border:"2px solid currentColor",borderTopColor:"transparent",borderRadius:"50%",display:"inline-block",animation:"spin 0.6s linear infinite"}}/> جاري...</>:"🔄 تحديث الأوردرات"}
        </button>

        {active.length===0?(
          <div style={{textAlign:"center",padding:"48px 20px",color:G.muted}}>
            <div style={{fontSize:52,marginBottom:12,opacity:.35}}>📭</div>
            <p style={{fontSize:16,fontWeight:700,color:G.text}}>لا توجد أوردرات نشطة</p>
            <p style={{fontSize:13}}>ستظهر الأوردرات المعيّنة لك هنا</p>
          </div>
        ):active.map((o,i)=>{
          const col=SC[o.status]||G.muted;
          return (
            <div key={o.id} onClick={()=>setSelected(o)} style={{background:G.card,border:`1px solid ${G.border}`,borderRadius:18,padding:16,marginBottom:10,cursor:"pointer",borderRight:`4px solid ${col}`,animation:`su 0.3s ease ${i*0.05}s both`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                <span style={{fontWeight:800,fontSize:15}}>{o.customerName}</span>
                <span style={{background:col+"25",color:col,borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:700}}>{SL[o.status]||o.status}</span>
              </div>
              <p style={{color:G.muted,fontSize:13,margin:"0 0 8px"}}>📍 {o.deliveryAddress}</p>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:11,color:G.muted,fontFamily:"monospace"}}>{o.trackingId}</span>
                {o.codAmount>0&&<span style={{color:"#F59E0B",fontWeight:800,fontSize:14}}>💰 {o.codAmount.toLocaleString()} EGP</span>}
              </div>
              {NL[o.status]&&<div style={{marginTop:10,background:`${G.blue}15`,borderRadius:10,padding:"8px 12px",color:"#93C5FD",fontSize:13,fontWeight:600,textAlign:"center"}}>اضغط: {NL[o.status]}</div>}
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
