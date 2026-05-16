"use client";

import React, { useState, useEffect } from 'react';
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  User, 
  Calendar,
  Filter,
  Plus,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function EngineeringBacklog() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks${filter !== 'ALL' ? `?status=${filter}` : ''}`);
      const data = await res.json();
      setTasks(data.tasks);
      setStats(data.stats);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchTasks(); }, [filter]);

  const updateStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      if (res.ok) fetchTasks();
    } catch (err) { alert("Failed to update task"); }
  };

  return (
    <div className="ds-page-bg p-8 font-sans">
      <div className="max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Engineering Backlog</h1>
            <p className="text-[var(--muted)] mt-2">Managing reliability debt and incident action items</p>
          </div>
          
          <div className="flex gap-4">
            <div className="ds-card p-6 rounded-2xl flex items-center gap-6">
              <div>
                <div className="text-[10px] font-black text-slate-400 uppercase">Completion Rate</div>
                <div className="text-2xl font-black text-[var(--text)]">{stats?.completionRate}%</div>
              </div>
              <div className="w-px h-10 bg-[var(--border)]" />
              <div>
                <div className="text-[10px] font-black text-slate-400 uppercase">Open Tasks</div>
                <div className="text-2xl font-black text-[var(--text)]">{stats?.total - stats?.done}</div>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={fetchTasks} title="Refresh">
              <RefreshCw className={`w-5 h-5 text-[var(--muted)] ${loading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </header>

        {/* Filters & Actions */}
        <div className="flex justify-between items-center mb-8">
          <div className="flex gap-3">
            {['ALL', 'TODO', 'IN_PROGRESS', 'DONE'].map(s => (
              <Button
                key={s}
                variant={filter === s ? 'ghost' : 'secondary'}
                size="sm"
                onClick={() => setFilter(s)}
                className={filter === s ? 'ring-1 ring-[var(--text)] font-black' : ''}
              >
                {s.replace('_', ' ')}
              </Button>
            ))}
          </div>
        </div>

        {/* Task Grid */}
        <div className="grid grid-cols-1 gap-4">
          {tasks.map(task => (
            <div key={task.id} className="bg-[var(--card)] p-6 rounded-3xl border border-[var(--border)] shadow-sm hover:shadow-md transition-all group">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase ${
                      task.priority === 'CRITICAL' ? 'bg-red-100 text-red-700' :
                      task.priority === 'HIGH' ? 'bg-indigo-100 text-indigo-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {task.priority}
                    </span>
                    {task.incident && (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400">
                        <AlertCircle className="w-3 h-3" />
                        From {task.incident.type} Incident
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-bold text-[var(--text)] mb-2">{task.title}</h3>
                  <p className="text-[var(--muted)] text-sm mb-4 leading-relaxed">{task.description}</p>
                  
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                      <User className="w-3 h-3" />
                      {task.assigneeId || 'Unassigned'}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                      <Calendar className="w-3 h-3" />
                      {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No Due Date'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <select 
                    value={task.status}
                    onChange={(e) => updateStatus(task.id, e.target.value)}
                    className="px-4 py-2 bg-[var(--input-bg-alt)] border border-[var(--border)] rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[var(--border)] text-[var(--text)]"
                  >
                    <option value="TODO">TODO</option>
                    <option value="IN_PROGRESS">IN PROGRESS</option>
                    <option value="DONE">DONE</option>
                  </select>
                  {task.incidentId && (
                    <Button variant="ghost" size="sm" className="text-[10px]">
                      <ExternalLink className="w-3 h-3" /> VIEW INCIDENT
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {tasks.length === 0 && !loading && (
            <div className="py-20 text-center bg-[var(--card)] rounded-3xl border-2 border-dashed border-[var(--border)] text-[var(--muted)] italic">
              No tasks found in this category. Reliability debt is clear!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
