"use client";

import React, { useState, useEffect } from 'react';
import { 
  Trophy, 
  Medal, 
  Target, 
  Zap, 
  Clock, 
  ShieldAlert,
  RefreshCw,
  Crown
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function EngineeringLeaderboard() {
  const [engineers, setEngineers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/leaderboard');
      const data = await res.json();
      setEngineers(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchLeaderboard(); }, []);

  const topEngineer = engineers[0];

  return (
    <div className="ds-page-bg p-8 font-sans">
      <div className="max-w-6xl mx-auto">
        <header className="flex justify-between items-end mb-12">
          <div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight flex items-center gap-4">
              <Trophy className="w-10 h-10 text-indigo-500" />
              Reliability Champions
            </h1>
            <p className="text-[var(--muted)] mt-2">Rewarding engineering impact and platform stability</p>
          </div>
          <Button variant="ghost" size="icon" onClick={fetchLeaderboard} title="Refresh">
            <RefreshCw className={`w-5 h-5 text-[var(--muted)] ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </header>

        {/* Podium / Top Performer */}
        {topEngineer && (
          <div style={{ background: "var(--card)", color: "var(--text)", borderRadius: "3rem", padding: "2.5rem", marginBottom: "3rem", boxShadow: "var(--shadow-lg)", position: "relative", overflow: "hidden", border: "1px solid var(--border)" }} className="group">
            <div className="absolute top-0 right-0 p-12 opacity-5 group-hover:opacity-10 transition-opacity">
              <Crown className="w-64 h-64 rotate-12" />
            </div>
            
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500 text-blue-900 rounded-full text-xs font-black uppercase mb-6">
                <Crown className="w-4 h-4" /> Current Champion
              </div>
              
              <div className="flex items-center gap-8">
                <div style={{ width: 128, height: 128, background: "var(--surface-2)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", border: "4px solid var(--accent)", opacity: 0.3 }} className="flex items-center justify-center">
                  <span style={{ fontSize: "2.25rem", fontWeight: 900, color: "var(--accent)" }}>{topEngineer.assignee.substring(0, 2).toUpperCase()}</span>
                </div>
                <div>
                  <h2 style={{ fontSize: "3rem", fontWeight: 900, marginBottom: "0.5rem", color: "var(--text)" }}>{topEngineer.assignee}</h2>
                  <div className="flex gap-6" style={{ color: "var(--text-muted)" }}>
                    <span className="flex items-center gap-2 text-sm"><Zap className="w-4 h-4 text-indigo-500" /> {topEngineer.totalScore} Impact Points</span>
                    <span className="flex items-center gap-2 text-sm"><ShieldAlert className="w-4 h-4 text-red-500" /> {topEngineer.criticalCount} Critical Fixes</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Full Ranking */}
        <div style={{ background: "var(--card)", borderRadius: "1.5rem", boxShadow: "var(--shadow-sm)", border: "1px solid var(--border)", overflow: "hidden" }}>
          <table className="w-full text-left">
            <thead style={{ background: "var(--surface-2)", borderBottom: "1px solid var(--border)" }}>
              <tr>
                <th className="px-8 py-4 text-xs font-black text-[var(--text-muted)] uppercase">Rank</th>
                <th className="px-8 py-4 text-xs font-black text-[var(--text-muted)] uppercase">Engineer</th>
                <th className="px-8 py-4 text-xs font-black text-[var(--text-muted)] uppercase">Impact Score</th>
                <th className="px-8 py-4 text-xs font-black text-[var(--text-muted)] uppercase">Crit Rate</th>
                <th className="px-8 py-4 text-xs font-black text-[var(--text-muted)] uppercase text-right">Avg Velocity</th>
              </tr>
            </thead>
            <tbody style={{ borderTop: "1px solid var(--border)" }}>
              {engineers.map((eng, idx) => (
                <tr key={eng.assignee} style={{ borderBottom: "1px solid var(--border)" }} className="hover:bg-[var(--surface-glow)] transition-colors">
                  <td className="px-8 py-6">
                    <span className={`w-8 h-8 flex items-center justify-center rounded-lg font-black text-sm ${
                      idx === 0 ? 'bg-indigo-100 text-indigo-700' :
                      idx === 1 ? 'bg-purple-100 text-purple-700' :
                      idx === 2 ? 'bg-indigo-100 text-indigo-700' :
                      'text-[var(--text-muted)]'
                    }`}>
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="font-bold text-[var(--text)]">{eng.assignee}</div>
                    <div className="text-xs text-[var(--text-muted)]">{eng.completedCount} Tasks Completed</div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2">
                      <div style={{ width: 96, height: 8, background: "var(--surface-2)", borderRadius: "9999px", overflow: "hidden" }}>
                        <div className="bg-indigo-500 h-full" style={{ width: `${(eng.totalScore / topEngineer.totalScore) * 100}%` }} />
                      </div>
                      <span className="font-black text-[var(--text)]">{eng.totalScore}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className="text-sm font-bold text-[var(--text)]">{eng.criticalRate}%</span>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-2 text-[var(--text-muted)] text-sm">
                      <Clock className="w-3 h-3" />
                      {eng.avgDurationDays} Days
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
