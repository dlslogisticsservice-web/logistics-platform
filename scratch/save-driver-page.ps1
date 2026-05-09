$driverPage = @'
"use client";
import { useState, useEffect, useRef, useCallback } from "react";

type Order = { id:string; trackingId:string; customerName:string; customerPhone:string; deliveryAddress:string; governorate:string; codAmount:number; status:string; notes:string|null };
type GPSStatus = "idle"|"requesting"|"active"|"denied"|"error";
type Session = { id:string; name:string; phone:string; photoUrl?:string };

const GPS_MS = 10_000;
const SL: Record<string,string> = { ASSIGNED:"معين", PICKED_UP:"تم الاستلام", IN_TRANSIT:"في الطريق", OUT_FOR_DELIVERY:"خرج للتوصيل", DELIVERED:"تم التوصيل", FAILED:"فشل" };
const SC: Record<string,string> = { ASSIGNED:"#276EF1", PICKED_UP:"#7356BF", IN_TRANSIT:"#FF6937", OUT_FOR_DELIVERY:"#05944F", DELIVERED:"#05944F", FAILED:"#E11900" };
const NS: Record<string,string> = { ASSIGNED:"PICKED_UP", PICKED_UP:"IN_TRANSIT", IN_TRANSIT:"OUT_FOR_DELIVERY", OUT_FOR_DELIVERY:"DELIVERED" };
const NL: Record<string,string> = { ASSIGNED:"استلمت الطرد", PICKED_UP:"في الطريق", IN_TRANSIT:"خرجت للتوصيل", OUT_FOR_DELIVERY:"تم التوصيل" };
const STEPS = [
  { icon:"📱", title:"مرحبا بك", desc:"تطبيق Dynamic Driver - سريع موثوق سهل." },
  { icon:"🔑", title:"تسجيل الدخول", desc:"ادخل برقم هاتفك المسجل لدى الادارة." },
  { icon:"📍", title:"GPS تلقائي", desc:"يرسل موقعك كل 10 ثوان تلقائيا." },
  { icon:"📦", title:"ادارة الاوردرات", desc:"اضغط على اي اوردر لتحديث حالته." },
  { icon:"✅", title:"تاكيد التوصيل", desc:"التقط صورة كاثبات ثم اضغط تاكيد." },
];
const DARK  = { bg:"#000000", card:"#1C1C1E", card2:"#2C2C2E", border:"#3A3A3C", blue:"#276EF1", green:"#05944F", red:"#E11900", text:"#FFFFFF", muted:"#8E8E93" };
const LIGHT = { bg:"#F2F2F7", card:"#FFFFFF",  card2:"#E5E5EA", border:"#D1D1D6", blue:"#276EF1", green:"#34C759", red:"#FF3B30", text:"#000000", muted:"#6E6E73" };

export default function DriverApp() {
  const [sess, setSess]       = useState<Session|null>(null);
  const [phone, setPhone]     = useState("");
  const [err, setErr]         = useState("");
  const [busy, setBusy]       = useState(false);
  const [orders, setOrders]   = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [sel, setSel]         = useState<Order|null>(null);
  const [gps, setGps]         = useState<GPSStatus>("idle");
  const [gpsErr, setGpsErr]   = useState<string|null>(null);
  const [sent, setSent]       = useState<Date|null>(null);
  const [upd, setUpd]         = useState(false);
  const [msg, setMsg]         = useState("");
  const [fail, setFail]       = useState(false);
  const [reason, setReason]   = useState("");
  const [photo, setPhoto]     = useState<string|null>(null);
  const [photoF, setPhotoF]   = useState(false);
  const [onb, setOnb]         = useState(false);
  const [step, setStep]       = useState(0);
  const [dark, setDark]       = useState(true);
  const [mounted, setMounted] = useState(false);
  const wRef = useRef<number|null>(null);
  const tRef = useRef<ReturnType<typeof setInterval>|null>(null);
  const cRef = useRef<{lat:number;lng:number}|null>(null);
  const fRef = useRef<HTMLInputElement>(null);
  const pRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const s = localStorage.getItem("dls_drv");
      if (s) setSess(JSON.parse(s));
      else if (!localStorage.getItem("dls_onb")) setOnb(true);
      setDark(localStorage.getItem("dls_theme") !== "light");
    } catch {}
  }, []);

  const sendLoc = useCallback(async (lat:number, lng:number) => {
    if (!sess) return;
    try { await fetch("/api/driver/location",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({driverId:sess.id,latitude:lat,longitude:lng})}); setSent(new Date()); } catch {}
  }, [sess]);

  const startGPS = useCallback(() => {
    if (!navigator.geolocation) { setGps("error"); setGpsErr("GPS غير متاح"); return; }
    setGps("requesting"); setGpsErr(null);
    wRef.current = navigator.geolocation.watchPosition(
      p => { cRef.current={lat:p.coords.latitude,lng:p.coords.longitude}; setGps("active"); setGpsErr(null); },
      e => { setGps(e.code===1?"denied":"error"); setGpsErr(e.code===1?"فعل اذن الموقع":"تعذر تحديد الموقع"); },
      {enableHighAccuracy:true,maximumAge:5000,timeout:12000}
    );
    tRef.current = setInterval(()=>{ const c=cRef.current; if(c) sendLoc(c.lat,c.lng); },GPS_MS);
  }, [sendLoc]);

  const stopGPS = useCallback(() => {
    if (wRef.current!==null) navigator.geolocation.clearWatch(wRef.current);
    if (tRef.current) clearInterval(tRef.current);
  }, []);

  useEffect(() => { if (!sess) return; fetchOrders(); startGPS(); return ()=>stopGPS(); }, [sess]);

  async function login() {
    if (!phone.trim()) return;
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/driver/orders?phone="+encodeURIComponent(phone.trim()));
      const d = await r.json();
      if (!r.ok||!d.driver) { setErr("رقم الهاتف غير مسجل."); return; }
      const s:Session={id:d.driver.id,name:d.driver.name,phone:d.driver.phone};
      setSess(s); localStorage.setItem("dls_drv",JSON.stringify(s)); setOrders(d.orders||[]);
    } catch { setErr("خطا في الاتصال."); }
    finally { setBusy(false); }
  }

  function logout() { stopGPS(); setSess(null); setOrders([]); setSel(null); localStorage.removeItem("dls_drv"); }

  async function fetchOrders() {
    if (!sess) return; setLoading(true);
    try {
      const r=await fetch("/api/driver/orders?driverId="+sess.id);
      const d=await r.json(); setOrders(d.orders||[]);
    } catch {} finally { setLoading(false); }
  }

  async function doStatus(orderId:string, status:string, failReason?:string) {
    setUpd(true); setMsg("");
    try {
      const r=await fetch("/api/driver/status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId,status,driverId:sess?.id,failReason})});
      const d=await r.json();
      if(r.ok){setMsg(status==="DELIVERED"?"تم التوصيل":"تم التحديث");setFail(false);setPhotoF(false);setReason("");await fetchOrders();if(status==="DELIVERED")setTimeout(()=>setSel(null),2000);}
      else setMsg("خطا: "+(d.message||"حدث خطا"));
    } catch { setMsg("خطا في الاتصال"); }
    finally { setUpd(false); setTimeout(()=>setMsg(""),3000); }
  }

  function toggleTheme() { const n=!dark; setDark(n); localStorage.setItem("dls_theme",n?"dark":"light"); }

  if (!mounted) return null;

  const G = dark ? DARK : LIGHT;
  const FONT = "'SF Pro Display',-apple-system,'Helvetica Neue',Arial,sans-serif";
  const B = { border:"none",borderRadius:14,padding:"14px 20px",fontWeight:700,fontSize:15,cursor:"pointer",width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:8 } as React.CSSProperties;
  const I = { background:G.card2,border:`1px solid ${G.border}`,borderRadius:12,padding:"13px 16px",color:G.text,fontSize:16,width:"100%",boxSizing:"border-box" as const,outline:"none",direction:"ltr" as const };
  const K = { background:G.card,border:`1px solid ${G.border}`,borderRadius:18,padding:16,marginBottom:12 };
  const P = { minHeight:"100dvh",background:G.bg,color:G.text,fontFamily:FONT,direction:"rtl" as const,WebkitFontSmoothing:"antialiased" as const };
  const H = { background:G.card,padding:"12px 16px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:`1px solid ${G.border}`,position:"sticky" as const,top:0,zIndex:50 };
  const CSS = "@keyframes su{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}} @keyframes sp{to{transform:rotate(360deg)}} @keyframes pr{0%{transform:scale(1);opacity:.8}100%{transform:scale(2.5);opacity:0}}";

  if (onb) {
    const s=STEPS[step]; const last=step===STEPS.length-1;
    return (
      <div style={{...P,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
        <style>{CSS}</style>
        <div style={{width:"100%",maxWidth:360,animation:"su 0.4s ease both"}}>
          <div style={{display:"flex",justifyContent:"center",gap:6,marginBottom:28}}>
            {STEPS.map((_,i)=><div key={i} style={{width:i===step?24:8,height:8,borderRadius:4,background:i===step?G.blue:G.border,transition:"all 0.3s"}} />)}
          </div>
          <div style={{...K,padding:28,textAlign:"center"}}>
            <div style={{fontSize:52,marginBottom:14}}>{s.icon}</div>
            <h2 style={{fontSize:20,fontWeight:800,margin:"0 0 10px",color:G.text}}>{s.title}</h2>
            <p style={{color:G.muted,fontSize:15,lineHeight:1.7,margin:0}}>{s.desc}</p>
          </div>
          <div style={{display:"flex",gap:10,marginTop:16}}>
            {step>0&&<button onClick={()=>setStep(p=>p-1)} style={{...B,background:G.card2,color:G.muted,flex:1,padding:"13px"}}>السابق</button>}
            <button onClick={()=>{if(last){localStorage.setItem("dls_onb","1");setOnb(false);}else setStep(p=>p+1);}} style={{...B,background:last?G.green:G.blue,color:"#fff",flex:2}}>
              {last?"ابدا الاستخدام":"التالي"}
            </button>
          </div>
          {!last&&<button onClick={()=>{localStorage.setItem("dls_onb","1");setOnb(false);}} style={{background:"transparent",border:"none",color:G.muted,cursor:"pointer",width:"100%",marginTop:12,fontSize:14,padding:8}}>تخطي</button>}
        </div>
      </div>
    );
  }

  if (!sess) return (
    <div style={{...P,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <style>{CSS}</style>
      <div style={{width:"100%",maxWidth:360,animation:"su 0.4s ease both"}}>
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{width:72,height:72,background:G.blue,borderRadius:20,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px",boxShadow:`0 12px 36px ${G.blue}50`}}>
            <span style={{fontSize:32}}>🚚</span>
          </div>
          <h1 style={{fontSize:26,fontWeight:900,margin:0,color:G.text}}>Dynamic Driver</h1>
          <p style={{color:G.muted,marginTop:6,fontSize:14}}>بوابة المندوب</p>
        </div>
        <div style={{...K,padding:24}}>
          <label style={{display:"block",color:G.muted,fontSize:12,marginBottom:8,fontWeight:700,textTransform:"uppercase" as const}}>رقم الهاتف</label>
          <input type="tel" placeholder="01XXXXXXXXX" value={phone} onChange={e=>setPhone(e.target.value)} onKeyDown={e=>e.key==="Enter"&&login()} style={I} />
          {err&&<p style={{color:G.red,fontSize:13,marginTop:8}}>{err}</p>}
          <button onClick={login} disabled={busy||!phone.trim()} style={{...B,background:phone.trim()?G.blue:G.border,color:"#fff",marginTop:16,opacity:busy?0.7:1}}>
            {busy?<span style={{width:18,height:18,border:"2.5px solid #fff",borderTopColor:"transparent",borderRadius:"50%",display:"inline-block",animation:"sp 0.7s linear infinite"}} />:"دخول"}
          </button>
          <button onClick={()=>setOnb(true)} style={{background:"transparent",border:"none",color:G.blue,cursor:"pointer",width:"100%",marginTop:12,fontSize:13,padding:8,fontWeight:600}}>كيف استخدم التطبيق</button>
        </div>
        <button onClick={toggleTheme} style={{background:"transparent",border:"none",color:G.muted,cursor:"pointer",width:"100%",marginTop:8,fontSize:22,padding:8}}>{dark?"☀️":"🌙"}</button>
      </div>
    </div>
  );

  if (sel) {
    const ns=NS[sel.status],nl=NL[sel.status],col=SC[sel.status]||G.muted;
    return (
      <div style={P}>
        <style>{CSS}</style>
        <div style={H}>
          <button onClick={()=>{setSel(null);setFail(false);setPhotoF(false);setMsg("");}} style={{background:G.card2,border:"none",borderRadius:10,padding:"8px 16px",color:G.text,cursor:"pointer",fontWeight:700,fontSize:13}}>رجوع</button>
          <span style={{fontFamily:"monospace",color:G.blue,fontWeight:700,fontSize:12}}>{sel.trackingId}</span>
          <span style={{background:col+"30",color:col,borderRadius:20,padding:"4px 12px",fontSize:11,fontWeight:700}}>{SL[sel.status]||sel.status}</span>
        </div>
        <div style={{padding:16,animation:"su 0.3s ease both"}}>
          <div style={K}>
            <p style={{color:G.muted,fontSize:11,margin:"0 0 4px",fontWeight:700,textTransform:"uppercase" as const}}>العميل</p>
            <p style={{fontSize:20,fontWeight:800,margin:"0 0 14px",color:G.text}}>{sel.customerName}</p>
            <a href={`tel:${sel.customerPhone}`} style={{display:"flex",alignItems:"center",gap:8,background:G.green+"20",border:`1px solid ${G.green}40`,borderRadius:12,padding:"12px 16px",color:G.green,textDecoration:"none",fontWeight:700,marginBottom:10,justifyContent:"center"}}>اتصل: {sel.customerPhone}</a>
            <a href={`https://www.google.com/maps/dir/${cRef.current?`${cRef.current.lat},${cRef.current.lng}`:""}/${encodeURIComponent(sel.deliveryAddress)}`} target="_blank" rel="noopener noreferrer" style={{display:"flex",alignItems:"center",gap:8,background:`${G.blue}20`,border:`1px solid ${G.blue}40`,borderRadius:12,padding:"12px 16px",color:G.blue,textDecoration:"none",fontWeight:700,justifyContent:"center",marginBottom:8}}>خط السير من موقعي</a>
            <p style={{color:G.muted,fontSize:13,margin:"6px 0 0",textAlign:"center"}}>{sel.deliveryAddress}</p>
          </div>
          {sel.codAmount>0&&<div style={{...K,background:dark?"#1A1200":"#FFF8E1",borderColor:"#F59E0B40"}}><p style={{color:"#F59E0B",fontSize:12,margin:"0 0 4px",fontWeight:700}}>مبلغ التحصيل</p><p style={{fontSize:32,fontWeight:900,color:"#F59E0B",margin:0}}>{sel.codAmount.toLocaleString()} EGP</p></div>}
          {sel.notes&&<div style={{...K,background:`${G.blue}10`,borderColor:`${G.blue}30`}}><p style={{color:G.blue,fontSize:13,margin:"0 0 4px",fontWeight:700}}>ملاحظات</p><p style={{margin:0,fontSize:14,color:G.text}}>{sel.notes}</p></div>}
          {msg&&<div style={{background:msg.includes("خطا")?dark?"#2D0A0A":"#FFF0F0":dark?"#062314":"#F0FFF4",border:`1px solid ${msg.includes("خطا")?G.red:G.green}`,borderRadius:14,padding:"12px 16px",marginBottom:12,textAlign:"center",fontWeight:700,color:msg.includes("خطا")?G.red:G.green}}>{msg}</div>}
          {ns==="DELIVERED"&&!photoF?(<button onClick={()=>setPhotoF(true)} style={{...B,background:G.green,color:"#fff",marginBottom:12}}>تاكيد التوصيل</button>)
          :photoF?(<div style={K}>
            <p style={{color:G.green,fontWeight:800,margin:"0 0 12px"}}>تاكيد التوصيل</p>
            <button onClick={()=>fRef.current?.click()} style={{...B,background:photo?G.green+"20":G.card2,color:photo?G.green:G.muted,border:`1px solid ${photo?G.green:G.border}`,marginBottom:10,fontSize:14}}>{photo?"تم التقاط الصورة":"التقاط صورة اختياري"}</button>
            <input ref={fRef} type="file" accept="image/*" capture="environment" style={{display:"none"}} onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=ev=>setPhoto(ev.target?.result as string);r.readAsDataURL(f);}} />
            {photo&&<img src={photo} alt="proof" style={{width:"100%",borderRadius:12,marginBottom:10,maxHeight:200,objectFit:"cover"}} />}
            <div style={{display:"flex",gap:8,marginTop:8}}>
              <button onClick={async()=>{if(photo){await fetch("/api/driver/proof",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:sel.id,driverId:sess?.id,photoBase64:photo})});}doStatus(sel.id,"DELIVERED");}} disabled={upd} style={{...B,background:G.green,color:"#fff",flex:1,padding:"12px",opacity:upd?0.6:1}}>{upd?"...":"تاكيد"}</button>
              <button onClick={()=>setPhotoF(false)} style={{...B,background:G.card2,color:G.muted,flex:1,padding:"12px"}}>الغاء</button>
            </div>
          </div>)
          :ns&&nl?(<button onClick={()=>doStatus(sel.id,ns)} disabled={upd} style={{...B,background:G.blue,color:"#fff",marginBottom:12,opacity:upd?0.6:1}}>{upd?"جاري...":nl}</button>):null}
          {sel.status==="OUT_FOR_DELIVERY"&&!photoF&&(!fail?(<button onClick={()=>setFail(true)} style={{...B,background:dark?"#2D0A0A":"#FFF0F0",color:G.red,border:`1px solid ${G.red}50`}}>فشل التوصيل</button>):(
            <div style={K}>
              <p style={{color:G.red,fontWeight:800,margin:"0 0 12px"}}>سبب عدم التوصيل</p>
              {["العميل غير متواجد","رفض الاستلام","عنوان غير صحيح","طلب تاجيل"].map(r=>(<button key={r} onClick={()=>setReason(r)} style={{...B,background:reason===r?G.red+"20":G.card2,color:reason===r?G.red:G.muted,border:`1px solid ${reason===r?G.red:G.border}`,marginBottom:8,fontSize:14,padding:"11px"}}>{r}</button>))}
              <input value={reason} onChange={e=>setReason(e.target.value)} placeholder="او اكتب سببا اخر..." style={{...I,marginTop:4,marginBottom:12}} />
              <div style={{display:"flex",gap:8}}>
                <button onClick={()=>{if(reason)doStatus(sel.id,"FAILED",reason);}} disabled={!reason||upd} style={{...B,background:G.red,color:"#fff",flex:1,padding:"12px",opacity:(!reason||upd)?0.5:1}}>تاكيد</button>
                <button onClick={()=>setFail(false)} style={{...B,background:G.card2,color:G.muted,flex:1,padding:"12px"}}>الغاء</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const active = orders.filter(o=>!["DELIVERED","FAILED","RETURNED_TO_MERCHANT"].includes(o.status));
  const done   = orders.filter(o=> ["DELIVERED","FAILED"].includes(o.status));
  const gpsOk  = gps==="active";

  return (
    <div style={P}>
      <style>{CSS}</style>
      <div style={H}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{position:"relative",cursor:"pointer"}} onClick={()=>pRef.current?.click()}>
            <div style={{width:44,height:44,borderRadius:"50%",border:`2px solid ${gpsOk?G.green:G.border}`,padding:2,overflow:"hidden",background:G.card2}}>
              {sess.photoUrl?<img src={sess.photoUrl} alt="me" style={{width:"100%",height:"100%",borderRadius:"50%",objectFit:"cover"}} />:<div style={{width:"100%",height:"100%",borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:G.blue,fontSize:18}}>👤</div>}
            </div>
            <div style={{position:"absolute",bottom:0,right:0,width:16,height:16,background:G.card,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,border:`1px solid ${G.border}`}}>📷</div>
            <input ref={pRef} type="file" accept="image/*" capture="user" style={{display:"none"}} onChange={e=>{const f=e.target.files?.[0];if(!f||!sess)return;const r=new FileReader();r.onload=ev=>{const u={...sess,photoUrl:ev.target?.result as string};setSess(u);localStorage.setItem("dls_drv",JSON.stringify(u));};r.readAsDataURL(f);}} />
          </div>
          <div>
            <p style={{margin:0,fontWeight:800,fontSize:15,color:G.text}}>{sess.name}</p>
            <div style={{display:"flex",alignItems:"center",gap:5,marginTop:2}}>
              <div style={{position:"relative",width:8,height:8}}>
                <div style={{position:"absolute",inset:0,borderRadius:"50%",background:gpsOk?G.green:G.muted}} />
                {gpsOk&&<div style={{position:"absolute",inset:-3,borderRadius:"50%",border:`2px solid ${G.green}`,animation:"pr 1.5s ease-out infinite",opacity:0}} />}
              </div>
              <span style={{color:gpsOk?G.green:G.muted,fontSize:11,fontWeight:600}}>{gpsOk?`GPS نشط - ${sent?sent.toLocaleTimeString("ar-EG",{hour:"2-digit",minute:"2-digit"}):""}`:gps==="requesting"?"جاري التفعيل...":"GPS غير نشط"}</span>
            </div>
          </div>
        </div>
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          <button onClick={toggleTheme} style={{background:G.card2,border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 10px",color:G.muted,cursor:"pointer",fontSize:16,lineHeight:1}}>{dark?"☀️":"🌙"}</button>
          <a href="/driver/performance" style={{background:G.blue+"20",border:`1px solid ${G.blue}40`,borderRadius:20,padding:"6px 12px",color:G.blue,cursor:"pointer",fontSize:12,textDecoration:"none",fontWeight:700}}>📊</a>
          <button onClick={()=>setOnb(true)} style={{background:G.card2,border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 10px",color:G.muted,cursor:"pointer",fontSize:12}}>❓</button>
          <button onClick={logout} style={{background:"transparent",border:`1px solid ${G.border}`,borderRadius:20,padding:"6px 12px",color:G.muted,cursor:"pointer",fontSize:12}}>خروج</button>
        </div>
      </div>
      <div style={{padding:16,animation:"su 0.4s ease both"}}>
        {gpsErr&&<div style={{background:dark?"#2D0A0A":"#FFF0F0",border:`1px solid ${G.red}50`,borderRadius:14,padding:"10px 14px",marginBottom:12,fontSize:13,color:G.red,display:"flex",alignItems:"center",gap:8}}>GPS: {gpsErr}<button onClick={startGPS} style={{marginRight:"auto",background:G.red,border:"none",borderRadius:8,padding:"4px 10px",color:"#fff",cursor:"pointer",fontSize:11,fontWeight:700}}>اعادة</button></div>}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:18}}>
          {[{l:"نشطة",v:active.length,c:G.blue},{l:"تم",v:done.filter(o=>o.status==="DELIVERED").length,c:G.green},{l:"فشل",v:done.filter(o=>o.status==="FAILED").length,c:G.red}].map(s=>(
            <div key={s.l} style={{background:s.c+"18",border:`1px solid ${s.c}30`,borderRadius:16,padding:"14px 10px",textAlign:"center"}}>
              <p style={{fontSize:28,fontWeight:900,margin:0,color:s.c}}>{s.v}</p>
              <p style={{fontSize:11,color:G.muted,margin:"3px 0 0"}}>{s.l}</p>
            </div>
          ))}
        </div>
        <button onClick={fetchOrders} disabled={loading} style={{...B,background:G.card,color:G.muted,border:`1px solid ${G.border}`,padding:"11px",marginBottom:16,fontSize:13,opacity:loading?0.6:1}}>
          {loading?<><span style={{width:14,height:14,border:"2px solid currentColor",borderTopColor:"transparent",borderRadius:"50%",display:"inline-block",animation:"sp 0.6s linear infinite"}}/> جاري...</>:"تحديث الاوردرات"}
        </button>
        {active.length===0?(
          <div style={{textAlign:"center",padding:"48px 20px",color:G.muted}}>
            <div style={{fontSize:52,marginBottom:12,opacity:.35}}>📭</div>
            <p style={{fontSize:16,fontWeight:800,color:G.text}}>لا توجد اوردرات نشطة</p>
          </div>
        ):active.map((o,i)=>{
          const col=SC[o.status]||G.muted;
          return (
            <div key={o.id} onClick={()=>setSel(o)} style={{background:G.card,border:`1px solid ${G.border}`,borderRadius:18,padding:16,marginBottom:10,cursor:"pointer",borderRight:`4px solid ${col}`,animation:`su 0.3s ease ${i*0.05}s both`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                <span style={{fontWeight:800,fontSize:15,color:G.text}}>{o.customerName}</span>
                <span style={{background:col+"25",color:col,borderRadius:20,padding:"3px 10px",fontSize:11,fontWeight:700}}>{SL[o.status]||o.status}</span>
              </div>
              <p style={{color:G.muted,fontSize:13,margin:"0 0 8px"}}>📍 {o.deliveryAddress}</p>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{fontSize:11,color:G.muted,fontFamily:"monospace"}}>{o.trackingId}</span>
                {o.codAmount>0&&<span style={{color:"#F59E0B",fontWeight:800,fontSize:14}}>💰 {o.codAmount.toLocaleString()} EGP</span>}
              </div>
              {NL[o.status]&&<div style={{marginTop:10,background:`${G.blue}15`,borderRadius:10,padding:"8px 12px",color:G.blue,fontSize:13,fontWeight:600,textAlign:"center"}}>اضغط: {NL[o.status]}</div>}
            </div>
          );
        })}
        {done.length>0&&(
          <details style={{marginTop:8}}>
            <summary style={{color:G.muted,fontSize:13,cursor:"pointer",marginBottom:8,fontWeight:600}}>المكتملة ({done.length})</summary>
            {done.map(o=>(
              <div key={o.id} style={{...K,opacity:.6}}>
                <div style={{display:"flex",justifyContent:"space-between"}}>
                  <span style={{fontWeight:700,color:G.text}}>{o.customerName}</span>
                  <span style={{color:o.status==="DELIVERED"?G.green:G.red,fontWeight:700,fontSize:13}}>{SL[o.status]}</span>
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
'@
[System.IO.File]::WriteAllText("$PWD\src\app\driver\page.tsx", $driverPage, [System.Text.Encoding]::UTF8)
Write-Host "driver page saved"
