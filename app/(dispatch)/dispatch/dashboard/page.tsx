"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import toast from "react-hot-toast";
import dynamic from "next/dynamic";
import IncidentCard from "@/components/dispatch/IncidentCard";
import DispatchUnit from "@/components/dispatch/DispatchUnit";
import AITriageBox from "@/components/dispatch/AITriageBox";

const LeafletMap = dynamic(() => import("@/components/dispatch/LeafletMap"), {
  ssr: false,
  loading: () => (
    <div style={{ height: "350px", backgroundColor: "#020409", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <span style={{ fontSize: "10px", letterSpacing: "2px", color: "var(--text-dim)" }}>MAP LOADING…</span>
    </div>
  ),
});

// ─── Types ────────────────────────────────────────────────────────────────────

interface DispatchedUnit {
  type: string;
  eta: string;
  status: string;
  missionBrief: string;
  priority: number;
  dispatchedAt: string;
}

interface Incident {
  _id?: string;
  incidentId: string;
  vehicleNumber: string;
  gps: { lat: number; lng: number };
  gforce: number;
  passengers: number;
  severity: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  aiTriage: string;
  aiTriageJson?: {
    immediateRisks?: string[];
    fireRisk?: boolean;
    extractionNeeded?: boolean;
    airAmbulanceNeeded?: boolean;
    hospitalPrep?: string;
    confidence?: number;
    hindiSummary?: string;
  };
  dispatchedUnits: DispatchedUnit[];
  hospitalAlerted: boolean;
  hospitalPrep: string;
  status: string;
  triggerType: string;
  createdAt: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const API = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

const DEMO_LOCATIONS = [
  { name: "Pune Highway", lat: 18.5204, lng: 73.8567 },
  { name: "Mumbai-Pune Expressway", lat: 18.7548, lng: 73.4089 },
  { name: "Nashik Road", lat: 19.9975, lng: 73.7898 },
  { name: "Talegaon", lat: 19.0048, lng: 73.7793 },
  { name: "Lonavala", lat: 18.7481, lng: 73.4072 },
];

const DEMO_VEHICLES = ["MH12-AB-1234", "MH14-XY-5678", "MH01-CD-9012"];

const STATUS_ORDER: Record<string, number> = {
  DETECTED: 0, TRIAGING: 1, DISPATCHED: 2, EN_ROUTE: 3, ON_SCENE: 4, RESOLVED: 5,
};

const SEV_SORT: Record<string, number> = {
  CRITICAL: 0, HIGH: 1, MODERATE: 2, LOW: 3,
};

const PHASE_STEPS = [
  { key: "DETECTED", label: "DETECTED" },
  { key: "TRIAGING", label: "TRIAGED" },
  { key: "DISPATCHED", label: "DISPATCHED" },
  { key: "EN_ROUTE", label: "EN ROUTE" },
  { key: "ON_SCENE", label: "ON SCENE" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 880;
    osc.type = "square";
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.35);
    setTimeout(() => ctx.close(), 600);
  } catch { /* browser policy */ }
}

function sortIncidents(list: Incident[]): Incident[] {
  return [...list].sort((a, b) => {
    const sevDiff = (SEV_SORT[a.severity] ?? 9) - (SEV_SORT[b.severity] ?? 9);
    if (sevDiff !== 0) return sevDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function PhaseBar({ status }: { status: string }) {
  const resolved = status === "RESOLVED";
  const currentIdx = resolved ? PHASE_STEPS.length : (STATUS_ORDER[status] ?? 0);

  return (
    <div style={{ display: "flex", alignItems: "stretch", gap: "0", flex: 1 }}>
      {PHASE_STEPS.map((step, i) => {
        const done = resolved || i < currentIdx;
        const active = !resolved && i === currentIdx;
        return (
          <div key={step.key} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ height: "3px", width: "100%", position: "relative", backgroundColor: done ? "#00ff88" : active ? "var(--cyan, #00e5ff)" : "var(--border, #111827)", transition: "background-color 0.4s" }}>
              {active && (
                <div style={{
                  position: "absolute", right: 0, top: "50%", transform: "translate(50%,-50%)",
                  width: "8px", height: "8px", borderRadius: "50%",
                  backgroundColor: "var(--cyan, #00e5ff)",
                  boxShadow: "0 0 10px var(--cyan, #00e5ff)",
                  animation: "phaseDot 1.2s ease-in-out infinite",
                }} />
              )}
            </div>
            <span style={{ fontSize: "7px", marginTop: "3px", letterSpacing: "0.8px", color: done ? "#00ff88" : active ? "var(--cyan, #00e5ff)" : "#374151", fontFamily: "var(--font-mono, monospace)", whiteSpace: "nowrap" }}>
              {(done || active) && !active ? "✓ " : ""}{step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <>
      {[0, 1, 2].map(i => (
        <div key={i} style={{ padding: "12px 14px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ height: "14px", backgroundColor: "#111827", borderRadius: "2px", marginBottom: "8px", width: "60%", animation: "skelPulse 1.4s ease-in-out infinite" }} />
          <div style={{ height: "11px", backgroundColor: "#0a0f1a", borderRadius: "2px", marginBottom: "5px", animation: "skelPulse 1.4s 0.2s ease-in-out infinite" }} />
          <div style={{ height: "9px", backgroundColor: "#0a0f1a", borderRadius: "2px", width: "75%", animation: "skelPulse 1.4s 0.4s ease-in-out infinite" }} />
        </div>
      ))}
    </>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function DispatchDashboard() {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [filter, setFilter] = useState<"ALL" | "CRITICAL" | "HIGH" | "MODERATE">("ALL");
  const [flashAlert, setFlashAlert] = useState(false);
  const [hospitalSent, setHospitalSent] = useState(false);
  const [hospitalSentAt, setHospitalSentAt] = useState<string | null>(null);

  // Initialise socket once
  useEffect(() => {
    const s = io(API, { transports: ["websocket", "polling"] });
    socketRef.current = s;

    const onConnect = () => setIsConnected(true);
    const onDisconnect = () => setIsConnected(false);

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.emit("join_room", "dispatch_operators");

    const onNewIncident = (inc: Incident) => {
      beep();
      setFlashAlert(true);
      setTimeout(() => setFlashAlert(false), 2000);
      const district = inc.gps ? "Maharashtra" : "Maharashtra";
      toast.custom(
        () => (
          <div style={{ background: "#0b1118", borderLeft: "4px solid #ff2d2d", color: "#ff2d2d", padding: "12px 18px", fontFamily: "var(--font-mono, monospace)", fontSize: "12px", letterSpacing: "1px" }}>
            🚨 NEW INCIDENT — {inc.severity} | {district}
          </div>
        ),
        { duration: 5000, position: "top-right" }
      );
      setIncidents(prev => {
        const id = inc.incidentId || inc._id;
        const exists = prev.find(i => (i.incidentId || i._id) === id);
        const next = exists ? prev.map(i => (i.incidentId || i._id) === id ? inc : i) : [inc, ...prev];
        return sortIncidents(next);
      });
      setSelected(prev => prev ?? inc);   // Auto-select only if nothing selected
    };

    const onStatusUpdate = (inc: Incident) => {
      const id = inc.incidentId || inc._id;
      setIncidents(prev => sortIncidents(prev.map(i => (i.incidentId || i._id) === id ? inc : i)));
      setSelected(prev => (prev?.incidentId || prev?._id) === id ? inc : prev);
    };

    const onIncidentTriaged = (inc: Incident) => {
      const id = inc.incidentId || inc._id;
      setIncidents(prev => sortIncidents(prev.map(i => (i.incidentId || i._id) === id ? inc : i)));
      setSelected(prev => (prev?.incidentId || prev?._id) === id ? inc : prev);
    };

    s.on("new_incident", onNewIncident);
    s.on("status_update", onStatusUpdate);
    s.on("incident_triaged", onIncidentTriaged);
    s.on("incident_resolved", onStatusUpdate);

    // Load existing incidents
    setLoading(true);
    fetch(`${API}/api/incidents/active`)
      .then(r => r.json())
      .then(d => {
        if (d.ok && Array.isArray(d.incidents) && d.incidents.length) {
          const sorted = sortIncidents(d.incidents);
          setIncidents(sorted);
          setSelected(sorted[0]);
        }
      })
      .catch(() => { /* in-memory ok */ })
      .finally(() => setLoading(false));

    return () => {
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.off("new_incident", onNewIncident);
      s.off("status_update", onStatusUpdate);
      s.off("incident_triaged", onIncidentTriaged);
      s.off("incident_resolved", onStatusUpdate);
      s.disconnect();
    };
  }, []);

  // Reset hospital state when selected incident changes
  useEffect(() => {
    if (selected?.hospitalAlerted) {
      setHospitalSent(true);
      setHospitalSentAt(null);
    } else {
      setHospitalSent(false);
      setHospitalSentAt(null);
    }
  }, [selected?.incidentId, selected?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function sendHospitalAlert() {
    if (!selected || hospitalSent) return;
    const id = selected.incidentId || selected._id;
    socketRef.current?.emit("send_hospital_alert", { incidentId: id });
    try {
      await fetch(`${API}/api/incident/${id}/hospital-alert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prep: selected.hospitalPrep }),
      });
    } catch { /* best-effort */ }
    setHospitalSent(true);
    setHospitalSentAt(new Date().toLocaleTimeString("en-IN"));
  }

  async function resolveIncident() {
    if (!selected || selected.status === "RESOLVED") return;
    socketRef.current?.emit("resolve_incident", selected);
    const id = selected.incidentId || selected._id;
    try {
      await fetch(`${API}/api/incident/${id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ details: "Resolved by Dispatch" }),
      });
    } catch { /* best-effort */ }
    setFilter("ALL");
  }

  const filtered = filter === "ALL" ? incidents : incidents.filter(i => i.severity === filter);

  // Map the incident to the same shape LeafletMap expects
  const mapIncident = selected ? {
    incidentId: selected.incidentId || selected._id || "",
    gps: selected.gps,
    dispatchedUnits: selected.dispatchedUnits,
  } : null;

  const ambulanceETA = selected?.dispatchedUnits.find(u => u.type === "AMBULANCE")?.eta ?? "";
  const airETA = selected?.dispatchedUnits.find(u => u.type === "AIR_AMBULANCE")?.eta ?? "";

  return (
    <div style={{
      height: "100vh",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      backgroundColor: "var(--bg, #060a0f)",
      backgroundImage: "linear-gradient(rgba(0,255,200,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,200,0.03) 1px, transparent 1px)",
      backgroundSize: "40px 40px",
      fontFamily: "var(--font-mono, monospace)",
      position: "relative",
      boxShadow: flashAlert ? "0 0 0 3px var(--red, #ff2d2d)" : "none",
      transition: "box-shadow 0.3s",
    }}>

      {/* ── Global animations ── */}
      <style>{`
        @keyframes phaseDot { 0%,100%{box-shadow:0 0 6px #00e5ff}50%{box-shadow:0 0 18px #00e5ff,0 0 6px #00e5ff} }
        @keyframes skelPulse { 0%,100%{opacity:0.4}50%{opacity:0.8} }
        @keyframes flashBg { 0%,100%{background:transparent}50%{background:rgba(255,45,45,0.06)} }
        @keyframes countPulse { 0%,100%{box-shadow: 0 0 8px rgba(255,45,45,0.4)} 50%{box-shadow: 0 0 16px rgba(255,45,45,0.8)} }
        .leaflet-container { background:#060a0f !important; }
        .sensor-value { background:var(--panel,#0b1118); border:1px solid var(--border); padding:8px 10px; }
        .sensor-value .label { display:block; font-size:8px; letter-spacing:1.5px; color:var(--text-dim); margin-bottom:4px; }
        .sensor-value .value { font-size:13px; font-weight:700; font-family:var(--font-mono,monospace); }
      `}</style>


      {/* ── Top navigation bar ── */}
      <div style={{ height: "40px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "var(--red)", boxShadow: "0 0 12px var(--red)", display: "inline-block" }} />
            <span style={{ fontSize: "10px", letterSpacing: "3px", color: "var(--text-dim)" }}>DISPATCH<span style={{ color: "var(--red)" }}>•</span>AI</span>
          </div>
          {selected && <PhaseBar status={selected.status} />}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div className="status-dot" style={{ backgroundColor: isConnected ? "var(--green)" : "var(--red)" }} />
            <span style={{ fontSize: "9px", color: isConnected ? "var(--green)" : "var(--red)", letterSpacing: "1px" }}>
              {isConnected ? "GRID STABLE" : "RECONNECTING..."}
            </span>
          </div>
        </div>
      </div>

      {/* ── 3-column body ── */}
      <div style={{
        flex: 1, display: "flex", overflow: "hidden",
        backgroundImage: "linear-gradient(rgba(0,255,200,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,200,0.03) 1px, transparent 1px)",
        backgroundSize: "40px 40px",
      }}>

        {/* ══ LEFT COLUMN — Incidents ═══════════════════════════════════════ */}
        <div style={{ width: "280px", flexShrink: 0, borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
          {/* Header */}
          <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
            <span style={{ fontSize: "9px", letterSpacing: "2px", color: "var(--text-dim)" }}>ACTIVE INCIDENTS</span>
            <span style={{
              backgroundColor: "var(--red)",
              color: "#fff",
              borderRadius: "2px",
              fontSize: "10px",
              fontWeight: 700,
              padding: "1px 6px",
              minWidth: "20px",
              textAlign: "center",
              animation: incidents.length > 0 ? "countPulse 2s infinite" : "none"
            }}>
              {incidents.length}
            </span>
          </div>

          {/* Filter tabs */}
          <div style={{ display: "flex", borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
            {(["ALL", "CRITICAL", "HIGH", "MODERATE"] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{
                flex: 1, padding: "7px 2px",
                fontSize: "7px", letterSpacing: "0.8px", textTransform: "uppercase",
                backgroundColor: filter === f ? "rgba(0,229,255,0.08)" : "transparent",
                color: filter === f ? "#00e5ff" : "var(--text-dim)",
                border: "none",
                borderBottom: filter === f ? "2px solid #00e5ff" : "2px solid transparent",
                cursor: "pointer",
                fontFamily: "var(--font-mono, monospace)",
              }}>{f}</button>
            ))}
          </div>

          {/* List */}
          <div style={{ flex: 1, overflowY: "auto" }}>
            {loading && <LoadingSkeleton />}
            {!loading && filtered.length === 0 && (
              <div style={{ padding: "28px 14px", textAlign: "center", color: "var(--text-dim)", fontSize: "10px", lineHeight: 1.6 }}>
                <div style={{ fontSize: "20px", marginBottom: "8px" }}>📡</div>
                No active incidents.<br />System monitoring.
              </div>
            )}
            {!loading && filtered.map((inc, index) => (
              <IncidentCard
                key={inc.incidentId || inc._id || inc.createdAt || `inc-${index}`}
                incidentId={inc.incidentId || inc._id || `INC-UNKNOWN-${index}`}
                severity={inc.severity}
                createdAt={inc.createdAt}
                gps={inc.gps}
                passengers={inc.passengers}
                aiTriage={inc.aiTriage}
                vehicleNumber={inc.vehicleNumber}
                selected={(selected?.incidentId || selected?._id) === (inc.incidentId || inc._id)}
                onClick={() => setSelected(inc)}
              />
            ))}
          </div>
        </div>

        {/* ══ CENTER COLUMN — Map + Detail ══════════════════════════════════ */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Map */}
          <div style={{ flexShrink: 0 }}>
            <div style={{ padding: "6px 12px", borderBottom: "1px solid var(--border)", fontSize: "9px", color: "var(--text-dim)", letterSpacing: "1px" }}>
              📍 INCIDENT LOCATION
            </div>
            <LeafletMap incident={mapIncident} height={350} />
          </div>

          {/* Crash site label + ETA comparison */}
          <div style={{ padding: "8px 12px", borderBottom: "1px solid var(--border)", flexShrink: 0, backgroundColor: "#020409" }}>
            <div style={{ fontSize: "10px", color: "var(--text-dim)", marginBottom: "4px" }}>
              📍 Crash Site: {selected ? `${selected.gps.lat.toFixed(4)}°N, ${selected.gps.lng.toFixed(4)}°E | Maharashtra` : "—"}
            </div>
            {ambulanceETA && (
              <div style={{ fontSize: "9px", color: "var(--text-dim)" }}>
                🚑 Ground: {ambulanceETA || "—"}
                {airETA && <> &nbsp;·&nbsp; 🚁 Air: {airETA} &nbsp;·&nbsp; <span style={{ color: "var(--green)" }}>Ground faster</span></>}
              </div>
            )}
          </div>

          {/* Incident detail */}
          <div style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
            {!selected ? (
              <div style={{ textAlign: "center", color: "var(--text-dim)", padding: "40px 0", fontSize: "11px" }}>
                ← Select an incident or trigger DEMO
              </div>
            ) : (
              <>
                {/* Sensor grid */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px", marginBottom: "10px" }}>
                  {[
                    { label: "G-FORCE", value: `${selected.gforce.toFixed(1)}g`, color: selected.gforce > 12 ? "var(--red)" : "var(--amber)" },
                    { label: "VEHICLE", value: selected.vehicleNumber, color: "var(--cyan)" },
                    { label: "PASSENGERS", value: String(selected.passengers), color: "var(--text)" },
                    { label: "TRIGGER", value: selected.triggerType, color: "var(--amber)" },
                    { label: "GPS LAT", value: `${selected.gps.lat.toFixed(4)}°N`, color: "var(--green)" },
                    { label: "GPS LNG", value: `${selected.gps.lng.toFixed(4)}°E`, color: "var(--green)" },
                  ].map(c => (
                    <div key={c.label} className="sensor-value">
                      <span className="label">{c.label}</span>
                      <span className="value" style={{ color: c.color }}>{c.value}</span>
                    </div>
                  ))}
                </div>

                {/* Immediate risks */}
                {selected.aiTriageJson?.immediateRisks?.length ? (
                  <div style={{ marginBottom: "10px" }}>
                    <div style={{ fontSize: "8px", color: "var(--text-dim)", letterSpacing: "1px", marginBottom: "6px" }}>IMMEDIATE RISKS</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                      {selected.aiTriageJson.immediateRisks.map(r => (
                        <span key={r} style={{ backgroundColor: "rgba(255,45,45,0.1)", color: "var(--red)", border: "1px solid var(--red)33", padding: "2px 8px", fontSize: "9px" }}>{r}</span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>

        {/* ══ RIGHT COLUMN — AI Triage + Dispatch ══════════════════════════ */}
        <div style={{ width: "320px", flexShrink: 0, borderLeft: "1px solid var(--border)", display: "flex", flexDirection: "column", height: "100%", overflowY: "auto" }}>

          {/* AI Triage box */}
          <div style={{ padding: "12px", borderBottom: "1px solid var(--border)" }}>
            <AITriageBox
              thinking={!!selected && !selected.aiTriage}
              assessment={selected?.aiTriage || ""}
              severity={selected?.severity || "MODERATE"}
              triageJson={selected?.aiTriageJson}
            />
          </div>

          {/* Dispatch controls */}
          <div style={{ padding: "12px", borderBottom: "1px solid var(--border)", flex: 1 }}>
            <div style={{ fontSize: "9px", letterSpacing: "2px", color: "var(--text-dim)", marginBottom: "10px" }}>DISPATCH CONTROLS</div>
            {!selected?.dispatchedUnits.length
              ? <div style={{ color: "var(--text-dim)", fontSize: "10px", textAlign: "center", padding: "20px 0" }}>No units — trigger incident first</div>
              : selected.dispatchedUnits.map(u => (
                <DispatchUnit
                  key={u.type}
                  incidentId={selected.incidentId}
                  type={u.type}
                  eta={u.eta}
                  status={u.status}
                  missionBrief={u.missionBrief}
                  dispatchedAt={u.dispatchedAt}
                  socket={socketRef.current}
                />
              ))
            }
          </div>

          {/* Hospital alert */}
          <div style={{ padding: "12px", flexShrink: 0 }}>
            <div style={{ fontSize: "9px", letterSpacing: "2px", color: "var(--text-dim)", marginBottom: "8px" }}>HOSPITAL ALERT</div>
            {selected?.hospitalPrep ? (
              <>
                <div style={{ fontSize: "10px", color: "var(--text)", lineHeight: 1.6, marginBottom: "10px", padding: "8px", backgroundColor: "rgba(0,170,255,0.06)", border: "1px solid rgba(0,170,255,0.15)" }}>
                  🏥 {selected.hospitalPrep}
                </div>
                {/* Estimated arrival */}
                {ambulanceETA && (
                  <div style={{ fontSize: "9px", color: "var(--text-dim)", marginBottom: "8px" }}>
                    ⏱ Est. patient arrival: {ambulanceETA}
                  </div>
                )}
                {!hospitalSent ? (
                  <button onClick={sendHospitalAlert} style={{ width: "100%", padding: "8px", backgroundColor: "#00aaff", color: "#000", border: "none", fontSize: "9px", letterSpacing: "2px", cursor: "pointer", fontFamily: "var(--font-mono, monospace)", fontWeight: 700 }}>
                    SEND ALERT →
                  </button>
                ) : (
                  <div style={{ textAlign: "center", color: "#00ff88", fontSize: "10px", letterSpacing: "1px", padding: "8px", border: "1px solid #00ff8844" }}>
                    ✓ HOSPITAL NOTIFIED
                    {hospitalSentAt && <div style={{ fontSize: "9px", opacity: 0.7, marginTop: "3px" }}>Alerted at {hospitalSentAt}</div>}
                  </div>
                )}
              </>
            ) : (
              <div style={{ color: "var(--text-dim)", fontSize: "10px", textAlign: "center", padding: "10px 0" }}>No hospital prep assigned yet</div>
            )}

            {selected && (
              <>
                <div style={{ fontSize: "9px", letterSpacing: "2px", color: "var(--text-dim)", marginBottom: "8px", marginTop: "16px" }}>INCIDENT ACTION</div>
                <button
                  onClick={resolveIncident}
                  disabled={selected.status === "RESOLVED"}
                  style={{ width: "100%", padding: "8px", backgroundColor: selected.status === "RESOLVED" ? "rgba(255,255,255,0.1)" : "#ffaa00", color: "#000", border: "none", fontSize: "9px", letterSpacing: "2px", cursor: selected.status === "RESOLVED" ? "default" : "pointer", fontFamily: "var(--font-mono, monospace)", fontWeight: 700 }}
                >
                  {selected.status === "RESOLVED" ? "✓ RESOLVED" : "RESOLVE INCIDENT"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
