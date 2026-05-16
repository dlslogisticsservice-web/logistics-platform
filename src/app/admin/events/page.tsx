'use client';

import { useEffect, useState } from 'react';
import BackButton from "@/components/admin/BackButton";
import { Button } from '@/components/ui/Button';
import { X } from 'lucide-react';

export default function EventsAdminPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [showLogsModal, setShowLogsModal] = useState(false);

  const fetchEvents = async () => {
    try {
      const res = await fetch('/api/events');
      if (!res.ok) throw new Error('Failed to fetch');
      const data = await res.json();
      setEvents(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLogs = async (id: string) => {
    setSelectedEventId(id);
    setShowLogsModal(true);
    setLogs([]);
    try {
      const res = await fetch(`/api/events/${id}/logs`);
      const data = await res.json();
      setLogs(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 8000); // Poll every 8 seconds
    return () => clearInterval(interval);
  }, []);

  const handleRetry = async (id: string) => {
    try {
      const res = await fetch(`/api/events/${id}/retry`, { method: 'PATCH' });
      if (res.ok) {
        // Optimistic UI update
        setEvents(prev => prev.map(e => e.id === id ? { ...e, status: 'PENDING', retryCount: 0 } : e));
      }
    } catch (err) {
      alert("Failed to queue retry");
    }
  };

  return (
    <div className="ds-page-bg p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <BackButton />
            <h1 className="text-2xl font-bold text-[var(--text)] mt-2">Operations: Event Monitor</h1>
            <p className="text-sm text-[var(--muted)] italic">Tracking all background side-effects (Finance, n8n, Notifications)</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse"></div>
            <span className="text-xs font-medium text-[var(--muted)] uppercase tracking-widest">Live Monitoring</span>
          </div>
        </div>

        {showLogsModal && (
          <div className="fixed inset-0 backdrop-blur-sm z-50 flex items-center justify-center p-4" style={{ background: "rgba(5, 5, 8, 0.72)" }}>
            <div className="ds-modal rounded-2xl w-full max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
              <div className="p-6" style={{ borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>Execution History (Event: {selectedEventId?.slice(0, 8)})</h2>
                <Button variant="ghost" size="icon" onClick={() => setShowLogsModal(false)} title="Close">  
                  <X className="w-5 h-5" />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-6" style={{ background: "var(--input-bg-alt)" }}>
                {logs.length === 0 ? <p className="text-center py-12 italic text-sm" style={{ color: "var(--text-muted)" }}>No history found for this event yet.</p> : (
                  logs.map((log, index) => (
                    <div key={log.id} className="ds-card rounded-xl overflow-hidden shadow-sm">
                      <div className="px-4 py-2" style={{ background: "var(--bg)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Attempt #{log.attemptNumber}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: log.status === 'SUCCESS' ? 'rgba(101,212,110,0.2)' : 'rgba(255,92,92,0.2)', color: log.status === 'SUCCESS' ? 'var(--success)' : 'var(--danger)' }}>
                          {log.status}
                        </span>
                      </div>
                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] font-bold mb-1 uppercase" style={{ color: "var(--text-muted)" }}>Payload Snapshot</p>
                          <pre className="text-[10px] p-3 rounded-lg overflow-x-auto max-h-[150px]" style={{ background: "var(--bg)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
                            {JSON.stringify(JSON.parse(log.payloadSnapshot), null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold mb-1 uppercase" style={{ color: "var(--text-muted)" }}>Error Details</p>
                          <div className="text-[10px] p-3 rounded-lg border min-h-[50px]" style={{ background: log.errorMessage ? 'rgba(255,92,92,0.15)' : 'rgba(101,212,110,0.15)', borderColor: log.errorMessage ? 'rgba(255,92,92,0.3)' : 'rgba(101,212,110,0.3)', color: log.errorMessage ? 'var(--danger)' : 'var(--success)', fontWeight: log.errorMessage ? '500' : 'normal' }}>
                            {log.errorMessage || 'No errors reported'}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        <div className="bg-[var(--card)] rounded-2xl shadow-sm border border-[var(--border)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--bg)] border-b border-[var(--border)] text-[var(--muted)] font-semibold uppercase tracking-tighter">
                <tr>
                  <th className="px-6 py-4">Event Type</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Attempts</th>
                  <th className="px-6 py-4">Time</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {loading && events.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">
                      Fetching outbox logs...
                    </td>
                  </tr>
                ) : events.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">
                      No events found in the outbox.
                    </td>
                  </tr>
                ) : (
                  events.map((event) => (
                    <tr key={event.id} className="hover:bg-[var(--hover-overlay)] transition-colors group">
                      <td className="px-6 py-4">
                        <span className="font-mono text-[10px] font-bold px-2 py-1 rounded" style={{ background: "rgba(100,180,255,0.2)", color: "rgba(100,180,255,0.8)", border: "1px solid rgba(100,180,255,0.3)" }}>
                          {event.eventType}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase" style={{
                          background: event.status === 'COMPLETED' ? 'rgba(101,212,110,0.2)' :
                          event.status === 'FAILED_PERMANENT' ? 'rgba(255,92,92,0.2)' :
                          event.status === 'PROCESSING' ? 'rgba(255,179,71,0.2)' :
                          'rgba(255,179,71,0.2)',
                          color: event.status === 'COMPLETED' ? 'var(--success)' :
                          event.status === 'FAILED_PERMANENT' ? 'var(--danger)' :
                          event.status === 'PROCESSING' ? 'var(--warning)' :
                          'var(--warning)'
                        }}>
                          {event.status === 'PROCESSING' && <span className="animate-pulse inline-block mr-1">●</span>}
                          {event.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                        {event.retryCount} attempts
                      </td>
                      <td className="px-6 py-4 text-[11px]" style={{ color: "var(--text-muted)" }}>
                        {new Date(event.createdAt).toLocaleTimeString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-3">
                           <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => fetchLogs(event.id)}
                          >
                            View History
                          </Button>
                          {event.status.includes('FAILED') && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleRetry(event.id)}
                            >
                              RE-QUEUE
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
