"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { TrendingUp, Package, Truck, DollarSign, CheckCircle, XCircle, RefreshCw, Activity } from "lucide-react";
export default function AnalyticsDashboard() {
  const [stats, setStats] = useState({total:0,delivered:0,failed:0,active:0,pending:0,totalCOD:0,collectedCOD:0,successRate:0});
  const [chartDays, setChartDays] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [merchants, setMerchants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<7|30|90>(30);
  const mountedRef = useRef(false);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const fetchRequestIdRef = useRef(0);

  const fetchAll = useCallback(async () => {
    fetchAbortRef.current?.abort();
    const controller = new AbortController();
    fetchAbortRef.current = controller;
    const requestId = ++fetchRequestIdRef.current;

    if (mountedRef.current) {
      setLoading(true);
    }

    try {
      const r=await fetch(`/api/orders?limit=1000`, { signal: controller.signal }); const d=await r.json();
      const all:any[]=d.data||d.orders||[];
      const cutoff=new Date(); cutoff.setDate(cutoff.getDate()-period);
      const f=all.filter(o=>new Date(o.createdAt)>=cutoff);
      const del=f.filter(o=>o.status==="DELIVERED");
      const fail=f.filter(o=>o.status==="FAILED");
      const act=f.filter(o=>["ASSIGNED","PICKED_UP","IN_TRANSIT","OUT_FOR_DELIVERY"].includes(o.status));
      const pend=f.filter(o=>["CREATED","CONFIRMED"].includes(o.status));
      const tCOD=f.reduce((s:number,o:any)=>s+(o.codAmount||o.amount||0),0);
      const cCOD=del.reduce((s:number,o:any)=>s+(o.codAmount||o.amount||0),0);
      setStats({total:f.length,delivered:del.length,failed:fail.length,active:act.length,pending:pend.length,totalCOD:tCOD,collectedCOD:cCOD,successRate:f.length>0?Math.round(del.length/f.length*100):0});
      const now=new Date(); const dayMap:Record<string,{o:number;d:number;c:number}> = {};
      for(let i=period-1;i>=0;i--){const dt=new Date(now);dt.setDate(dt.getDate()-i);dayMap[dt.toISOString().split("T")[0]]={o:0,d:0,c:0};}
      f.forEach((o:any)=>{const k=o.createdAt?.split("T")[0];if(k&&dayMap[k]){dayMap[k].o++;if(o.status==="DELIVERED"){dayMap[k].d++;dayMap[k].c+=o.codAmount||0;}}});
      const step=period<=30?1:3;
      setChartDays(Object.entries(dayMap).filter((_,i)=>i%step===0).map(([date,v])=>({date,label:new Date(date).toLocaleDateString("en-GB",{day:"numeric",month:"short"}),orders:v.o,delivered:v.d,cod:v.c})));
      const dm:Record<string,any>={};
      f.forEach((o:any)=>{const id=o.driverId||o.driver?.id;if(!id)return;const n=o.driver?.name||o.driverName||String(id);if(!dm[id])dm[id]={name:n,del:0,fail:0,cod:0};if(o.status==="DELIVERED"){dm[id].del++;dm[id].cod+=o.codAmount||0;}if(o.status==="FAILED")dm[id].fail++;});
      setDrivers(Object.values(dm).map(d=>({...d,rate:(d.del+d.fail)>0?Math.round(d.del/(d.del+d.fail)*100):0})).sort((a:any,b:any)=>b.del-a.del).slice(0,8));
      const mm:Record<string,any>={};
      f.forEach((o:any)=>{const id=o.merchantId||"x";const n=o.merchantName||o.merchant?.name||"Unknown";if(!mm[id])mm[id]={name:n,orders:0,del:0,rev:0};mm[id].orders++;if(o.status==="DELIVERED"){mm[id].del++;mm[id].rev+=o.codAmount||0;}});
      if (!mountedRef.current || requestId !== fetchRequestIdRef.current) {
        return;
      }

      setMerchants(Object.values(mm).sort((a:any,b:any)=>b.orders-a.orders).slice(0,8));
    } catch (e: any) {
      if (e?.name !== 'AbortError') {
        console.error(e);
      }
    } finally {
      if (mountedRef.current && requestId === fetchRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, [period]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      fetchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    void fetchAll();

    const onFocus = () => {
      void fetchAll();
    };

    const interval = window.setInterval(() => {
      void fetchAll();
    }, 30000);

    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchAll]);
  const maxO=Math.max(...chartDays.map(d=>d.orders),1);
  return (
    <div style={{maxWidth:1300,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:24,flexWrap:"wrap",gap:12}}>
        <div>
          <h1 style={{margin:0,fontSize:24,fontWeight:900,color:"var(--text)",display:"flex",alignItems:"center",gap:10}}><Activity size={24} color="var(--primary)" /> Analytics Dashboard</h1>
          <p style={{margin:"4px 0 0",color:"var(--muted)",fontSize:13}}>Real-time overview - last {period} days</p>
        </div>
        <div style={{display:"flex",gap:8}}>
          {([7,30,90] as const).map(p=>(<button key={p} onClick={()=>setPeriod(p)} style={{padding:"8px 16px",borderRadius:10,border:`1px solid ${period===p?"var(--primary)":"var(--border)"}`,background:period===p?"var(--primary)":"var(--card)",color:period===p?"#fff":"var(--muted)",cursor:"pointer",fontWeight:700,fontSize:13}}>{p}d</button>))}
          <button onClick={fetchAll} style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:10,padding:"8px 12px",cursor:"pointer",color:"var(--muted)"}}><RefreshCw size={15} /></button>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(155px,1fr))",gap:12,marginBottom:20}}>
        {[{label:"Total Orders",value:stats.total,color:"#3b82f6",icon:Package,sub:`${period}d`},{label:"Delivered",value:stats.delivered,color:"#22c55e",icon:CheckCircle,sub:`${stats.successRate}%`},{label:"Failed",value:stats.failed,color:"#ef4444",icon:XCircle,sub:`${stats.total>0?Math.round(stats.failed/stats.total*100):0}%`},{label:"Active",value:stats.active,color:"#2563eb",icon:Truck,sub:"in transit"},{label:"COD Collected",value:`${(stats.collectedCOD/1000).toFixed(1)}K`,color:"#10b981",icon:DollarSign,sub:"EGP"},{label:"Total COD",value:`${(stats.totalCOD/1000).toFixed(1)}K`,color:"#8b5cf6",icon:TrendingUp,sub:"EGP expected"}].map(k=>{ const Icon=k.icon; return (
          <div key={k.label} style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:16,padding:"16px 18px",position:"relative",overflow:"hidden"}}>
            <div style={{position:"absolute",top:0,right:0,width:50,height:50,borderRadius:"0 0 0 50px",background:k.color+"18"}} />
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}><p style={{margin:0,color:"var(--muted)",fontSize:12,fontWeight:600}}>{k.label}</p><Icon size={18} color={k.color} /></div>
            <p style={{margin:0,fontSize:26,fontWeight:900,color:k.color,lineHeight:1}}>{k.value}</p>
            <p style={{margin:"4px 0 0",color:"var(--muted)",fontSize:11}}>{k.sub}</p>
          </div>
        );})}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"2fr 1fr",gap:16,marginBottom:16}}>
        <div style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:20,padding:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
            <h2 style={{margin:0,fontSize:15,fontWeight:800,color:"var(--text)"}}>Orders Over Time</h2>
            <div style={{display:"flex",gap:10}}>
              {[{c:"#3b82f6",l:"Total"},{c:"#22c55e",l:"Delivered"}].map(x=>(<div key={x.l} style={{display:"flex",alignItems:"center",gap:4}}><div style={{width:10,height:10,borderRadius:2,background:x.c}} /><span style={{fontSize:11,color:"var(--muted)"}}>{x.l}</span></div>))}
            </div>
          </div>
          <div style={{height:160,display:"flex",alignItems:"flex-end",gap:2}}>
            {chartDays.map(d=>(<div key={d.date} style={{flex:1,display:"flex",gap:1,alignItems:"flex-end",height:"100%"}} title={`${d.label}: ${d.orders}`}><div style={{flex:1,background:"#3b82f640",borderRadius:"2px 2px 0 0",height:`${Math.max((d.orders/maxO)*150,d.orders>0?4:2)}px`}} /><div style={{flex:1,background:"#22c55e80",borderRadius:"2px 2px 0 0",height:`${Math.max((d.delivered/maxO)*150,d.delivered>0?3:1)}px`}} /></div>))}
          </div>
          <div style={{display:"flex",justifyContent:"space-between",marginTop:6}}>
            <span style={{fontSize:10,color:"var(--muted)"}}>{chartDays[0]?.label}</span>
            <span style={{fontSize:10,color:"var(--muted)"}}>{chartDays[chartDays.length-1]?.label}</span>
          </div>
        </div>
        <div style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:20,padding:20}}>
          <h2 style={{margin:"0 0 20px",fontSize:15,fontWeight:800,color:"var(--text)"}}>Status Distribution</h2>
          <div style={{position:"relative",width:130,height:130,margin:"0 auto 16px"}}>
            <svg viewBox="0 0 100 100" style={{transform:"rotate(-90deg)",width:"100%",height:"100%"}}>
              <circle cx="50" cy="50" r="38" fill="none" stroke="var(--border)" strokeWidth="14" />
              <circle cx="50" cy="50" r="38" fill="none" stroke="#22c55e" strokeWidth="14" strokeDasharray={`${stats.successRate*2.39} ${239-stats.successRate*2.39}`} strokeLinecap="round" />
            </svg>
            <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
              <p style={{margin:0,fontSize:22,fontWeight:900,color:"#22c55e"}}>{stats.successRate}%</p>
              <p style={{margin:0,fontSize:10,color:"var(--muted)"}}>Success</p>
            </div>
          </div>
          {[{l:"Delivered",v:stats.delivered,c:"#22c55e"},{l:"Failed",v:stats.failed,c:"#ef4444"},{l:"Active",v:stats.active,c:"#2563eb"},{l:"Pending",v:stats.pending,c:"#64748b"}].map(s=>(<div key={s.l} style={{display:"flex",justifyContent:"space-between",marginBottom:6}}><div style={{display:"flex",alignItems:"center",gap:6}}><div style={{width:8,height:8,borderRadius:"50%",background:s.c}} /><span style={{fontSize:12,color:"var(--muted)"}}>{s.l}</span></div><span style={{fontSize:12,fontWeight:700,color:s.c}}>{s.v}</span></div>))}
        </div>
      </div>
      <div style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:20,padding:20,marginBottom:16}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <h2 style={{margin:0,fontSize:15,fontWeight:800,color:"var(--text)"}}>Daily COD Collection</h2>
          <span style={{color:"#93c5fd",fontWeight:800}}>{stats.collectedCOD.toLocaleString()} EGP total</span>
        </div>
        <div style={{height:80,display:"flex",alignItems:"flex-end",gap:2}}>
          {chartDays.map(d=>{ const mx=Math.max(...chartDays.map(x=>x.cod),1); return (<div key={d.date} style={{flex:1,minWidth:3}} title={`${d.label}: ${d.cod.toLocaleString()} EGP`}><div style={{background:`#60a5fa${d.cod>0?"bb":"15"}`,borderRadius:"2px 2px 0 0",height:`${Math.max((d.cod/mx)*70,d.cod>0?4:2)}px`}} /></div>);})}
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <div style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:20,overflow:"hidden"}}>
          <div style={{padding:"14px 18px",borderBottom:"1px solid var(--border)"}}><h2 style={{margin:0,fontSize:14,fontWeight:800,color:"var(--text)"}}>Top Drivers</h2></div>
          {loading?<div style={{padding:24,textAlign:"center",color:"var(--muted)"}}>Loading...</div>:drivers.length===0?<div style={{padding:24,textAlign:"center",color:"var(--muted)"}}>No data</div>:drivers.map((d,i)=>(
            <div key={i} style={{padding:"10px 16px",borderBottom:"1px solid var(--border)",display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:28,height:28,borderRadius:"50%",background:i===0?"#2563eb":i===1?"#94a3b8":i===2?"#7c3aed":"var(--border)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:i<3?"#fff":"var(--muted)",flexShrink:0}}>{i<3?["🥇","🥈","🥉"][i]:i+1}</div>
              <div style={{flex:1}}><p style={{margin:0,fontWeight:700,fontSize:13,color:"var(--text)"}}>{d.name}</p><div style={{height:4,background:"var(--border)",borderRadius:2,marginTop:4,overflow:"hidden"}}><div style={{height:"100%",width:`${d.rate}%`,background:d.rate>=80?"#22c55e":d.rate>=60?"#6366f1":"#ef4444",borderRadius:2}} /></div></div>
              <div style={{textAlign:"right",flexShrink:0}}><p style={{margin:0,fontWeight:800,color:"#22c55e",fontSize:13}}>{d.del}</p><p style={{margin:0,color:"var(--muted)",fontSize:10}}>{d.rate}%</p></div>
            </div>
          ))}
        </div>
        <div style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:20,overflow:"hidden"}}>
          <div style={{padding:"14px 18px",borderBottom:"1px solid var(--border)"}}><h2 style={{margin:0,fontSize:14,fontWeight:800,color:"var(--text)"}}>Top Merchants</h2></div>
          {loading?<div style={{padding:24,textAlign:"center",color:"var(--muted)"}}>Loading...</div>:merchants.length===0?<div style={{padding:24,textAlign:"center",color:"var(--muted)"}}>No data</div>:merchants.map((m,i)=>(
            <div key={i} style={{padding:"10px 16px",borderBottom:"1px solid var(--border)",display:"flex",alignItems:"center",gap:10}}>
              <div style={{width:32,height:32,borderRadius:10,background:"var(--primary)20",display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:900,color:"var(--primary)",flexShrink:0}}>{m.name.charAt(0).toUpperCase()}</div>
              <div style={{flex:1}}><p style={{margin:0,fontWeight:700,fontSize:13,color:"var(--text)"}}>{m.name}</p><p style={{margin:"2px 0 0",color:"var(--muted)",fontSize:11}}>{m.orders} orders</p></div>
              <div style={{textAlign:"right",flexShrink:0}}><p style={{margin:0,fontWeight:800,color:"#93c5fd",fontSize:12}}>{m.rev.toLocaleString()}</p><p style={{margin:0,color:"var(--muted)",fontSize:10}}>EGP</p></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}