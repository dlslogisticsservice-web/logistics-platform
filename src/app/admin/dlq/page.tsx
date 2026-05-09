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
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
              <AlertCircle className="w-8 h-8 text-red-500" />
              Dead Letter Queue
            </h1>
            <p className="text-gray-500">Traceable manual recovery for failed integration events</p>
          </div>
          <Button variant="ghost" size="sm" onClick={fetchDLQ}>
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </header>

        {/* Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600">Event Info</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600">Last Error</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600">Retries</th>
                <th className="px-6 py-4 text-sm font-semibold text-gray-600 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {events.map(event => (
                <tr key={event.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-bold text-gray-900">{event.eventType}</div>
                    <div className="text-xs text-gray-400 font-mono">{event.id}</div>
                  </td>
                  <td className="px-6 py-4 max-w-sm">
                    <div className="text-sm text-red-600 font-medium truncate">{event.errorMessage}</div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">{event.retryCount} / 5</td>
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
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl flex h-[80vh]">
            {/* Left: Payload */}
            <div className="flex-1 flex flex-col border-r border-gray-100">
              <div className="p-6 border-b flex justify-between items-center bg-gray-50">
                <h2 className="font-bold text-gray-900">Event Details</h2>
                <div className="flex gap-2">
                  <Button variant="ghost" size="icon" onClick={() => setShowHistory(!showHistory)} title="Toggle history">
                    <History className="w-5 h-5" />
                  </Button>
                </div>
              </div>
              <div className="p-6 flex-1 overflow-y-auto">
                <pre className="bg-gray-900 text-green-400 p-6 rounded-2xl text-sm font-mono shadow-inner">
                  {JSON.stringify(
                    typeof selectedEvent.payload === 'string' ? JSON.parse(selectedEvent.payload) : selectedEvent.payload,
                    null, 2
                  )}
                </pre>
              </div>
            </div>

            {/* Right: Audit Logs */}
            <div className={`w-80 bg-gray-50 transition-all ${showHistory ? 'block' : 'hidden'}`}>
              <div className="p-6 border-b font-bold text-gray-900">Action History</div>
              <div className="p-4 space-y-4 overflow-y-auto h-full pb-20">
                {auditLogs.map(log => (
                  <div key={log.id} className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <div className={`w-2 h-2 rounded-full ${log.action === 'RETRY_EVENT' ? 'bg-green-500' : 'bg-gray-500'}`} />
                      <span className="text-xs font-bold uppercase tracking-tight">{log.action.replace('_', ' ')}</span>
                    </div>
                    <p className="text-sm text-gray-600 italic mb-2">"{log.reason}"</p>
                    <div className="text-[10px] text-gray-400 flex justify-between">
                      <span>{log.adminId}</span>
                      <span>{new Date(log.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
                {auditLogs.length === 0 && <div className="text-center text-gray-400 mt-10">No history found</div>}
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
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Resolve Event</h2>
            <p className="text-gray-500 mb-6 text-sm">Please provide a reason for manually resolving this failure. This will be logged for auditing.</p>
            
            <textarea 
              autoFocus
              className="w-full h-32 p-4 border border-gray-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 mb-6"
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
