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
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-[var(--card)] rounded-2xl shadow-xl w-full max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
              <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
                <h2 className="text-lg font-bold text-[var(--text)]">Execution History (Event: {selectedEventId?.slice(0, 8)})</h2>
                <Button variant="ghost" size="icon" onClick={() => setShowLogsModal(false)} title="Close">  
                  <X className="w-5 h-5" />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[var(--input-bg-alt)]">
                {logs.length === 0 ? <p className="text-center text-slate-400 py-12 italic text-sm">No history found for this event yet.</p> : (
                  logs.map((log, index) => (
                    <div key={log.id} className="ds-card rounded-xl overflow-hidden shadow-sm">
                      <div className="px-4 py-2 bg-[var(--bg)] border-b border-[var(--border)] flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--muted)]">Attempt #{log.attemptNumber}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${log.status === 'SUCCESS' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                          {log.status}
                        </span>
                      </div>
                      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 mb-1 uppercase">Payload Snapshot</p>
                          <pre className="text-[10px] bg-slate-900 text-slate-300 p-3 rounded-lg overflow-x-auto max-h-[150px]">
                            {JSON.stringify(JSON.parse(log.payloadSnapshot), null, 2)}
                          </pre>
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-slate-400 mb-1 uppercase">Error Details</p>
                          <div className={`text-[10px] p-3 rounded-lg border min-h-[50px] ${log.errorMessage ? 'bg-red-50 border-red-100 text-red-600 font-medium' : 'bg-green-50 border-green-100 text-green-600'}`}>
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
                        <span className="font-mono text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded border border-blue-100">
                          {event.eventType}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          event.status === 'COMPLETED' ? 'bg-green-100 text-green-700' :
                          event.status === 'FAILED_PERMANENT' ? 'bg-red-100 text-red-700' :
                          event.status === 'PROCESSING' ? 'bg-blue-100 text-blue-700 animate-pulse' :
                          'bg-amber-100 text-amber-700'
                        }`}>
                          {event.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[var(--muted)] text-xs font-medium">
                        {event.retryCount} attempts
                      </td>
                      <td className="px-6 py-4 text-[var(--muted)] text-[11px]">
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
