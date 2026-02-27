"use client";

import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";

const UNIT_ICON: Record<string, string> = {
  AMBULANCE: "🚑",
  POLICE: "🚓",
  FIRE: "🚒",
  AIR_AMBULANCE: "🚁",
};

const UNIT_NAME: Record<string, string> = {
  AMBULANCE: "AMBULANCE",
  POLICE: "POLICE",
  FIRE: "FIRE & RESCUE",
  AIR_AMBULANCE: "AIR AMBULANCE",
};

const UNIT_COLOR: Record<string, string> = {
  AMBULANCE: "#ffaa00",
  POLICE: "#00aaff",
  FIRE: "#ff2d2d",
  AIR_AMBULANCE: "#00e5ff",
};

const STATUS_CONFIG: Record<string, { bg: string; color: string; blink: boolean }> = {
  STANDBY: { bg: "rgba(156,163,175,0.15)", color: "#9ca3af", blink: false },
  DISPATCHED: { bg: "rgba(255,170,0,0.15)", color: "#ffaa00", blink: true },
  EN_ROUTE: { bg: "rgba(0,255,136,0.15)", color: "#00ff88", blink: true },
  ON_SCENE: { bg: "rgba(0,255,136,0.2)", color: "#00ff88", blink: false },
};

/** Parse "4 min 12s" or "4m 12s" etc. → total seconds */
function parseEta(eta: string): number {
  if (!eta) return 0;
  const m = eta.match(/(\d+)\s*min/);
  const s = eta.match(/(\d+)\s*s(?:ec)?/);
  return (m ? +m[1] * 60 : 0) + (s ? +s[1] : 0);
}

function fmtCountdown(secs: number): string {
  if (secs <= 0) return "ARRIVING";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

interface DispatchUnitProps {
  incidentId: string;
  type: string;
  eta: string;
  status: string;
  missionBrief: string;
  dispatchedAt?: string;
  socket: Socket | null;
  onDispatched?: (type: string) => void;
}

export default function DispatchUnit({
  incidentId,
  type,
  eta,
  status: initialStatus,
  missionBrief,
  dispatchedAt,
  socket,
  onDispatched,
}: DispatchUnitProps) {
  const [status, setStatus] = useState(initialStatus);
  const [secs, setSecs] = useState<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Sync status from parent (socket updates)
  useEffect(() => {
    setStatus(initialStatus);
  }, [initialStatus]);

  // Start countdown only after DISPATCHED or EN_ROUTE
  useEffect(() => {
    if (status === "STANDBY") {
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
      setSecs(null);
      return;
    }
    // Calculate remaining seconds from dispatchedAt + eta total
    const total = parseEta(eta);
    const now = Date.now();
    const dispMs = dispatchedAt ? new Date(dispatchedAt).getTime() : now;
    const elapsed = Math.floor((now - dispMs) / 1000);
    const remaining = Math.max(0, total - elapsed);
    setSecs(remaining);

    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setSecs(prev => {
        if (prev === null || prev <= 0) return 0;
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null; }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, eta, dispatchedAt]);

  function handleDispatch() {
    setStatus("DISPATCHED");
    socket?.emit("dispatch_unit", { incidentId, unitType: type, timestamp: new Date().toISOString() });
    onDispatched?.(type);
  }

  const color = UNIT_COLOR[type] || "#fff";
  const icon = UNIT_ICON[type] || "🚒";
  const name = UNIT_NAME[type] || type;
  const stCfg = STATUS_CONFIG[status] || STATUS_CONFIG.STANDBY;
  const etaDisplay = secs !== null ? fmtCountdown(secs) : eta || "—";
  const etaRed = secs !== null && secs > 0 && secs < 60;

  return (
    <div style={{
      border: `1px solid ${color}33`,
      backgroundColor: `${color}08`,
      marginBottom: "8px",
      padding: "10px",
    }}>
      <style>{`
        @keyframes blinkBadge { 0%,100%{opacity:1}55%{opacity:0.4} }
      `}</style>

      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "22px" }}>{icon}</span>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, color, letterSpacing: "1.5px", fontFamily: "var(--font-mono, monospace)" }}>{name}</div>
            <div style={{
              fontSize: "18px",
              fontWeight: 800,
              fontFamily: "var(--font-mono, monospace)",
              color: secs === 0 ? "#00ff88" : etaRed ? "#ff2d2d" : color,
              lineHeight: 1.1,
            }}>
              {etaDisplay}
            </div>
          </div>
        </div>
        <span style={{
          fontSize: "8px",
          padding: "3px 7px",
          letterSpacing: "1.5px",
          backgroundColor: stCfg.bg,
          color: stCfg.color,
          border: `1px solid ${stCfg.color}55`,
          fontFamily: "var(--font-mono, monospace)",
          animation: stCfg.blink ? "blinkBadge 1.2s ease-in-out infinite" : "none",
        }}>{status.replace("_", " ")}</span>
      </div>

      {/* Mission brief */}
      <div style={{ fontSize: "9px", color: "var(--text-dim)", lineHeight: 1.5, marginBottom: "8px" }}>
        {missionBrief?.slice(0, 100)}{(missionBrief?.length || 0) > 100 ? "…" : ""}
      </div>

      {/* Dispatch button */}
      {status === "STANDBY" ? (
        <button
          onClick={handleDispatch}
          style={{
            width: "100%",
            padding: "7px",
            backgroundColor: color,
            color: "#000",
            border: "none",
            fontSize: "9px",
            letterSpacing: "2px",
            cursor: "pointer",
            fontFamily: "var(--font-mono, monospace)",
            fontWeight: 700,
          }}
        >
          [ DISPATCH ]
        </button>
      ) : (
        <div style={{
          textAlign: "center",
          padding: "6px",
          fontSize: "9px",
          letterSpacing: "1.5px",
          color: "#00ff88",
          border: "1px solid #00ff8833",
          fontFamily: "var(--font-mono, monospace)",
        }}>
          ✓ {status.replace("_", " ")}
        </div>
      )}
    </div>
  );
}
