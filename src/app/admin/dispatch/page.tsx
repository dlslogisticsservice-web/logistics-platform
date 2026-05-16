"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Zap, RefreshCw, CheckCircle, AlertTriangle, Truck, Package, Eye } from "lucide-react";

type PendingOrder = {
  id: string; trackingId: string; customerName: string;
  deliveryAddress: string; governorate: string; codAmount: number; status: string;
};

type Assignment = {
  orderId: string; trackingId: string;
  driverId: string; driverName: string;
  distanceKm: number; score: number;
};

export default function DispatchPage() {
  const [pending, setPending]     = useState<PendingOrder[]>([]);
  const [preview, setPreview]     = useState<Assignment[]>([]);
  const [loading, setLoading]     = useState(true);
  const [running, setRunning]     = useState(false);
  const [maxOrders, setMaxOrders] = useState(5);
  const [result, setResult]       = useState<{ success: boolean; message: string } | null>(null);
  const mountedRef = useRef(false);
  const pendingAbortRef = useRef<AbortController | null>(null);
  const actionAbortRef = useRef<AbortController | null>(null);
  const pendingRequestIdRef = useRef(0);
  const actionRequestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      pendingAbortRef.current?.abort();
      actionAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    void fetchPending();
  }, []);

  const fetchPending = useCallback(async () => {
    pendingAbortRef.current?.abort();
    const controller = new AbortController();
    pendingAbortRef.current = controller;
    const requestId = ++pendingRequestIdRef.current;

    if (mountedRef.current) {
      setLoading(true);
    }

    try {
      const res  = await fetch("/api/orders?status=CREATED&limit=50", { signal: controller.signal });
      const data = await res.json();
      if (!mountedRef.current || requestId !== pendingRequestIdRef.current) {
        return;
      }
      setPending(data.data || data.orders || []);
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
    } finally {
      if (mountedRef.current && requestId === pendingRequestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  async function runPreview() {
    actionAbortRef.current?.abort();
    const controller = new AbortController();
    actionAbortRef.current = controller;
    const actionId = ++actionRequestIdRef.current;

    if (mountedRef.current) {
      setRunning(true);
      setResult(null);
    }

    try {
      const res  = await fetch("/api/dispatch/auto", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxOrdersPerDriver: maxOrders, dryRun: true }),
      });
      const data = await res.json();
      if (!mountedRef.current || actionId !== actionRequestIdRef.current) {
        return;
      }
      setPreview(data.assigned || []);
      setResult({ success: true, message: `Preview: ${data.assigned?.length || 0} orders would be assigned` });
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
      if (mountedRef.current && actionId === actionRequestIdRef.current) {
        setResult({ success: false, message: "Preview failed" });
      }
    } finally {
      if (mountedRef.current && actionId === actionRequestIdRef.current) {
        setRunning(false);
      }
    }
  }

  async function runDispatch() {
    if (!confirm(`Assign orders to drivers?`)) return;
    actionAbortRef.current?.abort();
    const controller = new AbortController();
    actionAbortRef.current = controller;
    const actionId = ++actionRequestIdRef.current;

    if (mountedRef.current) {
      setRunning(true);
      setResult(null);
    }

    try {
      const res  = await fetch("/api/dispatch/auto", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ maxOrdersPerDriver: maxOrders, dryRun: false }),
      });
      const data = await res.json();
      if (!mountedRef.current || actionId !== actionRequestIdRef.current) {
        return;
      }
      setResult({ success: true, message: data.message });
      setPreview([]);
      await fetchPending();
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        return;
      }
      if (mountedRef.current && actionId === actionRequestIdRef.current) {
        setResult({ success: false, message: "Dispatch failed" });
      }
    } finally {
      if (mountedRef.current && actionId === actionRequestIdRef.current) {
        setRunning(false);
      }
    }
  }

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900, color: "var(--text)", display: "flex", alignItems: "center", gap: 10 }}>
            <Zap size={22} color="#3b82f6" /> Smart Dispatch
          </h1>
          <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>Auto-assign orders to nearest available drivers</p>
        </div>
        <button onClick={fetchPending} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: "9px 14px", cursor: "pointer", color: "var(--muted)" }}>
          <RefreshCw size={16} />
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
        {[
          { label: "Pending Orders",       value: pending.length, color: "#3b82f6", Icon: Package },
          { label: "Preview Assignments",  value: preview.length, color: "#3b82f6", Icon: Eye     },
          { label: "Max Orders/Driver",    value: maxOrders,      color: "#8b5cf6", Icon: Truck   },
        ].map(({ label, value, color, Icon }) => (
          <div key={label} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: "14px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <p style={{ margin: 0, color: "var(--muted)", fontSize: 12 }}>{label}</p>
              <Icon size={16} color={color} />
            </div>
            <p style={{ margin: 0, fontSize: 22, fontWeight: 900, color }}>{value}</p>
          </div>
        ))}
      </div>

      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: "16px 20px", marginBottom: 16, display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div>
          <label style={{ display: "block", color: "var(--muted)", fontSize: 12, fontWeight: 600, marginBottom: 4 }}>MAX ORDERS PER DRIVER</label>
          <input type="number" min={1} max={20} value={maxOrders} onChange={e => setMaxOrders(Number(e.target.value))}
            style={{ width: 70, background: "var(--background)", border: "1px solid var(--border)", borderRadius: 10, padding: "8px 12px", color: "var(--text)", fontSize: 15, fontWeight: 700, textAlign: "center" }} />
        </div>
        <div style={{ display: "flex", gap: 8, flex: 1, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <button onClick={runPreview} disabled={running || pending.length === 0}
            style={{ display: "flex", alignItems: "center", gap: 6, background: "var(--background)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 18px", cursor: "pointer", color: "var(--text)", fontWeight: 700, fontSize: 13, opacity: (running || pending.length === 0) ? 0.5 : 1 }}>
            <Eye size={15} /> Preview
          </button>
          <button onClick={runDispatch} disabled={running || pending.length === 0}
            style={{ display: "flex", alignItems: "center", gap: 6, background: "#2563eb", border: "none", borderRadius: 12, padding: "10px 20px", cursor: "pointer", color: "#fff", fontWeight: 700, fontSize: 13, opacity: (running || pending.length === 0) ? 0.5 : 1 }}>
            <Zap size={15} /> {running ? "Running..." : "Run Auto-Dispatch"}
          </button>
        </div>
      </div>

      {result && (
        <div style={{ background: result.success ? "#052e16" : "#450a0a", border: `1px solid ${result.success ? "#16a34a" : "#991b1b"}`, borderRadius: 12, padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
          {result.success ? <CheckCircle size={16} color="#4ade80" /> : <AlertTriangle size={16} color="#f87171" />}
          <p style={{ margin: 0, fontWeight: 700, color: result.success ? "#4ade80" : "#f87171" }}>{result.message}</p>
        </div>
      )}

      {preview.length > 0 && (
        <div style={{ background: "var(--card)", border: "1px solid #3b82f6", borderRadius: 20, overflow: "hidden", marginBottom: 16 }}>
          <div style={{ padding: "12px 18px", borderBottom: "1px solid var(--border)", background: "#1e40af15" }}>
            <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: "#3b82f6" }}>Preview — {preview.length} assignments ready</h3>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "var(--background)", borderBottom: "1px solid var(--border)" }}>
                  {["Order","Driver","Distance","Score"].map(h => (
                    <th key={h} style={{ padding: "9px 14px", textAlign: "left", fontWeight: 700, color: "var(--muted)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map(a => (
                  <tr key={a.orderId} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "9px 14px", fontFamily: "monospace", color: "var(--primary)", fontWeight: 700 }}>{a.trackingId}</td>
                    <td style={{ padding: "9px 14px", color: "var(--text)", fontWeight: 600 }}>{a.driverName}</td>
                    <td style={{ padding: "9px 14px", color: "#3b82f6", fontWeight: 700 }}>{a.distanceKm} km</td>
                    <td style={{ padding: "9px 14px" }}>
                      <span style={{ background: a.score < 0.4 ? "#16a34a20" : a.score < 0.7 ? "#4f46e520" : "#ef444420", color: a.score < 0.4 ? "#16a34a" : a.score < 0.7 ? "#4f46e5" : "#ef4444", borderRadius: 8, padding: "2px 8px", fontWeight: 700, fontSize: 12 }}>
                        {a.score}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ padding: "12px 18px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "flex-end" }}>
            <button onClick={runDispatch} disabled={running}
              style={{ background: "#16a34a", border: "none", borderRadius: 10, padding: "10px 20px", color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              Confirm and Assign All
            </button>
          </div>
        </div>
      )}

      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 20, overflow: "hidden" }}>
        <div style={{ padding: "12px 18px", borderBottom: "1px solid var(--border)" }}>
          <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: "var(--text)" }}>Pending Orders ({pending.length})</h3>
        </div>
        {loading ? (
          <div style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>Loading...</div>
        ) : pending.length === 0 ? (
          <div style={{ padding: 32, textAlign: "center", color: "var(--muted)" }}>
            <CheckCircle size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
            <p>No pending orders</p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "var(--background)", borderBottom: "1px solid var(--border)" }}>
                  {["Tracking ID","Customer","Address","Governorate","COD","Status"].map(h => (
                    <th key={h} style={{ padding: "9px 14px", textAlign: "left", fontWeight: 700, color: "var(--muted)", whiteSpace: "nowrap" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pending.map(o => (
                  <tr key={o.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "9px 14px", fontFamily: "monospace", color: "var(--primary)", fontWeight: 700 }}>{o.trackingId}</td>
                    <td style={{ padding: "9px 14px", color: "var(--text)", fontWeight: 600 }}>{o.customerName}</td>
                    <td style={{ padding: "9px 14px", color: "var(--muted)", maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.deliveryAddress}</td>
                    <td style={{ padding: "9px 14px", color: "var(--muted)" }}>{o.governorate || "—"}</td>
                    <td style={{ padding: "9px 14px", color: "#93c5fd", fontWeight: 700 }}>{o.codAmount > 0 ? `${o.codAmount.toLocaleString()} EGP` : "—"}</td>
                    <td style={{ padding: "9px 14px" }}>
                      <span style={{ background: "#2563eb20", color: "#60a5fa", borderRadius: 8, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>{o.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
