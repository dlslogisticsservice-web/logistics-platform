$perfPage = @'
"use client";
import { useState, useEffect } from "react";
import { TrendingUp, Award, CheckCircle, XCircle, RefreshCw } from "lucide-react";
type D = { id:string; name:string; phone:string; status:string; vehicleType:string; total:number; delivered:number; failed:number; active:number; successRate:number; totalCOD:number; score:number };
const SC = (s:number) => s>=80?"#22c55e":s>=60?"#f59e0b":"#ef4444";
export default function DriverPerformancePage() {
  const [data, setData] = useState<D[]>([]);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"score"|"delivered"|"successRate">("score");
  useEffect(() => { load(); }, [days]);
  async function load() {
    setLoading(true);
    try { const r=await fetch(`/api/admin/drivers/performance?days=${days}`); const d=await r.json(); setData(d.performance||[]); } catch {} finally { setLoading(false); }
  }
  const sorted = [...data].sort((a,b) => b[sort]-a[sort]);
  const totalDel=data.reduce((s,d)=>s+d.delivered,0);
  const totalFail=data.reduce((s,d)=>s+d.failed,0);
  const avgRate=data.length>0?Math.round(data.reduce((s,d)=>s+d.successRate,0)/data.length):0;
  return (
    <div style={{maxWidth:1100,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20,flexWrap:"wrap",gap:10}}>
        <div>
          <h1 style={{margin:0,fontSize:22,fontWeight:900,color:"var(--text)"}}>Driver Performance</h1>
          <p style={{margin:"4px 0 0",color:"var(--muted)",fontSize:13}}>Last {days} days</p>
        </div>
        <div style={{display:"flex",gap:8}}>
          {[7,30,90].map(d=>(<button key={d} onClick={()=>setDays(d)} style={{padding:"7px 14px",borderRadius:10,border:`1px solid ${days===d?"var(--primary)":"var(--border)"}`,background:days===d?"var(--primary)":"var(--card)",color:days===d?"#fff":"var(--muted)",cursor:"pointer",fontWeight:700,fontSize:13}}>{d}d</button>))}
          <button onClick={load} style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:10,padding:"7px 12px",cursor:"pointer",color:"var(--muted)"}}><RefreshCw size={15} /></button>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12,marginBottom:20}}>
        {[{label:"Total Delivered",value:totalDel,color:"#22c55e",icon:CheckCircle},{label:"Total Failed",value:totalFail,color:"#ef4444",icon:XCircle},{label:"Avg Success",value:`${avgRate}%`,color:"#3b82f6",icon:TrendingUp},{label:"Top Driver",value:sorted[0]?.name||"--",color:"#f59e0b",icon:Award}].map(s=>{ const Icon=s.icon; return (<div key={s.label} style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:16,padding:"14px 18px"}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}><p style={{margin:0,color:"var(--muted)",fontSize:12}}>{s.label}</p><Icon size={16} color={s.color} /></div><p style={{margin:0,fontSize:20,fontWeight:900,color:s.color}}>{s.value}</p></div>);})}
      </div>
      <div style={{background:"var(--card)",border:"1px solid var(--border)",borderRadius:20,overflow:"hidden"}}>
        <div style={{padding:"14px 18px",borderBottom:"1px solid var(--border)",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
          <h2 style={{margin:0,fontSize:15,fontWeight:800,color:"var(--text)"}}>Leaderboard</h2>
          <div style={{display:"flex",gap:6}}>
            {([["score","Score"],["delivered","Delivered"],["successRate","Success %"]] as [string,string][]).map(([k,l])=>(<button key={k} onClick={()=>setSort(k as any)} style={{padding:"5px 12px",borderRadius:8,border:`1px solid ${sort===k?"var(--primary)":"var(--border)"}`,background:sort===k?"var(--primary)":"var(--background)",color:sort===k?"#fff":"var(--muted)",cursor:"pointer",fontWeight:600,fontSize:12}}>{l}</button>))}
          </div>
        </div>
        {loading?<div style={{padding:40,textAlign:"center",color:"var(--muted)"}}>Loading...</div>
        :sorted.length===0?<div style={{padding:40,textAlign:"center",color:"var(--muted)"}}>No data yet</div>
        :sorted.map((d,rank)=>{ const col=SC(d.score); return (
          <div key={d.id} style={{padding:"16px 20px",borderBottom:"1px solid var(--border)",display:"flex",alignItems:"center",gap:16,flexWrap:"wrap"}}>
            <div style={{width:36,height:36,borderRadius:"50%",background:rank===0?"#fbbf24":rank===1?"#94a3b8":rank===2?"#cd7c2f":"var(--border)",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:14,color:rank<3?"#fff":"var(--muted)",flexShrink:0}}>{rank<3?["🥇","🥈","🥉"][rank]:rank+1}</div>
            <div style={{flex:1,minWidth:120}}>
              <p style={{margin:0,fontWeight:800,fontSize:15,color:"var(--text)"}}>{d.name}</p>
              <p style={{margin:"2px 0 0",color:"var(--muted)",fontSize:12}}>{d.phone}</p>
            </div>
            <div style={{flex:2,minWidth:140}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:11,color:"var(--muted)"}}>Success Rate</span>
                <span style={{fontSize:12,fontWeight:700,color:col}}>{d.successRate}%</span>
              </div>
              <div style={{height:6,background:"var(--border)",borderRadius:3,overflow:"hidden"}}>
                <div style={{height:"100%",width:`${d.successRate}%`,background:col,borderRadius:3,transition:"width 0.5s"}} />
              </div>
            </div>
            <div style={{display:"flex",gap:16,flexWrap:"wrap"}}>
              {([["Total",d.total,"var(--text)"],["Delivered",d.delivered,"#22c55e"],["Failed",d.failed,"#ef4444"],["COD",`${Math.round(d.totalCOD/1000)}K`,"#fbbf24"]] as [string,any,string][]).map(([l,v,c])=>(<div key={l} style={{textAlign:"center",minWidth:50}}><p style={{margin:0,fontWeight:800,fontSize:14,color:c}}>{v}</p><p style={{margin:"2px 0 0",fontSize:10,color:"var(--muted)"}}>{l}</p></div>))}
            </div>
            <div style={{width:56,height:56,borderRadius:16,background:col+"20",border:`2px solid ${col}`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              <p style={{margin:0,fontWeight:900,fontSize:18,color:col}}>{d.score}</p>
              <p style={{margin:0,fontSize:9,color:col,fontWeight:700}}>SCORE</p>
            </div>
          </div>
        );})}
      </div>
    </div>
  );
}
'@
[System.IO.File]::WriteAllText("$PWD\src\app\admin\drivers\performance\page.tsx", $perfPage, [System.Text.Encoding]::UTF8)
Write-Host "performance page saved"
