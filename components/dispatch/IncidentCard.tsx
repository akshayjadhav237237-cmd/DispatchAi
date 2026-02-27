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

  const color = SEVERITY_COLORS[severity] || "#9ca3af";
  const bg = SEVERITY_BG[severity] || "rgba(255,255,255,0.05)";

  return (
    <div
      onClick={onClick}
      style={{
        padding: "12px 14px",
        borderBottom: "1px solid var(--border)",
        borderLeft: selected
          ? "3px solid var(--cyan, #00e5ff)"
          : isCritical
            ? "3px solid #ff2d2d"
            : "3px solid transparent",
        cursor: "pointer",
        backgroundColor: selected ? "rgba(0,229,255,0.05)" : isCritical ? "rgba(255,45,45,0.04)" : "transparent",
        transition: "background 0.15s",
        animation: isCritical && !selected ? "criticalPulse 2.5s ease-in-out infinite" : "none",
      }}
    >
      <style>{`@keyframes criticalPulse { 0%,100%{border-left-color:#ff2d2d}50%{border-left-color:#ff7777} }`}</style>
      {/* Row 1: severity badge + time */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
        <span style={{
          backgroundColor: bg,
          color,
          border: `1px solid ${color}55`,
          borderRadius: "2px",
          fontSize: "9px",
          fontWeight: 700,
          letterSpacing: "1.5px",
          padding: "2px 6px",
          fontFamily: "var(--font-mono, monospace)",
          boxShadow: isCritical ? "0 0 8px rgba(255,45,45,0.5)" : "none",
        }}>{severity}</span>
        <span style={{ fontSize: "9px", color: "var(--text-dim)", fontFamily: "var(--font-mono, monospace)" }}>{ago}</span>
      </div>

      {/* Row 2: incident ID */}
      <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text)", letterSpacing: "0.5px", marginBottom: "3px", fontFamily: "var(--font-mono, monospace)" }}>
        {incidentId}
      </div>

      {/* Row 3: location + passengers */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
        <span style={{ fontSize: "10px", color: "var(--text-dim)" }}>
          📍 {gps.lat.toFixed(3)}°N, {gps.lng.toFixed(3)}°E
        </span>
        <span style={{ fontSize: "10px", color: "var(--text-dim)" }}>👤 {passengers}</span>
      </div>

      {/* Row 4: vehicle + triage status */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "9px", color: "#4b5563", fontFamily: "var(--font-mono, monospace)" }}>{vehicleNumber}</span>
        <span style={{
          fontSize: "8px",
          padding: "1px 5px",
          letterSpacing: "1px",
          backgroundColor: aiTriage ? "rgba(0,255,136,0.1)" : "rgba(255,170,0,0.1)",
          color: aiTriage ? "#00ff88" : "#ffaa00",
          border: `1px solid ${aiTriage ? "#00ff8844" : "#ffaa0044"}`,
        }}>
          {aiTriage ? "AI TRIAGED" : "PROCESSING"}
        </span>
      </div>
    </div>
  );
}
