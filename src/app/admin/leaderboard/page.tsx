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
              <Trophy className="w-10 h-10 text-amber-500" />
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
          <div className="bg-slate-900 rounded-[3rem] p-10 text-white mb-12 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-12 opacity-10 group-hover:opacity-20 transition-opacity">
              <Crown className="w-64 h-64 rotate-12" />
            </div>
            
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 text-slate-900 rounded-full text-xs font-black uppercase mb-6">
                <Crown className="w-4 h-4" /> Current Champion
              </div>
              
              <div className="flex items-center gap-8">
                <div className="w-32 h-32 bg-slate-800 rounded-full flex items-center justify-center border-4 border-amber-500/30">
                  <span className="text-4xl font-black text-amber-400">{topEngineer.assignee.substring(0, 2).toUpperCase()}</span>
                </div>
                <div>
                  <h2 className="text-5xl font-black mb-2">{topEngineer.assignee}</h2>
                  <div className="flex gap-6 text-slate-400">
                    <span className="flex items-center gap-2 text-sm"><Zap className="w-4 h-4 text-amber-400" /> {topEngineer.totalScore} Impact Points</span>
                    <span className="flex items-center gap-2 text-sm"><ShieldAlert className="w-4 h-4 text-red-400" /> {topEngineer.criticalCount} Critical Fixes</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Full Ranking */}
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-[var(--border)]">
              <tr>
                <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase">Rank</th>
                <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase">Engineer</th>
                <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase">Impact Score</th>
                <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase">Crit Rate</th>
                <th className="px-8 py-4 text-xs font-black text-slate-400 uppercase text-right">Avg Velocity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {engineers.map((eng, idx) => (
                <tr key={eng.assignee} className="hover:bg-slate-50 transition-colors">
                  <td className="px-8 py-6">
                    <span className={`w-8 h-8 flex items-center justify-center rounded-lg font-black text-sm ${
                      idx === 0 ? 'bg-amber-100 text-amber-700' :
                      idx === 1 ? 'bg-slate-200 text-slate-600' :
                      idx === 2 ? 'bg-orange-100 text-orange-700' :
                      'text-slate-400'
                    }`}>
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="font-bold text-[var(--text)]">{eng.assignee}</div>
                    <div className="text-xs text-slate-400">{eng.completedCount} Tasks Completed</div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2">
                      <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-indigo-500 h-full" style={{ width: `${(eng.totalScore / topEngineer.totalScore) * 100}%` }} />
                      </div>
                      <span className="font-black text-slate-700">{eng.totalScore}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className="text-sm font-bold text-slate-600">{eng.criticalRate}%</span>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-2 text-slate-500 text-sm">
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
