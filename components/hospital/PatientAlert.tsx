"use client";

/**
 * PatientAlert — used by the hospital layout stub.
 * Displays a minimal incoming patient alert card.
 */

const SEV_COLORS: Record<string, { text: string; border: string; bg: string }> = {
  CRITICAL: { text: "#cc0000", border: "#ff2d2d", bg: "#fff0f0" },
  HIGH: { text: "#c45300", border: "#ff7a1a", bg: "#fff8f0" },
  MODERATE: { text: "#7a6000", border: "#f0b800", bg: "#fffbf0" },
  LOW: { text: "#006b3c", border: "#00a86b", bg: "#f0fff8" },
};

interface PatientAlertProps {
  incidentId: string;
  etaMinutes: number;
  severity: "CRITICAL" | "HIGH" | "MODERATE" | "LOW";
  probableInjuries: string;
}

export default function PatientAlert({ incidentId, etaMinutes, severity, probableInjuries }: PatientAlertProps) {
  const s = SEV_COLORS[severity] || SEV_COLORS.MODERATE;
  return (
    <div style={{ background: "#fff", border: `2px solid ${s.border}`, borderLeft: `5px solid ${s.border}`, padding: "14px 16px", fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <span style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}`, fontSize: "10px", fontWeight: 700, letterSpacing: "1.5px", padding: "2px 8px", borderRadius: "2px" }}>{severity}</span>
        <span style={{ fontSize: "22px", fontWeight: 800, color: etaMinutes <= 3 ? "#cc0000" : "#00a86b", fontVariantNumeric: "tabular-nums" }}>
          {etaMinutes}m
        </span>
      </div>
      <div style={{ fontSize: "11px", fontWeight: 700, color: "#374151", marginBottom: "4px", fontFamily: "'Courier New', monospace" }}>{incidentId}</div>
      <div style={{ fontSize: "11px", color: "#6b7280", lineHeight: 1.5 }}>{probableInjuries}</div>
    </div>
  );
}
