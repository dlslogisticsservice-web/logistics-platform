"use client";

export default function DLSWatermark() {
  return (
    <div
      style={{
        position: "fixed",
        bottom: 20,
        right: 20,
        zIndex: 0,
        pointerEvents: "none",
        opacity: 0.045,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        gap: 4,
        userSelect: "none",
      }}
    >
      <svg width="72" height="72" viewBox="0 0 200 200" fill="none">
        <path d="M40 60 L120 60 L160 100 L120 140 L40 140 Z"
          stroke="currentColor" strokeWidth="12" fill="none"
          strokeLinejoin="round" strokeLinecap="round"/>
        <path d="M20 60 L80 60" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/>
        <path d="M20 80 L70 80" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/>
        <path d="M20 100 L60 100" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/>
        <path d="M20 120 L70 120" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/>
        <path d="M20 140 L80 140" stroke="currentColor" strokeWidth="8" strokeLinecap="round"/>
      </svg>
      <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 900, fontSize: 10, letterSpacing: "0.18em", color: "currentColor" }}>
        DYNAMIC LOGISTICS
      </div>
    </div>
  );
}
