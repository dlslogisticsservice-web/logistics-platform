"use client";

import React, { useState, useEffect } from 'react';
import { 
  AlertCircle, 
  RefreshCw, 
  CheckCircle, 
  Eye, 
  X,
  History,
  Info
} from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function DLQDashboard() {
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [resolveReason, setResolveReason] = useState('');
  const [isResolving, setIsResolving] = useState(false);

  // Mock admin context (In a real app, this would come from Auth)
  const adminId = "ADM-OPS-01";

  const fetchDLQ = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/events/dlq');
      const data = await res.json();
      setEvents(data);
    } catch (err) {
      console.error("Failed to fetch DLQ", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAuditLogs = async (id: string) => {
    try {
      const res = await fetch(`/api/audit-logs?entityId=${id}`);
      const data = await res.json();
      setAuditLogs(data);
    } catch (err) {
      console.error("Failed to fetch logs", err);
    }
  };

  useEffect(() => {
    fetchDLQ();
  }, []);

  const handleRetry = async (id: string) => {
    try {
      const res = await fetch(`/api/events/${id}/retry`, { 
        method: 'POST',
        body: JSON.stringify({ adminId, reason: "Manual retry from DLQ Dashboard" })
      });
      if (res.ok) {
        setEvents(prev => prev.filter(e => e.id !== id));
        setSelectedEvent(null);
      }
    } catch (err) {
      alert("Failed to retry event");
    }
  };

  const handleResolve = async (id: string) => {
    if (!resolveReason) {
      alert("A reason is required to resolve an event.");
      return;
    }
    try {
      const res = await fetch(`/api/events/${id}/resolve`, { 
        method: 'POST',
        body: JSON.stringify({ adminId, reason: resolveReason })
      });
      if (res.ok) {
        setEvents(prev => prev.filter(e => e.id !== id));
        setIsResolving(false);
        setResolveReason('');
        setSelectedEvent(null);
      }
    } catch (err) {
      alert("Failed to resolve event");
    }
  };

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg)", color: "var(--text)" }}>
      <div className="max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3" style={{ color: "var(--text)" }}>
              <AlertCircle className="w-8 h-8" style={{ color: "var(--danger)" }} />
              Dead Letter Queue
            </h1>
            <p style={{ color: "var(--text-muted)" }}>Traceable manual recovery for failed integration events</p>
          </div>
          <Button variant="ghost" size="sm" onClick={fetchDLQ}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </header>

        {/* Table */}
        <div className="ds-card overflow-hidden">
          <table className="w-full text-left">
            <thead style={{ background: "linear-gradient(180deg, var(--surface-2), var(--surface-1))", borderBottom: "1px solid var(--border)" }}>
              <tr>
                <th className="px-6 py-4 text-sm font-semibold" style={{ color: "var(--text-muted)" }}>Event Info</th>
                <th className="px-6 py-4 text-sm font-semibold" style={{ color: "var(--text-muted)" }}>Last Error</th>
                <th className="px-6 py-4 text-sm font-semibold" style={{ color: "var(--text-muted)" }}>Retries</th>
                <th className="px-6 py-4 text-sm font-semibold text-right" style={{ color: "var(--text-muted)" }}>Actions</th>
              </tr>
            </thead>
            <tbody style={{ borderColor: "var(--border)" }}>
              {events.map(event => (
                <tr key={event.id} className="transition-colors" style={{ borderBottom: "1px solid var(--border)" }} onMouseEnter={(e) => e.currentTarget.style.background = "var(--hover-overlay)"} onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}>
                  <td className="px-6 py-4">
                    <div className="font-bold" style={{ color: "var(--text)" }}>{event.eventType}</div>
                    <div className="text-xs font-mono" style={{ color: "var(--text-muted)" }}>{event.id}</div>
                  </td>
                  <td className="px-6 py-4 max-w-sm">
                    <div className="text-sm font-medium truncate" style={{ color: "var(--danger)" }}>{event.errorMessage}</div>
                  </td>
                  <td className="px-6 py-4 text-sm" style={{ color: "var(--text-muted)" }}>{event.retryCount} / 5</td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button 
                        variant="ghost"
                        size="icon"
                        onClick={() => { setSelectedEvent(event); fetchAuditLogs(event.id); }}
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRetry(event.id)}
                        title="Retry"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost"
                        size="icon"
                        onClick={() => { setSelectedEvent(event); setIsResolving(true); }}
                        title="Resolve"
                      >
                        <CheckCircle className="w-4 h-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Event Details & History */}
      {selectedEvent && !isResolving && (
        <div className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50" style={{ background: "rgba(5, 5, 8, 0.72)" }}>
          <div className="ds-modal rounded-3xl w-full max-w-4xl flex h-[80vh]">
            {/* Left: Payload */}
            <div className="flex-1 flex flex-col" style={{ borderRight: "1px solid var(--border)" }}>
              <div className="p-6" style={{ borderBottom: "1px solid var(--border)", background: "linear-gradient(180deg, var(--surface-2), var(--surface-1))", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h2 className="font-bold" style={{ color: "var(--text)" }}>Event Details</h2>
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" onClick={() => setShowHistory(!showHistory)} title="Toggle history">
                    <History className="w-5 h-5" />
                  </Button>
                </div>
              </div>
              <div className="p-6 flex-1 overflow-y-auto">
                <pre className="text-sm font-mono rounded-2xl p-6 overflow-x-auto" style={{ background: "var(--bg)", color: "var(--success)", boxShadow: "inset 0 0 0 1px var(--border)" }}>
                  {JSON.stringify(
                    typeof selectedEvent.payload === 'string' ? JSON.parse(selectedEvent.payload) : selectedEvent.payload,
                    null, 2
                  )}
                </pre>
              </div>
            </div>

            {/* Right: Audit Logs */}
            <div style={{ width: "320px", display: showHistory ? "block" : "none", background: "var(--surface-primary)", transition: "all 200ms ease" }}>
              <div className="p-6 font-bold" style={{ borderBottom: "1px solid var(--border)", color: "var(--text)" }}>Action History</div>
              <div className="p-4 space-y-4 overflow-y-auto" style={{ height: "calc(100% - 80px)", paddingBottom: "80px" }}>
                {auditLogs.map(log => (
                  <div key={log.id} className="ds-card p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 rounded-full" style={{ background: log.action === 'RETRY_EVENT' ? 'var(--success)' : 'var(--text-muted)' }} />
                      <span className="text-xs font-bold uppercase tracking-tight" style={{ color: "var(--text)" }}>{log.action.replace('_', ' ')}</span>
                    </div>
                    <p className="text-sm italic mb-2" style={{ color: "var(--text-muted)" }}>"{log.reason}"</p>
                    <div className="text-[10px] flex justify-between" style={{ color: "var(--text-muted)" }}>
                      <span>{log.adminId}</span>
                      <span>{new Date(log.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
                {auditLogs.length === 0 && <div className="text-center mt-10" style={{ color: "var(--text-muted)" }}>No history found</div>}
              </div>
            </div>

            {/* Close Button */}
            <Button variant="ghost" size="icon" onClick={() => setSelectedEvent(null)} className="absolute top-6 right-6" title="Close">
              <X className="w-6 h-6" />
            </Button>
          </div>
        </div>
      )}

      {/* Modal: Resolve with Reason */}
      {isResolving && selectedEvent && (
        <div className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50" style={{ background: "rgba(5, 5, 8, 0.72)" }}>
          <div className="ds-modal rounded-3xl w-full max-w-md p-8">
            <h2 className="text-2xl font-bold mb-2" style={{ color: "var(--text)" }}>Resolve Event</h2>
            <p className="text-sm mb-6" style={{ color: "var(--text-muted)" }}>Please provide a reason for manually resolving this failure. This will be logged for auditing.</p>
            
            <textarea 
              autoFocus
              className="w-full h-32 p-4 rounded-2xl focus:outline-none mb-6 ds-input"
              style={{ borderRadius: "10px", border: "1px solid var(--border)", background: "var(--input-bg)", color: "var(--text)" }}
              placeholder="e.g., Manual adjustment made in n8n, duplicate order..."
              value={resolveReason}
              onChange={(e) => setResolveReason(e.target.value)}
            />

            <div className="flex gap-3">
              <Button 
                variant="secondary"
                onClick={() => { setIsResolving(false); setResolveReason(''); }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button 
                variant="primary"
                onClick={() => handleResolve(selectedEvent.id)}
                className="flex-1"
              >
                Confirm Resolve
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
