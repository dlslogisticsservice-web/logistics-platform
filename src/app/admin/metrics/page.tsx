"use client";

import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, Activity, Truck, AlertTriangle, Clock, CheckCircle2, RefreshCw, 
  ChevronRight, FileText, Plus, X, Send
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function AnalyticsDashboard() {
  const [data, setData] = useState<any>(null);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [incidentStats, setIncidentStats] = useState<any>(null);
  const [period, setPeriod] = useState('24h');
  const [activeTab, setActiveTab] = useState('metrics');
  const [loading, setLoading] = useState(true);
  
  const [selectedIncident, setSelectedIncident] = useState<any>(null);
  const [isAddingRCA, setIsAddingRCA] = useState(false);
  const [rcaForm, setRcaForm] = useState({
    summary: '', rootCause: '', impact: '', resolution: '', actionItems: ''
  });

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [mRes, iRes] = await Promise.all([
        fetch(`/api/metrics?period=${period}`),
        fetch('/api/incidents')
      ]);
      const mData = await mRes.json();
      const iData = await iRes.json();
      setData(mData);
      setIncidents(iData.incidents);
      setIncidentStats(iData.stats);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, [period]);

  const handleSubmitRCA = async () => {
    if (!rcaForm.summary || !rcaForm.rootCause || !rcaForm.actionItems) return alert("Please fill required fields.");
    try {
      const res = await fetch(`/api/incidents/${selectedIncident.id}/postmortem`, {
        method: 'POST',
        body: JSON.stringify(rcaForm)
      });
      if (res.ok) {
        setIsAddingRCA(false);
        fetchAll();
      }
    } catch (err) { alert("Failed to save RCA"); }
  };

  return (
    <div className="ds-page-bg p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Operations Intelligence</h1>
            <div className="flex gap-4 mt-4">
              <Button variant={activeTab === 'metrics' ? 'primary' : 'ghost'} size="sm" onClick={() => setActiveTab('metrics')}>KPI Metrics</Button>
              <Button variant={activeTab === 'incidents' ? 'primary' : 'ghost'} size="sm" onClick={() => setActiveTab('incidents')}>
                Incident History {incidentStats?.activeCount > 0 && <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />}
              </Button>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={fetchAll} title="Refresh">
            <RefreshCw className={`w-5 h-5 text-[var(--muted)] ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </header>

        {activeTab === 'metrics' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <KPICard title="System Reliability" value={`${data?.reliability?.successRate}%`} subtitle="Success Rate" icon={<Activity className="w-6 h-6 text-blue-600" />} color="blue" />
            <KPICard title="Active Fleet" value={data?.fleet?.activeRoutes} subtitle="In-Progress" icon={<Truck className="w-6 h-6 text-indigo-600" />} color="indigo" />
            <KPICard title="MTTR" value={`${incidentStats?.avgMttrMins}m`} subtitle="Mean Time To Resolve" icon={<Clock className="w-6 h-6 text-emerald-600" />} color="emerald" />
            <KPICard title="Active Incidents" value={incidentStats?.activeCount} subtitle="Investigating" icon={<AlertTriangle className="w-6 h-6 text-red-600" />} color="amber" />
          </div>
        ) : (
          <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase">Type & Status</th>
                  <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase">Duration</th>
                  <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase text-right">RCA Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {incidents.map(incident => (
                  <tr key={incident.id} className="hover:bg-slate-50 transition-colors cursor-pointer group" onClick={() => setSelectedIncident(incident)}>
                    <td className="px-8 py-6">
                      <div className="font-bold text-[var(--text)]">{incident.type}</div>
                      <div className={`text-[10px] font-black uppercase ${incident.status === 'RESOLVED' ? 'text-emerald-500' : 'text-red-500'}`}>{incident.status}</div>
                    </td>
                    <td className="px-8 py-6 text-sm text-[var(--muted)]">
                      {incident.resolvedAt ? `${Math.floor((new Date(incident.resolvedAt).getTime() - new Date(incident.startedAt).getTime()) / 60000)}m` : 'Ongoing'}
                    </td>
                    <td className="px-8 py-6 text-right">
                      {incident.postMortem ? (
                        <span className="flex items-center justify-end gap-1 text-emerald-600 font-bold text-sm"><FileText className="w-4 h-4" /> Finalized</span>
                      ) : incident.status === 'RESOLVED' ? (
                        <Button variant="primary" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedIncident(incident); setIsAddingRCA(true); }}>Add Post-Mortem</Button>
                      ) : (
                        <span className="text-slate-300 text-sm font-bold">Investigation Ongoing</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* RCA Modal */}
      {(selectedIncident || isAddingRCA) && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-[2.5rem] w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-[var(--input-bg-alt)]">
              <div>
                <h2 className="text-2xl font-bold text-[var(--text)]">{isAddingRCA ? 'Create Post-Mortem' : 'Incident Review'}</h2>
                <p className="text-[var(--muted)] text-sm">{selectedIncident?.type} Incident on {new Date(selectedIncident?.startedAt).toLocaleDateString()}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => { setSelectedIncident(null); setIsAddingRCA(false); }} title="Close"><X className="w-6 h-6" /></Button>
            </div>

            <div className="p-8 overflow-y-auto space-y-8">
              {isAddingRCA ? (
                <div className="space-y-6">
                  <RCAInput label="Summary" placeholder="High level description of what happened..." value={rcaForm.summary} onChange={(v) => setRcaForm({...rcaForm, summary: v})} />
                  <RCAInput label="Root Cause" placeholder="Deep dive into why it happened..." value={rcaForm.rootCause} onChange={(v) => setRcaForm({...rcaForm, rootCause: v})} />
                  <RCAInput label="Impact" placeholder="How many customers/orders were affected?" value={rcaForm.impact} onChange={(v) => setRcaForm({...rcaForm, impact: v})} />
                  <RCAInput label="Action Items" placeholder="List of tasks to prevent recurrence (Markdown or Bullet points)..." value={rcaForm.actionItems} onChange={(v) => setRcaForm({...rcaForm, actionItems: v})} />
                </div>
              ) : (
                <div className="space-y-8">
                  {selectedIncident?.postMortem ? (
                    <>
                      <RCADisplay label="Executive Summary" content={selectedIncident.postMortem.summary} />
                      <RCADisplay label="Root Cause" content={selectedIncident.postMortem.rootCause} />
                      <div className="p-6 bg-emerald-50 rounded-3xl border border-emerald-100">
                        <label className="text-xs font-black text-emerald-400 uppercase tracking-widest mb-3 block">Action Items & Resolution</label>
                        <p className="text-emerald-900 whitespace-pre-wrap leading-relaxed">{selectedIncident.postMortem.actionItems}</p>
                      </div>
                    </>
                  ) : <div className="p-12 text-center text-slate-400">This incident is still under investigation. No post-mortem available.</div>}
                </div>
              )}
            </div>

            {isAddingRCA && (
              <div className="p-8 border-t border-slate-100 bg-slate-50 flex justify-end gap-4">
                <Button variant="secondary" onClick={() => setIsAddingRCA(false)}>Discard</Button>
                <Button variant="primary" onClick={handleSubmitRCA}><Send className="w-4 h-4" /> Finalize RCA</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function RCAInput({ label, placeholder, value, onChange }: any) {
  return (
    <div>
      <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">{label}</label>
      <textarea 
        className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-4 focus:ring-slate-100 transition-all text-slate-900 leading-relaxed" 
        rows={3} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function RCADisplay({ label, content }: any) {
  return (
    <div>
      <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">{label}</label>
      <p className="text-slate-800 leading-relaxed text-lg font-medium">{content}</p>
    </div>
  );
}

function KPICard({ title, value, subtitle, icon, color }: any) {
  const colors: any = { blue: 'bg-blue-50 text-blue-600', indigo: 'bg-indigo-50 text-indigo-600', amber: 'bg-amber-50 text-amber-600', emerald: 'bg-emerald-50 text-emerald-600' };
  return (
    <div className="bg-white p-8 rounded-3xl shadow-sm border border-[var(--border)]">
      <div className={`w-12 h-12 ${colors[color]} rounded-2xl flex items-center justify-center mb-6`}>{icon}</div>
      <div className="text-xs font-bold text-slate-400 uppercase mb-1">{title}</div>
      <div className="text-3xl font-black text-[var(--text)]">{value}</div>
      <div className="text-xs text-slate-500 mt-1">{subtitle}</div>
    </div>
  );
}
