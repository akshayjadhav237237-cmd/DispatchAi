"use client";

import { useEffect, useRef, useState } from "react";

const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: "#ff2d2d",
  HIGH: "#ffaa00",
  MODERATE: "#ccff00",
  LOW: "#00ff88",
};

const SEVERITY_BG: Record<string, string> = {
  CRITICAL: "rgba(255,45,45,0.18)",
  HIGH: "rgba(255,170,0,0.14)",
  MODERATE: "rgba(204,255,0,0.1)",
  LOW: "rgba(0,255,136,0.12)",
};

interface IncidentCardProps {
  incidentId: string;
  severity: string;
  createdAt: string;
  gps: { lat: number; lng: number };
  passengers: number;
  aiTriage?: string;
  vehicleNumber: string;
  selected: boolean;
  onClick: () => void;
}

function timeAgo(iso: string): string {
  if (!iso) return "just now";
  const ts = new Date(iso).getTime();
  if (isNaN(ts)) return "just now";
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 0) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

export default function IncidentCard({
  incidentId,
  severity,
  createdAt,
  gps,
  passengers,
  aiTriage,
  vehicleNumber,
  selected,
  onClick,
}: IncidentCardProps) {
  const [ago, setAgo] = useState(() => timeAgo(createdAt));
  const isCritical = severity === "CRITICAL";

  useEffect(() => {
    const t = setInterval(() => setAgo(timeAgo(createdAt)), 5000);
    return () => clearInterval(t);
  }, [createdAt]);

  const severityLower = severity.toLowerCase();

  return (
    <div
      onClick={onClick}
      style={{
        position: "relative",
        border: selected ? "1px solid var(--border-active)" : "1px solid var(--border-subtle)",
        borderLeft: selected ? `4px solid var(--color-cyan)` : `4px solid var(--color-${severityLower === 'moderate' ? 'cyan' : severityLower === 'high' ? 'amber' : severityLower})`,
        backgroundColor: selected ? "var(--bg-panel-hover)" : "var(--bg-panel)",
        boxShadow: selected ? "0 0 15px rgba(0, 229, 255, 0.1)" : "none",
        padding: "12px",
        cursor: "pointer",
        transition: "all 0.2s ease",
        fontFamily: "var(--font-mono)",
        overflow: "hidden",
        marginBottom: "8px",
      }}
    >
      {/* Background glow for critical */}
      {isCritical && !selected && (
        <div style={{
          position: "absolute", inset: 0,
          background: "linear-gradient(90deg, rgba(255,45,45,0.08) 0%, transparent 100%)",
          pointerEvents: "none",
          animation: "pulse-red 2.5s ease-in-out infinite",
        }} />
      )}

      {/* Selected animated progress line */}
      {selected && (
        <div style={{
          position: "absolute", bottom: 0, left: 0, height: "2px",
          background: "var(--color-cyan)",
          animation: "typewriter 2s linear infinite",
        }} />
      )}

      {/* HEADER SECTION */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "8px" }}>
        <div style={{ zIndex: 1 }}>
          <div style={{ fontSize: "14px", fontWeight: "bold", color: "#fff", letterSpacing: "1px", fontFamily: "var(--font-display)" }}>
            INCIDENT {incidentId}
          </div>
          <div style={{ fontSize: "10px", color: "var(--text-dim)", marginTop: "2px" }}>
            {ago}
          </div>
        </div>
        <div className={`badge-${severityLower}`} style={{ zIndex: 1 }}>
          {severity}
        </div>
      </div>

      {/* VEHICLE & GPS SECTION */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "8px", borderTop: "1px dotted rgba(255,255,255,0.1)", paddingTop: "8px", zIndex: 1, position: "relative" }}>
        <div>
          <div style={{ fontSize: "8px", color: "var(--text-dim)", letterSpacing: "1px", textTransform: "uppercase" }}>VEHICLE</div>
          <div style={{ fontSize: "11px", color: "var(--color-cyan)", fontWeight: "bold" }}>{vehicleNumber || 'UNKNOWN'}</div>
        </div>
        <div>
          <div style={{ fontSize: "8px", color: "var(--text-dim)", letterSpacing: "1px", textTransform: "uppercase" }}>LOCATION</div>
          <div style={{ fontSize: "11px", color: "var(--color-green)" }}>
            {gps ? `${gps.lat.toFixed(4)}N, ${gps.lng.toFixed(4)}E` : "Signal Lost"}
          </div>
        </div>
      </div>

      {/* METRICS SECTION */}
      <div style={{ display: "flex", gap: "12px", zIndex: 1, position: "relative" }}>
        <div>
          <span style={{ fontSize: "8px", color: "var(--text-dim)", marginRight: "4px" }}>PAX:</span>
          <span style={{ fontSize: "11px", color: "#fff" }}>{passengers || 1}</span>
        </div>
        <div style={{ flex: 1 }}>
          <span style={{ fontSize: "8px", color: "var(--text-dim)", marginRight: "4px" }}>TRIAGE:</span>
          <span style={{ fontSize: "10px", color: aiTriage ? "#00e5ff" : "var(--text-dim)", fontStyle: aiTriage ? "normal" : "italic" }}>
            {aiTriage ? "COMPLETED" : "PENDING..."}
          </span>
        </div>
      </div>

    </div>
  );
}
