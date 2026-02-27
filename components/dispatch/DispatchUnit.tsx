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
  EN_ROUTE: { bg: "rgba(0,229,255,0.15)", color: "#00e5ff", blink: true },
  ON_SCENE: { bg: "rgba(0,255,136,0.2)", color: "#00ff88", blink: false },
  RESOLVED: { bg: "rgba(156,163,175,0.1)", color: "#6b7280", blink: false },
};

<<<<<<< HEAD
/** Default ETA seconds per unit type when server hasn't provided one yet */
const DEFAULT_ETA_SECS: Record<string, number> = {
  AMBULANCE: 390, // 6 min 30s
  POLICE: 255, // 4 min 15s
  FIRE: 420, // 7 min 00s
  AIR_AMBULANCE: 720, // 12 min 00s
};

/** Parse "4 min 12s" | "4m 12s" | "4:12" | "252" → total seconds */
function parseEta(eta: string, unitType?: string): number {
  if (!eta || eta === '0' || eta === 'ARRIVING') return 0;
  const trimmed = eta.trim();
  // "4:12" format
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
    const [m, s] = trimmed.split(':').map(Number);
    return m * 60 + s;
  }
  // Pure seconds
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  const m = trimmed.match(/(\d+)\s*(?:min|m)/);
  const s = trimmed.match(/(\d+)\s*s(?:ec)?/);
  const parsed = (m ? +m[1] * 60 : 0) + (s ? +s[1] : 0);
  return parsed;
=======
function getCalculatedEtaString(eta: string, type: string, dispatchedAt?: string): string {
  const dispMs = dispatchedAt ? new Date(dispatchedAt).getTime() : Date.now();
  const secondsSinceDispatch = (Date.now() - dispMs) / 1000;

  if ((!eta || eta === '0' || eta === 'ARRIVING') && secondsSinceDispatch < 30) {
    const defaultEtas: Record<string, string> = {
      'AMBULANCE': '6 min 30s',
      'POLICE': '4 min 15s',
      'FIRE': '7 min 00s',
      'AIR_AMBULANCE': '12 min 00s'
    };
    return defaultEtas[type] || '5 min 00s';
  }
  return eta || '5 min 00s';
}

/** Parse "4 min 12s" or "4m 12s" etc. → total seconds */
function parseEta(eta: string): number {
  if (!eta) return 0;
  if (eta === 'ARRIVING') return 0;
  const m = eta.match(/(\d+)\s*min/);
  const m2 = eta.match(/(\d+)m\s*(\d+)s/);
  const colon = eta.match(/(\d+):(\d+)/);
  const s = eta.match(/(\d+)\s*s(?:ec)?/);

  if (colon) return parseInt(colon[1]) * 60 + parseInt(colon[2]);
  if (m2) return parseInt(m2[1]) * 60 + parseInt(m2[2]);
  return (m ? +m[1] * 60 : 0) + (s ? +s[1] : 0);
>>>>>>> bb88f93 (fix: map tiles carto, eta countdown, dispatch ui polish)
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
<<<<<<< HEAD
=======
    // Calculate remaining seconds from dispatchedAt + eta total
    const effectiveEtaStr = getCalculatedEtaString(eta, type, dispatchedAt);
    const total = parseEta(effectiveEtaStr);
>>>>>>> bb88f93 (fix: map tiles carto, eta countdown, dispatch ui polish)
    const now = Date.now();
    const dispMs = dispatchedAt ? new Date(dispatchedAt).getTime() : now;
    const secondsSinceDispatch = (now - dispMs) / 1000;
    let parsedEta = parseEta(eta, type);

    // If ETA is 0/missing but just dispatched (<30s ago), use type-based default
    if (parsedEta === 0 && secondsSinceDispatch < 30) {
      parsedEta = DEFAULT_ETA_SECS[type] || 300;
    }

    const elapsed = Math.floor((now - dispMs) / 1000);
    const remaining = Math.max(0, parsedEta - elapsed);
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
  }, [status, eta, dispatchedAt, type]);

  function handleDispatch() {
    setStatus("DISPATCHED");
    socket?.emit("dispatch_unit", { incidentId, unitType: type, timestamp: new Date().toISOString() });
    onDispatched?.(type);
  }

  const color = UNIT_COLOR[type] || "#fff";
  const icon = UNIT_ICON[type] || "🚒";
  const name = UNIT_NAME[type] || type;
  const stCfg = STATUS_CONFIG[status] || STATUS_CONFIG.STANDBY;
  const isArriving = secs !== null && secs === 0 && status !== "ON_SCENE" && status !== "RESOLVED";
  const isOnScene = status === "ON_SCENE";
  const isResolved = status === "RESOLVED";
  const etaDisplay = isOnScene ? "ARRIVED ✓" : isResolved ? "RESOLVED ✓" : secs !== null ? fmtCountdown(secs) : eta || "—";
  const etaRed = secs !== null && secs > 0 && secs < 60 && !isOnScene && !isResolved;

  return (
    <div style={{
      border: `1px solid ${isResolved ? "#37415133" : color + "33"}`,
      backgroundColor: isResolved ? "rgba(55,65,81,0.05)" : `${color}08`,
      marginBottom: "8px",
      padding: "10px",
      opacity: isResolved ? 0.6 : 1,
      transition: "opacity 0.3s",
    }}>
      <style>{`
<<<<<<< HEAD
        @keyframes blinkBadge   { 0%,100%{opacity:1}55%{opacity:0.4} }
        @keyframes arrivePulse  { 0%,100%{box-shadow:0 0 4px #00ff88}50%{box-shadow:0 0 14px #00ff88,0 0 4px #00ff88} }
=======
        @keyframes blinkBadge { 0%,100%{opacity:1}55%{opacity:0.4} }
        @keyframes arrivePulse { 0%,100%{text-shadow: 0 0 8px rgba(0,255,136,0.8); transform:scale(1)} 50%{text-shadow: 0 0 16px rgba(0,255,136,1); transform:scale(1.05)} }
>>>>>>> bb88f93 (fix: map tiles carto, eta countdown, dispatch ui polish)
      `}</style>

      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "22px" }}>{icon}</span>
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, color, letterSpacing: "1.5px", fontFamily: "var(--font-mono, monospace)" }}>{name}</div>
            <div style={{
              fontSize: isOnScene || isResolved ? "14px" : "18px",
              fontWeight: 800,
              fontFamily: "var(--font-mono, monospace)",
              color: isOnScene ? "#00ff88" : isResolved ? "#6b7280" : isArriving ? "#00ff88" : etaRed ? "#ff2d2d" : color,
              lineHeight: 1.1,
              animation: isArriving ? "arrivePulse 1.2s ease-in-out infinite" : "none",
            }}>
              {etaDisplay}
            </div>
          </div>
          {/* Eta + pulsing arriving state */}
          <div>
            <div style={{ fontSize: "10px", fontWeight: 700, color, letterSpacing: "1.5px", fontFamily: "var(--font-mono, monospace)" }}>{name}</div>
            <div style={{
              fontSize: "18px",
              fontWeight: 800,
              fontFamily: "var(--font-mono, monospace)",
              color: secs === 0 ? "#00ff88" : etaRed ? "#ff2d2d" : color,
              lineHeight: 1.1,
              animation: secs === 0 ? "arrivePulse 1s ease-in-out infinite" : "none",
            }}>
              {etaDisplay}
            </div>
          </div>
        </div>

        {/* Unit Status Badge */}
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
