'use client';

import { useLiveTracking } from '@/hooks/useLiveTracking';

export function LiveFleetMonitor() {
  const { liveDrivers } = useLiveTracking();
  const activeDrivers = Object.values(liveDrivers);

  return (
    <div className="p-4 rounded-xl ds-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>Live Fleet</h2>
          <p className="text-xs" style={{ color: "var(--muted)" }}>Real-time driver location tracking</p>
        </div>
        <div className="flex items-center gap-2">
           <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>{activeDrivers.length} active</span>
           <span className="flex h-2.5 w-2.5 rounded-full animate-pulse" style={{ background: 'var(--success)' }}></span>
        </div>
      </div>

      {activeDrivers.length === 0 ? (
        <div className="py-8 text-center rounded-xl border border-dashed" style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))', borderColor: 'var(--border)' }}>
          <p className="text-sm" style={{ color: "var(--muted)" }}>No drivers currently broadcasting</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
          {activeDrivers.map((driver) => (
            <div 
              key={driver.driverId} 
              className="flex items-center justify-between p-3 rounded-xl border transition-all hover:shadow-md"
              style={{ background: 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))', borderColor: 'var(--border)' }}
            >
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full" style={{ background: 'rgba(255,106,61,0.12)' }}>
                  <svg className="w-4 h-4" style={{ color: 'var(--accent)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-sm" style={{ color: "var(--text)" }}>Driver {driver.driverId.slice(0, 8)}</p>
                  <p className="text-[10px] font-mono uppercase" style={{ color: "var(--muted)" }}>
                    {driver.location.lat.toFixed(6)}, {driver.location.lng.toFixed(6)}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium" style={{ background: 'rgba(255,106,61,0.10)', color: 'var(--accent)', border: '1px solid rgba(255,106,61,0.16)' }}>
                  {new Date(driver.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
