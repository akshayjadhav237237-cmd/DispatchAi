"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import toast, { Toaster } from "react-hot-toast";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DispatchedUnit {
  type: string;
  eta: string;
  status: string;
  dispatchedAt?: string;
}

interface TriageJson {
  immediateRisks?: string[];
  estimatedInjuries?: string[];
  predictedInjuries?: string[];
  fireRisk?: boolean;
  extractionNeeded?: boolean;
  hospitalPrep?: string;
  confidence?: number;
  hindiSummary?: string;
}

interface Patient {
  incidentId: string;
  vehicleNumber: string;
  gps: { lat: number; lng: number };
  gforce: number;
  passengers: number;
  severity: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  aiTriage: string;
  triggerType?: string;
  aiTriageJson?: TriageJson;
  dispatchedUnits: DispatchedUnit[];
  hospitalAlerted: boolean;
  hospitalPrep: string;
  status: string;
  createdAt: string;
  timeline?: { time: string; event: string }[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const API = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

const SEV_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  CRITICAL: { bg: "#fef2f2", text: "#ef4444", border: "#fecaca" },
  HIGH: { bg: "#fff7ed", text: "#f97316", border: "#fed7aa" },
  MODERATE: { bg: "#fefce8", text: "#ca8a04", border: "#fde68a" },
  LOW: { bg: "#f0fdf4", text: "#16a34a", border: "#bbf7d0" },
};

const SEV_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MODERATE: 2, LOW: 3 };

const FIXED_CHECKLIST = [
  "Trauma bay activated",
  "Neurosurgery alerted",
  "Orthopaedics alerted",
  "Resuscitation bay ready",
  "CT scanner prepped",
  "ICU bed reserved"
];

const FONT = "'Plus Jakarta Sans', sans-serif";
const MONO = "'JetBrains Mono', monospace";
const BORDER = "1.5px solid #e5e9f2";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseEtaSecs(eta: string): number {
  if (!eta) return 300;
  const trimmed = eta.trim();
  if (trimmed === "ARRIVING" || trimmed === "0") return 0;
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
    const [m, s] = trimmed.split(":").map(Number);
    return m * 60 + s;
  }
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  const m = trimmed.match(/(\d+)\s*m(?:in)?/);
  const s = trimmed.match(/(\d+)\s*s(?:ec)?/);
  const parsed = (m ? +m[1] * 60 : 0) + (s ? +s[1] : 0);
  return parsed > 0 ? parsed : 300;
}

function getAmbEtaSecs(p: Patient): number {
  const dispatched = p.dispatchedUnits.filter(u => u.status === "DISPATCHED" || u.status === "EN_ROUTE");
  const amb = dispatched.find(u => u.type === "AMBULANCE") ?? dispatched[0];
  if (!amb) return 0;
  const etaSeconds = parseEtaSecs(amb.eta);
  const dispMs = amb.dispatchedAt ? new Date(amb.dispatchedAt).getTime() : new Date(p.createdAt).getTime();
  const elapsed = Math.floor((Date.now() - dispMs) / 1000);
  const secondsAgo = (Date.now() - new Date(p.createdAt).getTime()) / 1000;
  const initialEta = etaSeconds === 0 && secondsAgo < 30 ? 300 : etaSeconds;
  return Math.max(0, initialEta - elapsed);
}

function fmtEta(s: number): string {
  if (s <= 0) return "00:00";
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function sortPatients(list: Patient[], etaMap: Record<string, number>): Patient[] {
  return [...list].sort((a, b) => {
    // If one is ARRIVED and other is not, Arrived goes to bottom
    const aArr = a.status === "ARRIVED" ? 1 : 0;
    const bArr = b.status === "ARRIVED" ? 1 : 0;
    if (aArr !== bArr) return aArr - bArr;

    const sevDiff = (SEV_ORDER[a.severity] ?? 9) - (SEV_ORDER[b.severity] ?? 9);
    if (sevDiff !== 0) return sevDiff;
    return (etaMap[a.incidentId] ?? 9999) - (etaMap[b.incidentId] ?? 9999);
  });
}

function parseChecklistItems(prep: string): string[] {
  if (!prep) return [];
  return prep
    .replace(/\d+\.\s*/g, "\n")
    .replace(/\.\s+/g, "\n")
    .replace(/,\s+/g, "\n")
    .split("\n")
    .map(l => l.trim())
    .filter(l => l.length > 5 && !FIXED_CHECKLIST.some(f => f.toLowerCase() === l.toLowerCase()))
    .slice(0, 4);
}

function getInjuries(p: Patient): string[] {
  return p.aiTriageJson?.predictedInjuries ?? p.aiTriageJson?.estimatedInjuries ?? p.aiTriageJson?.immediateRisks ?? [];
}

function chime() {
  try {
    const ctx = new AudioContext();
    [523, 659, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = "sine"; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.18);
      gain.gain.linearRampToValueAtTime(0.16, ctx.currentTime + i * 0.18 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.4);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.45);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch { /* ignore */ }
}

// ─── SVG Body Diagram ─────────────────────────────────────────────────────────

function BodyDiagram({ injuries }: { injuries: string[] }) {
  const hurt = new Set<string>();
  injuries.forEach(inj => {
    const l = inj.toLowerCase();
    if (l.includes("head") || l.includes("skull") || l.includes("brain") || l.includes("cranial") || l.includes("face")) hurt.add("head");
    if (l.includes("chest") || l.includes("rib") || l.includes("thorax") || l.includes("lung") || l.includes("cardiac")) hurt.add("chest");
    if (l.includes("abdomen") || l.includes("abdom") || l.includes("pelvis") || l.includes("internal")) hurt.add("abdomen");
    if (l.includes("spine") || l.includes("spinal") || l.includes("cervical") || l.includes("neck")) hurt.add("spine");
    if (l.includes("arm") || l.includes("shoulder") || l.includes("wrist") || l.includes("hand")) hurt.add("arms");
    if (l.includes("leg") || l.includes("femur") || l.includes("tibia") || l.includes("knee") || l.includes("foot")) hurt.add("legs");
  });

  const getStyle = (part: string, color: string) => {
    const isHurt = hurt.has(part);
    return {
      fill: isHurt ? `${color}33` : "#f4f6fb", // 20% opacity for fill
      stroke: isHurt ? color : "#cdd4e4",
      strokeWidth: isHurt ? 2.5 : 1.5,
    };
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
      <svg viewBox="0 0 160 215" width={140} height={230} style={{ display: "block", marginBottom: "16px" }}>
        {/* Head */}
        <circle cx={80} cy={26} r={20} {...getStyle("head", "#ef4444")} />
        {/* Neck */}
        <rect x={73} y={44} width={14} height={10} {...getStyle("spine", "#f97316")} />
        {/* Chest */}
        <rect x={54} y={54} width={52} height={48} rx={5} {...getStyle("chest", "#f97316")} />
        {/* Abdomen */}
        <rect x={57} y={100} width={46} height={26} rx={4} {...getStyle("abdomen", "#ca8a04")} />
        {/* Spine Line (Overlay) */}
        {hurt.has("spine") && <line x1={80} y1={44} x2={80} y2={126} stroke="#eab308" strokeWidth={4} strokeLinecap="round" opacity={0.8} />}
        {/* Arms */}
        <rect x={33} y={56} width={18} height={54} rx={8} {...getStyle("arms", "#ca8a04")} />
        <rect x={109} y={56} width={18} height={54} rx={8} {...getStyle("arms", "#ca8a04")} />
        {/* Legs */}
        <rect x={57} y={128} width={19} height={65} rx={7} {...getStyle("legs", "#ca8a04")} />
        <rect x={84} y={128} width={19} height={65} rx={7} {...getStyle("legs", "#ca8a04")} />
      </svg>

      {/* Legend */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "12px", fontSize: "11px", color: "#4a5568", fontWeight: 600 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }} /> Head Trauma</div>
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#f97316" }} /> Chest/Internal</div>
        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#eab308" }} /> Spine/Fracture</div>
      </div>
    </div>
  );
}

// ─── Patient Card ─────────────────────────────────────────────────────────────

function PatientCard({
  patient, selected, etaSecs, onClick,
}: {
  patient: Patient; selected: boolean; etaSecs: number; onClick: () => void;
}) {
  const sev = SEV_STYLES[patient.severity] || SEV_STYLES.MODERATE;
  const injuries = getInjuries(patient);
  const isArrived = patient.status === "ARRIVED" || patient.status === "RESOLVED";
  const hasUnits = patient.dispatchedUnits.length > 0;

  return (
    <div onClick={onClick} style={{
      background: "#ffffff",
      borderTop: `1.5px solid ${selected ? "#4f46e5" : "#e5e9f2"}`,
      borderRight: `1.5px solid ${selected ? "#4f46e5" : "#e5e9f2"}`,
      borderBottom: `1.5px solid ${selected ? "#4f46e5" : "#e5e9f2"}`,
      borderLeft: `3px solid ${isArrived ? "#16a34a" : sev.border}`,
      borderRadius: "10px",
      marginBottom: "12px",
      padding: "16px",
      cursor: "pointer",
      opacity: isArrived ? 0.7 : 1,
      boxShadow: selected ? "0 4px 16px rgba(79,70,229,.1)" : "0 1px 3px rgba(13,17,27,.06)",
      transition: "all 0.15s",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
        <div>
          <span style={{ background: sev.bg, color: sev.text, border: `1px solid ${sev.border}`, fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "5px" }}>
            {patient.severity}
          </span>
          <div style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 600, color: "#0d1117", marginTop: "8px" }}>
            {patient.incidentId.slice(0, 18)}…
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          {isArrived ? (
            <div style={{ fontFamily: MONO, fontSize: "24px", fontWeight: 700, color: "#16a34a" }}>ARRIVED</div>
          ) : (
            <>
              <div style={{ fontFamily: MONO, fontSize: "24px", fontWeight: 700, color: "#ef4444" }}>
                {etaSecs === 0 && hasUnits ? "00:00" : fmtEta(etaSecs)}
              </div>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#f97316", letterSpacing: "1px", display: "flex", alignItems: "center", gap: "4px", justifyContent: "flex-end", marginTop: "2px" }}>
                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#f97316", animation: "pulseDot 1.2s infinite" }} />
                EN ROUTE
              </div>
            </>
          )}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: "#4a5568", fontFamily: MONO }}>{patient.vehicleNumber}</span>
        <span style={{ fontSize: "12px", color: "#8a94a6", fontWeight: 600 }}>👤 {patient.passengers} PAX</span>
      </div>

      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "12px" }}>
        {injuries.length > 0 ? injuries.slice(0, 2).map((inj, i) => (
          <span key={i} style={{ fontSize: "10px", background: "#f4f6fb", color: "#4a5568", border: "1px solid #e5e9f2", padding: "2px 8px", borderRadius: "6px" }}>{inj}</span>
        )) : <span style={{ fontSize: "10px", color: "#8a94a6" }}>No injuries predicted</span>}
      </div>

    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function HospitalDashboard() {
  const socketRef = useRef<Socket | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selected, setSelected] = useState<Patient | null>(null);
  const [etaMap, setEtaMap] = useState<Record<string, number>>({});
  const [bloodMap, setBloodMap] = useState<Record<string, string | null>>({});
  const checklistRef = useRef<Record<string, { text: string; done: boolean }[]>>({});
  const [, forceUpdate] = useState(0);

  // Add / update patient in state
  const upsertPatient = useCallback((inc: Patient) => {
    setPatients(prev => {
      const exists = prev.find(p => p.incidentId === inc.incidentId);
      const next = exists ? prev.map(p => p.incidentId === inc.incidentId ? inc : p) : [inc, ...prev];
      // Do not recreate EtaMap here; just return sorted patients using external logic or trust the interval
      return sortPatients(next, etaMap);
    });
    setSelected(prev => {
      if (prev?.incidentId === inc.incidentId) return inc;
      if (!prev) return inc;
      return prev;
    });

    // Build checklist
    if (!checklistRef.current[inc.incidentId]) {
      const claudeItems = parseChecklistItems(inc.hospitalPrep || inc.aiTriageJson?.hospitalPrep || "");
      const all = [...FIXED_CHECKLIST, ...claudeItems];
      checklistRef.current[inc.incidentId] = all.map(text => ({ text, done: false }));
    }

    // Try to fetch blood group
    if (bloodMap[inc.incidentId] === undefined) {
      fetch(`${API}/api/vehicle/${encodeURIComponent(inc.vehicleNumber)}`)
        .then(r => r.json())
        .then(d => {
          const bg = d.bloodGroup || d.vehicle?.bloodGroup || null;
          setBloodMap(prev => ({ ...prev, [inc.incidentId]: bg }));
        }).catch(() => {
          setBloodMap(prev => ({ ...prev, [inc.incidentId]: null }));
        });
    }
  }, [etaMap, bloodMap]);

  // Socket setup
  useEffect(() => {
    const s = io(API, { transports: ["websocket", "polling"] });
    socketRef.current = s;
    s.emit("join_room", "hospital_staff");

    s.on("new_incident", (inc: Patient) => {
      if (!inc.hospitalPrep && !inc.aiTriage) return;
      chime();
      toast.success(`🚨 New patient en route!`, { style: { background: "#fef2f2", color: "#ef4444", border: "1.5px solid #fecaca", fontWeight: 600, fontFamily: FONT } });
      upsertPatient(inc);
    });

    const onUpdate = (inc: Patient) => upsertPatient(inc);
    s.on("status_update", onUpdate);
    s.on("hospital_alert", onUpdate);
    s.on("unit_dispatched", onUpdate);
    s.on("incident_resolved", onUpdate);

    return () => { s.disconnect(); };
  }, [upsertPatient]);

  // Load active initially
  useEffect(() => {
    fetch(`${API}/api/incidents/active`).then(r => r.json()).then(d => {
      if (d.ok && Array.isArray(d.incidents)) {
        d.incidents.filter((i: Patient) => i.hospitalPrep || i.aiTriage).forEach(upsertPatient);
      }
    }).catch(() => { });
  }, [upsertPatient]);

  // ETA countdown loop
  useEffect(() => {
    const t = setInterval(() => {
      setEtaMap(prev => {
        const n = { ...prev };
        Object.keys(n).forEach(k => { n[k] = Math.max(0, n[k] - 1); });
        return n;
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);

  // Use a separate interval just for sorting if etaMap has meaningfully changed order (avoiding deep re-renders)
  useEffect(() => {
    const t = setInterval(() => {
      setPatients(prev => prev.length > 1 ? sortPatients(prev, etaMap) : prev);
    }, 5000);
    return () => clearInterval(t);
  }, [etaMap]);

  const toggleCheck = (id: string, idx: number) => {
    const items = checklistRef.current[id];
    if (items) {
      items[idx].done = !items[idx].done;
      forceUpdate(n => n + 1);
    }
  };

  const markArrived = () => {
    if (!selected || !socketRef.current) return;
    toast.success("Patient marked as arrived", { style: { background: "#f0fdf4", color: "#16a34a", border: "1.5px solid #bbf7d0", fontWeight: 600, fontFamily: FONT } });

    fetch(`${API}/api/incident/${selected.incidentId}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "ARRIVED" })
    }).catch(() => { /* best-effort */ });

    upsertPatient({ ...selected, status: "ARRIVED" });
  };

  const selEta = selected ? (etaMap[selected.incidentId] ?? 0) : 0;
  const selChecklist = selected ? (checklistRef.current[selected.incidentId] || []) : [];
  const selBlood = selected ? bloodMap[selected.incidentId] : null;
  const doneCount = selChecklist.filter(c => c.done).length;
  const numChecklist = selChecklist.length || 1;
  const pct = Math.round((doneCount / numChecklist) * 100);
  const isArrived = selected?.status === "ARRIVED" || selected?.status === "RESOLVED";

  return (
    <div style={{ minHeight: "100vh", background: "#f4f6fb", fontFamily: FONT, color: "#0d1117" }}>
      <Toaster position="top-right" />
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
      <style>{`
        * { box-sizing: border-box; }
        @keyframes pulseDot { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.5);opacity:0.6} }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-thumb { background: #cdd4e4; border-radius: 3px; }
      `}</style>

      {/* ── TOP NAV ── */}
      <header style={{ background: "#ffffff", borderBottom: BORDER, height: "64px", padding: "0 32px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "20px" }}>🏥</span>
            <span style={{ fontSize: "20px", fontWeight: 800, color: "#0d1117", letterSpacing: "-0.5px" }}>DISPATCH<span style={{ color: "#ef4444" }}>•</span>AI <span style={{ color: "#8a94a6", fontWeight: 600, fontSize: "16px", marginLeft: "4px" }}>— Hospital Portal</span></span>
          </div>
          <div style={{ width: "1px", height: "32px", background: "#e5e9f2" }} />
          <div style={{ display: "flex", gap: "24px", fontSize: "14px", fontWeight: 600, color: "#4a5568" }}>
            <span style={{ color: "#4f46e5", borderBottom: "2px solid #4f46e5", paddingBottom: "20px", marginBottom: "-22px" }}>Dashboard</span>
            <span style={{ cursor: "pointer" }}>Patients</span>
            <span style={{ cursor: "pointer" }}>Prep Checklist</span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 600, color: "#0d1117" }}>KEM Hospital, ER</span>
          <div style={{ width: 36, height: 36, borderRadius: "50%", background: "#eef2ff", color: "#4f46e5", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>Dr</div>
        </div>
      </header>

      {/* ── 3-COLUMN LAYOUT ── */}
      <div style={{ display: "grid", gridTemplateColumns: "320px 1fr 340px", minHeight: "calc(100vh - 64px)" }}>

        {/* LEFT — INCOMING QUEUE */}
        <div style={{ borderRight: BORDER, background: "#f8f9ff", display: "flex", flexDirection: "column", height: "calc(100vh - 64px)", position: "sticky", top: "64px" }}>
          <div style={{ padding: "24px 20px 16px", borderBottom: BORDER }}>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>Incoming Patients</div>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ background: "#4f46e5", color: "#ffffff", borderRadius: "8px", padding: "4px 12px", fontSize: "16px", fontWeight: 700, fontFamily: MONO }}>
                {patients.length}
              </span>
              <span style={{ fontSize: "14px", fontWeight: 600, color: "#4a5568" }}>En route to ER</span>
            </div>
          </div>
          <div style={{ flex: 1, overflowY: "auto", padding: "16px 20px" }}>
            {patients.map(p => (
              <PatientCard key={p.incidentId} patient={p} selected={selected?.incidentId === p.incidentId} etaSecs={etaMap[p.incidentId] ?? 0} onClick={() => setSelected(p)} />
            ))}
            {patients.length === 0 && (
              <div style={{ textAlign: "center", paddingTop: "40px", color: "#8a94a6", fontSize: "14px", fontWeight: 500 }}>
                No incoming patients.<br />Monitoring frequencies...
              </div>
            )}
          </div>
        </div>

        {/* CENTER — PATIENT DETAIL */}
        <div style={{ padding: "32px 40px", overflowY: "auto", height: "calc(100vh - 64px)" }}>
          {!selected ? (
            <div style={{ textAlign: "center", paddingTop: "120px", color: "#8a94a6" }}>
              <div style={{ fontSize: "48px", marginBottom: "16px" }}>🩺</div>
              <div style={{ fontSize: "18px", fontWeight: 600, color: "#4a5568" }}>Select a patient from the queue</div>
              <div style={{ fontSize: "14px", marginTop: "8px" }}>View detailed diagnostics, AI triage, and prepare the ER.</div>
            </div>
          ) : (
            <div style={{ maxWidth: "800px", margin: "0 auto" }}>
              {/* Patient Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "32px" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
                    <div style={{ fontFamily: MONO, fontSize: "28px", fontWeight: 800, color: "#0d1117" }}>{selected.incidentId}</div>
                    {isArrived && <span style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0", padding: "4px 10px", borderRadius: "6px", fontSize: "12px", fontWeight: 700 }}>ARRIVED</span>}
                  </div>
                  <div style={{ fontSize: "14px", color: "#4a5568", fontWeight: 600 }}>{selected.vehicleNumber} • {selected.passengers} Passengers • {selected.createdAt && !isNaN(new Date(selected.createdAt).getTime()) ? new Date(selected.createdAt).toLocaleTimeString() : "--:--"}</div>
                </div>
                <span style={{ fontSize: "12px", fontWeight: 700, padding: "4px 12px", borderRadius: "6px", ...SEV_STYLES[selected.severity], border: `1.5px solid ${SEV_STYLES[selected.severity].border}` }}>
                  {selected.severity}
                </span>
              </div>

              {/* Body Diagram & Vitals */}
              <div style={{ background: "#ffffff", border: BORDER, borderRadius: "12px", padding: "32px", marginBottom: "24px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "32px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Predicted Trauma Zones</div>
                  <BodyDiagram injuries={getInjuries(selected)} />
                </div>
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Incident Telemetry</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "8px", padding: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "13px", fontWeight: 600, color: "#4a5568" }}>Impact Force</span>
                      <span style={{ fontFamily: MONO, fontSize: "18px", fontWeight: 700, color: selected.gforce > 12 ? "#ef4444" : "#0d1117" }}>{selected.gforce?.toFixed(1)}g</span>
                    </div>
                    <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "8px", padding: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "13px", fontWeight: 600, color: "#4a5568" }}>Airbags Deployed</span>
                      <span style={{ fontFamily: MONO, fontSize: "16px", fontWeight: 600, color: "#0d1117" }}>Yes (Dual)</span>
                    </div>
                  </div>
                  {selected.aiTriageJson?.fireRisk && (
                    <div style={{ marginTop: "16px", background: "#fef2f2", border: "1.5px solid #fecaca", borderRadius: "8px", padding: "10px", fontSize: "12px", color: "#ef4444", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontSize: "16px" }}>🔥</span> HIGH FIRE RISK EXPOSURE
                    </div>
                  )}
                </div>
              </div>

              {/* AI Summary */}
              {selected.aiTriage && (
                <div style={{ background: "#ffffff", border: BORDER, borderRadius: "12px", padding: "24px", marginBottom: "24px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px" }}>AI Clinical Summary</div>
                    <span style={{ fontSize: "11px", fontFamily: MONO, background: "#eef2ff", color: "#4f46e5", padding: "2px 8px", borderRadius: "4px" }}>Claude Sonnet</span>
                  </div>
                  <div style={{ background: "#f8f9ff", borderLeft: "3px solid #4f46e5", padding: "16px", fontSize: "14px", color: "#4a5568", lineHeight: 1.6, borderRadius: "0 8px 8px 0" }}>
                    {selected.aiTriage}
                  </div>
                </div>
              )}

              {/* Hindi Summary */}
              {selected.aiTriageJson?.hindiSummary && (
                <div style={{ background: "#ffffff", border: BORDER, borderRadius: "12px", padding: "24px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Paramedic Briefing (Hindi)</div>
                  <div style={{ background: "#fff7ed", border: "1.5px solid #fed7aa", padding: "16px", fontSize: "15px", color: "#9a3412", lineHeight: 1.6, borderRadius: "8px" }}>
                    {selected.aiTriageJson.hindiSummary}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT — PREP CHECKLIST */}
        <div style={{ borderLeft: BORDER, background: "#ffffff", padding: "24px 20px", display: "flex", flexDirection: "column", height: "calc(100vh - 64px)", position: "sticky", top: "64px" }}>
          {!selected ? (
            <div style={{ color: "#8a94a6", fontSize: "13px", textAlign: "center", marginTop: "40px" }}>Patient needs to be selected</div>
          ) : (
            <>
              {/* Preparation Status */}
              <div style={{ marginBottom: "32px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Preparation Status</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "8px" }}>
                  <span style={{ fontSize: "32px", fontWeight: 800, color: pct === 100 ? "#16a34a" : "#0d1117", fontFamily: MONO, lineHeight: 1 }}>{pct}%</span>
                  <span style={{ fontSize: "12px", fontWeight: 600, color: "#8a94a6", marginBottom: "4px" }}>{doneCount} of {numChecklist} ready</span>
                </div>
                <div style={{ height: "6px", background: "#f4f6fb", borderRadius: "3px", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${pct}%`, background: pct === 100 ? "#16a34a" : "#4f46e5", transition: "width 0.3s ease" }} />
                </div>
              </div>

              {/* Checklist */}
              <div style={{ flex: 1, overflowY: "auto", marginBottom: "24px" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {selChecklist.map((item, i) => (
                    <label key={i} style={{ display: "flex", alignItems: "flex-start", gap: "12px", cursor: "pointer", padding: "8px", borderRadius: "8px", background: item.done ? "#f8f9ff" : "#ffffff", border: `1.5px solid ${item.done ? "#e5e9f2" : "transparent"}`, transition: "all 0.2s" }}>
                      <input type="checkbox" checked={item.done} onChange={() => toggleCheck(selected.incidentId, i)} style={{ width: "18px", height: "18px", accentColor: "#4f46e5", marginTop: "1px", cursor: "pointer" }} />
                      <span style={{ fontSize: "14px", color: item.done ? "#8a94a6" : "#0d1117", fontWeight: item.done ? 500 : 600, textDecoration: item.done ? "line-through" : "none", lineHeight: 1.4 }}>
                        {item.text}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Blood Requirement */}
              <div style={{ background: "#fef2f2", border: "1.5px solid #fecaca", borderRadius: "10px", padding: "16px", marginBottom: "24px" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#ef4444", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Blood Requirement</div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontSize: "24px", fontWeight: 800, color: "#dc2626" }}>{selBlood || "O− (UNKN)"}</span>
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#ef4444" }}>Crossmatch ASAP</span>
                </div>
              </div>

              {/* Patient Arrived Button */}
              <button
                onClick={markArrived}
                disabled={isArrived}
                style={{ width: "100%", padding: "16px", background: isArrived ? "#f0fdf4" : "#16a34a", color: isArrived ? "#16a34a" : "#ffffff", border: `1.5px solid ${isArrived ? "#bbf7d0" : "#16a34a"}`, borderRadius: "10px", fontSize: "15px", fontWeight: 700, fontFamily: FONT, cursor: isArrived ? "not-allowed" : "pointer", boxShadow: isArrived ? "none" : "0 4px 12px rgba(22,163,74,.2)", transition: "all 0.2s" }}
              >
                {isArrived ? "✓ Patient Arrived" : "Confirm Arrival"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
