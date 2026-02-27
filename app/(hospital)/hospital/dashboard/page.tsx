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
  _id?: string;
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
  CRITICAL: { bg: "#fff0f0", text: "#cc0000", border: "#ff2d2d" },
  HIGH: { bg: "#fff8f0", text: "#c45300", border: "#ff7a1a" },
  MODERATE: { bg: "#fffbf0", text: "#7a6000", border: "#f0b800" },
  LOW: { bg: "#f0fff8", text: "#006b3c", border: "#00a86b" },
};

const SEV_ORDER: Record<string, number> = { CRITICAL: 0, HIGH: 1, MODERATE: 2, LOW: 3 };

const UNIT_ICONS: Record<string, string> = {
  AMBULANCE: "🚑", POLICE: "🚓", FIRE: "🚒", AIR_AMBULANCE: "🚁",
};

const FIXED_CHECKLIST = [
  "Activate Trauma Bay",
  "Notify on-call surgeon",
  "Prepare IV access",
  "O- blood on standby",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseEtaToSeconds(etaString: string): number {
  if (!etaString) return 300; // default 5 minutes

  // Handle "ARRIVING" or "0" case
  if (etaString === 'ARRIVING' || etaString === '0') return 0;

  // Handle "4 min 12s" format
  const minSecMatch = etaString.match(/(\d+)\s*min\s*(\d+)s/);
  if (minSecMatch) {
    return parseInt(minSecMatch[1]) * 60 + parseInt(minSecMatch[2]);
  }

  // Handle "4m 12s" format  
  const mMatch = etaString.match(/(\d+)m\s*(\d+)s/);
  if (mMatch) {
    return parseInt(mMatch[1]) * 60 + parseInt(mMatch[2]);
  }

  // Handle "4:12" format
  const colonMatch = etaString.match(/(\d+):(\d+)/);
  if (colonMatch) {
    return parseInt(colonMatch[1]) * 60 + parseInt(colonMatch[2]);
  }

  // Handle pure seconds "252"
  const numMatch = etaString.match(/^(\d+)$/);
  if (numMatch) return parseInt(numMatch[1]);

  return 300; // fallback 5 minutes
}

const DEFAULT_ETAS: Record<string, number> = {
  'AMBULANCE': 390, // 6m 30s
  'POLICE': 255, // 4m 15s
  'FIRE': 420, // 7m
  'AIR_AMBULANCE': 720 // 12m
};

function getAmbEtaSecs(p: Patient): number {
  const dispatched = p.dispatchedUnits.filter(u => u.status === "DISPATCHED" || u.status === "EN_ROUTE");
  const amb = dispatched.find(u => u.type === "AMBULANCE") ?? dispatched[0];
  const secondsAgo = (Date.now() - new Date(p.createdAt).getTime()) / 1000;
  if (!amb) {
    // No unit dispatched yet — show default countdown for fresh incidents
    return secondsAgo < 120 ? 300 : 0;
  }

  const defaultSeconds = DEFAULT_ETAS[amb.type] || 300;
  const etaSeconds = parseEtaToSeconds(amb.eta);
  // If ETA string is empty/0 and incident is fresh, use default
  const initialEta = etaSeconds === 0 && secondsAgo < 30 ? defaultSeconds : etaSeconds;

  const dispMs = amb.dispatchedAt ? new Date(amb.dispatchedAt).getTime() : new Date(p.createdAt).getTime();
  const elapsed = Math.floor((Date.now() - dispMs) / 1000);
  return Math.max(0, initialEta - elapsed);
}

function fmtEta(s: number): string {
  if (s <= 0) return "00:00";
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function sortPatients(list: Patient[], etaMap: Record<string, number>): Patient[] {
  return [...list].sort((a, b) => {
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
    .filter(l => l.length > 5)
    .slice(0, 8);
}

function getInjuries(p: Patient): string[] {
  return (
    p.aiTriageJson?.estimatedInjuries ??
    p.aiTriageJson?.predictedInjuries ??
    p.aiTriageJson?.immediateRisks ??
    []
  );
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
  } catch { /* ignore autoplay policy */ }
}

// ─── SVG Body Diagram ─────────────────────────────────────────────────────────

function BodyDiagram({ injuries, pending }: { injuries: string[]; pending?: boolean }) {
  const hurt = new Set<string>();
  if (!pending) {
    injuries.forEach(inj => {
      const l = inj.toLowerCase();
      if (l.includes("head") || l.includes("skull") || l.includes("brain") || l.includes("cranial")) hurt.add("head");
      if (l.includes("chest") || l.includes("rib") || l.includes("thorax") || l.includes("lung") || l.includes("cardiac")) hurt.add("chest");
      if (l.includes("abdomen") || l.includes("abdom") || l.includes("internal")) hurt.add("abdomen");
      if (l.includes("spine") || l.includes("spinal") || l.includes("cervical")) hurt.add("spine");
      if (l.includes("left arm") || l.includes("shoulder")) hurt.add("larm");
      if (l.includes("right arm")) hurt.add("rarm");
      if (l.includes("arm") && !l.includes("left") && !l.includes("right")) { hurt.add("larm"); hurt.add("rarm"); }
      if (l.includes("fracture") || l.includes("limb")) { hurt.add("larm"); hurt.add("rarm"); }
      if (l.includes("left leg") || l.includes("femur") || l.includes("tibia")) hurt.add("lleg");
      if (l.includes("right leg")) hurt.add("rleg");
      if (l.includes("leg") && !l.includes("left") && !l.includes("right")) { hurt.add("lleg"); hurt.add("rleg"); }
    });
  }

  const zc = (k: string): { fill: string; stroke: string; opacity: number } => {
    if (pending || !hurt.has(k)) return { fill: "#e8f5f0", stroke: "#00a86b", opacity: 0.45 };
    if (k === "head" || k === "chest") return { fill: "#ff2d2d", stroke: "#aa0000", opacity: 0.88 };
    return { fill: "#ff8800", stroke: "#cc5500", opacity: 0.78 };
  };

  const hurtArr = [...hurt];

  const PULSE_POSITIONS: Record<string, [number, number]> = {
    head: [80, 26], chest: [80, 76], abdomen: [80, 114], spine: [84, 94],
    larm: [42, 84], rarm: [118, 84], lleg: [66, 165], rleg: [94, 165],
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
      <svg viewBox="0 0 160 215" width={120} height={200} style={{ overflow: "visible", display: "block" }}>
        {/* HEAD */}
        <circle cx={80} cy={26} r={20} fill={zc("head").fill} stroke={zc("head").stroke} strokeWidth={2} opacity={zc("head").opacity} />
        {/* NECK */}
        <rect x={73} y={44} width={14} height={10} fill="#ecfdf5" stroke="#00a86b" strokeWidth="1.5" opacity={0.4} />
        {/* CHEST / TORSO */}
        <rect x={54} y={54} width={52} height={48} rx={5} fill={zc("chest").fill} stroke={zc("chest").stroke} strokeWidth={2} opacity={zc("chest").opacity} />
        {/* ABDOMEN */}
        <rect x={57} y={100} width={46} height={26} rx={4} fill={zc("abdomen").fill} stroke={zc("abdomen").stroke} strokeWidth={1.5} opacity={zc("abdomen").opacity} />
        {/* SPINE LINE */}
        <line x1={80} y1={54} x2={80} y2={126} stroke={hurt.has("spine") ? "#ff2d2d" : "#00a86b"} strokeWidth={hurt.has("spine") ? 3.5 : 1.5} opacity={0.75} strokeDasharray={hurt.has("spine") ? "none" : "3 3"} />
        {/* LEFT ARM */}
        <rect x={33} y={56} width={18} height={54} rx={8} fill={zc("larm").fill} stroke={zc("larm").stroke} strokeWidth={1.5} opacity={zc("larm").opacity} />
        {/* RIGHT ARM */}
        <rect x={109} y={56} width={18} height={54} rx={8} fill={zc("rarm").fill} stroke={zc("rarm").stroke} strokeWidth={1.5} opacity={zc("rarm").opacity} />
        {/* LEFT LEG */}
        <rect x={57} y={128} width={19} height={65} rx={7} fill={zc("lleg").fill} stroke={zc("lleg").stroke} strokeWidth={1.5} opacity={zc("lleg").opacity} />
        {/* RIGHT LEG */}
        <rect x={84} y={128} width={19} height={65} rx={7} fill={zc("rleg").fill} stroke={zc("rleg").stroke} strokeWidth={1.5} opacity={zc("rleg").opacity} />
        {/* Pulse dots on injured zones */}
        {hurtArr.map((k, idx) => {
          const pos = PULSE_POSITIONS[k];
          if (!pos) return null;
          return (
            <circle
              key={k}
              cx={pos[0]} cy={pos[1]} r={6}
              fill="#ff2d2d" opacity={0.9}
              style={{ animation: `bodyPulse 1.2s ${idx * 0.15}s ease-in-out infinite` }}
            />
          );
        })}
      </svg>

      {/* Injury labels */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", justifyContent: "center", maxWidth: "200px" }}>
        {pending ? (
          <span style={{ fontSize: "11px", color: "#9ca3af" }}>Assessment pending</span>
        ) : injuries.length > 0 ? (
          injuries.map(inj => (
            <span key={inj} style={{ fontSize: "9px", background: "#fff0f0", color: "#cc0000", border: "1px solid #ff2d2d33", padding: "2px 7px", borderRadius: "2px" }}>{inj}</span>
          ))
        ) : (
          <span style={{ fontSize: "11px", color: "#9ca3af" }}>No injuries predicted</span>
        )}
      </div>
    </div>
  );
}

// ─── Patient Queue Card ────────────────────────────────────────────────────────

function PatientCard({
  patient, selected, etaSecs, bloodGroup, bloodLoading, onClick,
}: {
  patient: Patient; selected: boolean; etaSecs: number; bloodGroup: string | null; bloodLoading: boolean; onClick: () => void;
}) {
  const sev = SEV_STYLES[patient.severity] || SEV_STYLES.MODERATE;
  const injuries = getInjuries(patient);
  const isOnScene = patient.status === "ON_SCENE";
  const isResolved = patient.status === "RESOLVED";
  const hasUnits = patient.dispatchedUnits.some(u => u.status === "DISPATCHED" || u.status === "EN_ROUTE" || u.status === "ON_SCENE");
  const etaDisplay = isOnScene ? "ARRIVED" : isResolved ? "CLOSED" : !hasUnits ? "ETA —" : etaSecs === 0 ? "ARRIVING" : fmtEta(etaSecs);
  const etaColor = isOnScene || isResolved ? "#00a86b" : (etaSecs < 180 && hasUnits ? "#cc0000" : "#00a86b");

  return (
    <div onClick={onClick} style={{
      backgroundColor: isResolved ? "#f9fafb" : "#fff",
      border: `2px solid ${selected ? "#00a86b" : "#e5e7eb"}`,
      borderLeft: `5px solid ${isOnScene || isResolved ? "#00a86b" : sev.border}`,
      marginBottom: "10px",
      padding: "14px",
      cursor: "pointer",
      opacity: isResolved ? 0.65 : 1,
      boxShadow: selected ? "0 2px 16px rgba(0,168,107,0.15)" : "0 1px 4px rgba(0,0,0,0.06)",
      transition: "all 0.15s",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
        <span style={{ background: sev.bg, color: sev.text, border: `1px solid ${sev.border}`, fontSize: "10px", fontWeight: 700, letterSpacing: "1.5px", padding: "2px 8px", borderRadius: "2px" }}>{patient.severity}</span>
        <span style={{ fontSize: isOnScene || isResolved ? "14px" : "24px", fontWeight: 800, color: etaColor, fontVariantNumeric: "tabular-nums", animation: etaSecs < 60 && hasUnits && !isOnScene && !isResolved ? "etaBlink 1s infinite" : "none" }}>
          {etaDisplay}{isOnScene ? " ✓" : isResolved ? " ✓" : ""}
        </span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
        <span style={{ fontSize: "13px", fontWeight: 600, color: "#111827" }}>{patient.vehicleNumber}</span>
        <span style={{ fontSize: "12px", color: "#6b7280" }}>👤 {patient.passengers}</span>
      </div>
      <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "8px" }}>
        {isResolved
          ? <span style={{ fontSize: "9px", background: "#f0fff8", color: "#006b3c", border: "1px solid #00a86b33", padding: "1px 6px", borderRadius: "2px" }}>CASE CLOSED</span>
          : injuries.length > 0
            ? injuries.slice(0, 2).map(inj => <span key={inj} style={{ fontSize: "9px", background: "#fff0f0", color: "#cc0000", border: "1px solid #ff2d2d33", padding: "1px 6px", borderRadius: "2px" }}>{inj}</span>)
            : <span style={{ fontSize: "9px", color: "#9ca3af" }}>Assessment pending</span>
        }
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "11px", fontWeight: 700, color: bloodGroup ? "#cc0000" : "#9ca3af" }}>
          {bloodLoading ? "🩸 Fetching…" : bloodGroup ? `🩸 ${bloodGroup}` : "🩸 Unknown — O-"}
        </span>
        <span style={{ fontSize: "10px", color: "#00a86b", borderBottom: "1px solid #00a86b", cursor: "pointer" }}>VIEW →</span>
      </div>
    </div>
  );
}

// ─── Checklist (per-patient, persisted in ref) ──────────────────────────────

function buildItems(patient: Patient): { text: string; done: boolean }[] {
  const claudeItems = parseChecklistItems(patient.hospitalPrep || patient.aiTriageJson?.hospitalPrep || "");
  const all = [...FIXED_CHECKLIST, ...claudeItems.filter(c => !FIXED_CHECKLIST.some(f => f.toLowerCase() === c.toLowerCase()))];
  return all.map(text => ({ text, done: false }));
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function HospitalDashboard() {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selected, setSelected] = useState<Patient | null>(null);
  const [etaMap, setEtaMap] = useState<Record<string, number>>({});
  const [bloodMap, setBloodMap] = useState<Record<string, string | null>>({}); // null = unknown
  const [bloodLoading, setBloodLoading] = useState<Record<string, boolean>>({});
  // Map of incidentId → checklist items (persisted across patient switches)
  const checklistRef = useRef<Record<string, { text: string; done: boolean }[]>>({});
  const [, forceUpdate] = useState(0); // trigger re-render on checklist change
  const [now, setNow] = useState<Date | null>(null);

  // Clock
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Fetch blood group for a patient
  const fetchBlood = useCallback(async (vehicleNumber: string, incidentId: string) => {
    if (bloodMap[incidentId] !== undefined || bloodLoading[incidentId]) return;
    setBloodLoading(prev => ({ ...prev, [incidentId]: true }));
    try {
      const r = await fetch(`${API}/api/vehicle/${encodeURIComponent(vehicleNumber)}`);
      if (!r.ok) throw new Error("not found");
      const d = await r.json();
      const bg = d.bloodGroup || d.vehicle?.bloodGroup || null;
      setBloodMap(prev => ({ ...prev, [incidentId]: bg }));
    } catch {
      setBloodMap(prev => ({ ...prev, [incidentId]: null }));
    } finally {
      setBloodLoading(prev => ({ ...prev, [incidentId]: false }));
    }
  }, [bloodMap, bloodLoading]);

  // Add / update patient in state
  const upsertPatient = useCallback((inc: Patient) => {
    setPatients(prev => {
      const exists = prev.find(p => p.incidentId === inc.incidentId);
      const next = exists ? prev.map(p => p.incidentId === inc.incidentId ? inc : p) : [inc, ...prev];
      const newEtas: Record<string, number> = {};
      next.forEach(p => { newEtas[p.incidentId] = getAmbEtaSecs(p); });
      setEtaMap(cur => ({ ...cur, ...newEtas }));
      return sortPatients(next, { ...etaMap, ...newEtas });
    });
    setSelected(prev => {
      if (prev?.incidentId === inc.incidentId) return inc; // Update selected
      if (!prev) return inc; // Auto-select if nothing selected
      return prev;
    });
    // Ensure checklist exists for this patient
    if (!checklistRef.current[inc.incidentId]) {
      checklistRef.current[inc.incidentId] = buildItems(inc);
    }
    fetchBlood(inc.vehicleNumber, inc.incidentId);
  }, [etaMap, fetchBlood]);

  // Socket setup — runs once on mount
  useEffect(() => {
    const s = io(API, { transports: ["websocket", "polling"], reconnectionDelay: 3000 });
    socketRef.current = s;

    s.on("connect", () => { setIsConnected(true); setReconnecting(false); });
    s.on("disconnect", () => { setIsConnected(false); setReconnecting(true); });
    s.on("reconnect_attempt", () => setReconnecting(true));
    s.on("reconnect", () => { setIsConnected(true); setReconnecting(false); });

    // Join hospital room
    s.emit("join_room", "hospital_staff");

    const onNew = (inc: Patient) => {
      if (!inc.hospitalPrep && !inc.aiTriage) return; // skip untriaged
      chime();
      toast.success(`🏥 New patient incoming — ${inc.severity}`, {
        duration: 5000,
        style: { background: "#fff", border: "2px solid #00a86b", color: "#006b3c", fontWeight: 600 },
      });
      upsertPatient(inc);
    };

    const onUpdate = (inc: Patient) => upsertPatient(inc);

    const onAlert = (inc: Patient) => {
      chime();
      toast.success(`🚨 Hospital alert — ${inc.severity} | ${inc.vehicleNumber}`, {
        duration: 6000,
        style: { background: "#fff0f0", border: "2px solid #ff2d2d", color: "#cc0000", fontWeight: 600 },
      });
      upsertPatient(inc);
    };

    s.on("new_incident", onNew);
    s.on("status_update", onUpdate);
    s.on("hospital_alert", onAlert);
    s.on("unit_dispatched", onUpdate);
    s.on("incident_resolved", onUpdate);

    return () => {
      s.off("new_incident", onNew);
      s.off("status_update", onUpdate);
      s.off("hospital_alert", onAlert);
      s.off("unit_dispatched", onUpdate);
      s.off("incident_resolved", onUpdate);
      s.disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Load existing incidents once
  useEffect(() => {
    fetch(`${API}/api/incidents/active`).then(r => r.json()).then(d => {
      if (d.ok && Array.isArray(d.incidents)) {
        d.incidents.filter((i: Patient) => i.hospitalPrep || i.aiTriage).forEach((inc: Patient) => upsertPatient(inc));
      }
    }).catch(() => { /* ignore */ });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ETA countdown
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

  // Checklist helpers
  const getChecklist = (incidentId: string) => checklistRef.current[incidentId] || [];
  const toggleCheck = useCallback((incidentId: string, i: number) => {
    const items = checklistRef.current[incidentId];
    if (!items) return;
    items[i] = { ...items[i], done: !items[i].done };
    forceUpdate(n => n + 1);
  }, []);

  // Sort patients when etaMap changes
  useEffect(() => {
    if (patients.length <= 1) return;
    setPatients(prev => sortPatients(prev, etaMap));
  }, [etaMap]); // eslint-disable-line react-hooks/exhaustive-deps

  const selEta = selected ? (etaMap[selected.incidentId] ?? 0) : 0;
  const selInjuries = selected ? getInjuries(selected) : [];
  const selChecklist = selected ? getChecklist(selected.incidentId) : [];
  const selBlood = selected ? bloodMap[selected.incidentId] : undefined;
  const selBloodLoading = selected ? (bloodLoading[selected.incidentId] ?? false) : false;
  const doneCount = selChecklist.filter(c => c.done).length;
  const totalCount = selChecklist.length;
  const pct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;
  const progressColor = pct === 100 ? "#00a86b" : pct > 70 ? "#3b82f6" : pct > 40 ? "#ff8800" : "#cc0000";
  const selUnits = selected?.dispatchedUnits.filter(u => u.status === "DISPATCHED" || u.status === "EN_ROUTE") ?? [];
  const selHasUnits = selected?.dispatchedUnits.some(u => u.status === "DISPATCHED" || u.status === "EN_ROUTE") ?? false;

  // Countdown color
  const etaColor = selEta === 0 ? "#00a86b" : selEta < 60 ? "#cc0000" : selEta < 180 ? "#ff8800" : "#00a86b";
  const etaText = !selHasUnits ? "—:——" : selEta === 0 ? "00:00" : fmtEta(selEta);

  // Build notification log from timeline + known events
  const buildLog = (p: Patient): string[] => {
    const entries: string[] = [];
    const t = new Date(p.createdAt).toLocaleTimeString("en-IN");
    entries.push(`Alert received from DispatchAI at ${t}`);
    if (p.severity) entries.push(`AI triage completed — severity: ${p.severity}`);
    const dispatched = p.dispatchedUnits.filter(u => u.status !== "STANDBY");
    if (dispatched.length) entries.push(`Units dispatched: ${dispatched.map(u => u.type.replace("_", " ")).join(", ")}`);
    if (p.hospitalAlerted) entries.push(`Hospital alert sent by operator`);
    if (Array.isArray(p.timeline)) {
      p.timeline.forEach(e => {
        const tStr = new Date(e.time).toLocaleTimeString("en-IN");
        entries.push(`[${tStr}] ${e.event}`);
      });
    }
    return entries;
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafb", fontFamily: "'DM Sans', system-ui, sans-serif", color: "#111827" }}>
      <Toaster position="top-right" />
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      <style>{`
        * { box-sizing: border-box; }
        @keyframes bodyPulse { 0%,100%{opacity:0.9;r:6}55%{opacity:0.3;r:4} }
        @keyframes etaBlink  { 0%,100%{opacity:1}50%{opacity:0.5} }
        @keyframes logFadeIn { from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:translateX(0)} }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background:#d1d5db; border-radius:2px; }
      `}</style>

      {/* ── STICKY HEADER ── */}
      <header style={{ background: "#fff", borderBottom: "2px solid #e5e7eb", height: "56px", padding: "0 24px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 6px rgba(0,0,0,0.07)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
            <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: "#00a86b", display: "inline-block" }} />
            <span style={{ fontSize: "15px", fontWeight: 800, color: "#111827" }}>DispatchAI</span>
            <span style={{ fontSize: "12px", color: "#9ca3af" }}>· Hospital Module</span>
          </div>
          <div style={{ width: "1px", height: "22px", background: "#e5e7eb" }} />
          <span style={{ fontSize: "14px", fontWeight: 600, color: "#374151" }}>🏥 City Trauma Center, Pune</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "20px", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
              {now ? now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "--:--:--"}
            </div>
            <div style={{ fontSize: "10px", color: "#9ca3af" }}>{now ? now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "Loading..."}</div>
          </div>
          <div style={{ background: "#fff8f0", border: "1px solid #ff8800", borderRadius: "4px", padding: "4px 12px", textAlign: "center" }}>
            <div style={{ fontSize: "10px", color: "#c45300", fontWeight: 700, letterSpacing: "0.5px" }}>ER CAPACITY</div>
            <div style={{ fontSize: "18px", fontWeight: 800, color: "#c45300" }}>67%</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
            <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: isConnected ? "#00a86b" : "#cc0000" }} />
            <span style={{ fontSize: "11px", fontWeight: 600, color: isConnected ? "#006b3c" : "#cc0000" }}>
              {reconnecting ? "RECONNECTING..." : isConnected ? "LIVE" : "OFFLINE"}
            </span>
          </div>
        </div>
      </header>

      {/* ── 2-COLUMN ── */}
      <div style={{ display: "grid", gridTemplateColumns: "380px 1fr", minHeight: "calc(100vh - 56px)" }}>

        {/* ══ LEFT — Queue ═══════════════════════════════════════════════════ */}
        <div style={{ borderRight: "2px solid #e5e7eb", background: "#fff", display: "flex", flexDirection: "column", height: "calc(100vh - 56px)", position: "sticky", top: "56px" }}>
          <div style={{ padding: "16px 18px 12px", borderBottom: "1px solid #e5e7eb" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "2px" }}>INCOMING PATIENTS</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "24px", fontWeight: 800, color: "#111827" }}>
                {patients.length} <span style={{ fontSize: "14px", color: "#6b7280", fontWeight: 500 }}>en route</span>
              </span>
              <span style={{ fontSize: "10px", background: patients.some(p => p.severity === "CRITICAL") ? "#fff0f0" : "#f0fff8", color: patients.some(p => p.severity === "CRITICAL") ? "#cc0000" : "#006b3c", border: `1px solid ${patients.some(p => p.severity === "CRITICAL") ? "#ff2d2d" : "#00a86b"}`, padding: "3px 10px", fontWeight: 700, borderRadius: "3px" }}>
                {patients.some(p => p.severity === "CRITICAL") ? "🔴 CRITICAL INCOMING" : "● MONITORING"}
              </span>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
            {patients.length === 0 ? (
              <div style={{ paddingTop: "56px", textAlign: "center", color: "#9ca3af" }}>
                <div style={{ width: "12px", height: "12px", borderRadius: "50%", background: "#00a86b", margin: "0 auto 12px", animation: "bodyPulse 2s ease-in-out infinite" }} />
                <div style={{ fontSize: "14px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>No incoming patients.</div>
                <div style={{ fontSize: "12px" }}>System monitoring active.</div>
              </div>
            ) : patients.map((p, index) => (
              <PatientCard
                key={p.incidentId || p._id || p.createdAt || `pat-${index}`}
                patient={{ ...p, incidentId: p.incidentId || p._id || `INC-UNKNOWN-${index}` }}
                selected={(selected?.incidentId || selected?._id) === (p.incidentId || p._id)}
                etaSecs={etaMap[p.incidentId || p._id || ""] ?? 0}
                bloodGroup={bloodMap[p.incidentId || p._id || ""] ?? null}
                bloodLoading={bloodLoading[p.incidentId || p._id || ""] ?? false}
                onClick={() => setSelected(p)}
              />
            ))}
          </div>
        </div>

        {/* ══ RIGHT — Detail ══════════════════════════════════════════════════ */}
        <div style={{ overflowY: "auto", padding: "20px 24px" }}>
          {!selected ? (
            <div style={{ paddingTop: "80px", textAlign: "center", color: "#9ca3af" }}>
              <div style={{ fontSize: "48px", marginBottom: "12px" }}>🏥</div>
              <div style={{ fontSize: "16px", color: "#6b7280", fontWeight: 600 }}>Select a patient from the queue</div>
              <div style={{ fontSize: "12px", marginTop: "6px" }}>Pre-arrival details will appear here</div>
            </div>
          ) : (
            <div style={{ maxWidth: "880px" }}>

              {/* ── ETA Hero ── */}
              <div style={{ background: "#fff", border: "2px solid #e5e7eb", borderTop: `5px solid ${etaColor}`, padding: "20px 24px", marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "4px" }}>
                    {selEta === 0 && selHasUnits ? "STATUS" : "ARRIVING IN"}
                  </div>
                  <div style={{ fontSize: "56px", fontWeight: 800, color: etaColor, fontVariantNumeric: "tabular-nums", lineHeight: 1, animation: selEta < 60 && selHasUnits ? "etaBlink 1s infinite" : "none" }}>
                    {selEta === 0 && selHasUnits ? "ARRIVING NOW" : etaText}
                  </div>
                  <div style={{ fontSize: "11px", color: "#9ca3af", marginTop: "4px" }}>
                    {selHasUnits ? "via ground ambulance" : "Awaiting dispatch from 112 operator"}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "18px", fontWeight: 700, color: "#111827", marginBottom: "4px" }}>{selected.vehicleNumber}</div>
                  <div style={{ fontSize: "12px", color: "#6b7280" }}>G-Force: <strong style={{ color: selected.gforce > 12 ? "#cc0000" : "#374151" }}>{selected.gforce?.toFixed(1)}g</strong></div>
                  <div style={{ fontSize: "12px", color: "#6b7280" }}>Severity: <strong style={{ color: SEV_STYLES[selected.severity]?.text }}>{selected.severity}</strong></div>
                  {/* Blood group safety */}
                  {selBloodLoading ? (
                    <div style={{ marginTop: "6px", fontSize: "11px", color: "#9ca3af" }}>🩸 Fetching patient data…</div>
                  ) : selBlood ? (
                    <div style={{ marginTop: "6px", fontSize: "16px", fontWeight: 800, color: "#cc0000" }}>🩸 {selBlood}</div>
                  ) : (
                    <div style={{ marginTop: "6px", background: "#cc0000", color: "#fff", padding: "4px 10px", fontSize: "11px", fontWeight: 700, lineHeight: 1.4 }}>
                      🩸 Blood group UNKNOWN<br />Use O- (universal donor) until confirmed
                    </div>
                  )}
                </div>
              </div>

              {/* ── Detail grid ── */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
                {/* SVG Body Diagram */}
                <div style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "16px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "10px" }}>PREDICTED INJURIES</div>
                  <BodyDiagram injuries={selInjuries} pending={!selected.aiTriageJson} />
                </div>

                {/* Patient info */}
                <div style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "16px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "10px" }}>PATIENT INFO</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                    {[
                      { label: "Passengers", value: String(selected.passengers) },
                      { label: "Impact Force", value: `${selected.gforce?.toFixed(1)}g` },
                      { label: "GPS Lat", value: `${selected.gps.lat.toFixed(4)}°N` },
                      { label: "GPS Lng", value: `${selected.gps.lng.toFixed(4)}°E` },
                    ].map(f => (
                      <div key={f.label} style={{ background: "#f9fafb", padding: "8px", borderRadius: "4px" }}>
                        <div style={{ fontSize: "9px", color: "#9ca3af", marginBottom: "2px", textTransform: "uppercase", letterSpacing: "0.8px" }}>{f.label}</div>
                        <div style={{ fontSize: "14px", fontWeight: 600, color: "#111827" }}>{f.value}</div>
                      </div>
                    ))}
                  </div>
                  {selected.aiTriageJson?.fireRisk && (
                    <div style={{ marginTop: "10px", background: "#fff0f0", border: "1px solid #ff2d2d", padding: "6px 10px", fontSize: "11px", color: "#cc0000", fontWeight: 700 }}>🔥 FIRE RISK — ensure decontamination</div>
                  )}
                  {selected.aiTriageJson?.extractionNeeded && (
                    <div style={{ marginTop: "6px", background: "#fff8f0", border: "1px solid #ff8800", padding: "6px 10px", fontSize: "11px", color: "#c45300", fontWeight: 700 }}>⚙️ EXTRACTION NEEDED</div>
                  )}
                </div>
              </div>

              {/* ── Preparation Checklist ── */}
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "16px 20px", marginBottom: "14px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase" }}>PREPARATION CHECKLIST</div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 700, color: pct === 100 ? "#00a86b" : "#374151" }}>
                      {doneCount}/{totalCount} complete
                      {pct === 100 && <span style={{ marginLeft: "6px", background: "#00a86b", color: "#fff", fontSize: "8px", padding: "1px 6px", letterSpacing: "1px", borderRadius: "2px" }}>READY</span>}
                    </span>
                    <div style={{ width: "90px", height: "6px", background: "#f3f4f6", borderRadius: "3px", overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${pct}%`, background: progressColor, transition: "width 0.3s, background 0.3s" }} />
                    </div>
                  </div>
                </div>
                {selChecklist.map((item, i) => (
                  <label key={i} style={{ display: "flex", alignItems: "flex-start", gap: "10px", cursor: "pointer", padding: "7px 0", borderBottom: "1px solid #f3f4f6" }}>
                    <input type="checkbox" checked={item.done} onChange={() => toggleCheck(selected.incidentId, i)} style={{ width: "16px", height: "16px", marginTop: "1px", accentColor: "#00a86b", flexShrink: 0 }} />
                    <span style={{ fontSize: "13px", color: item.done ? "#9ca3af" : i < FIXED_CHECKLIST.length ? "#111827" : "#374151", textDecoration: item.done ? "line-through" : "none", fontWeight: i < FIXED_CHECKLIST.length ? 600 : 400, lineHeight: 1.4 }}>
                      {i < FIXED_CHECKLIST.length && <span style={{ fontSize: "9px", color: "#00a86b", marginRight: "5px", fontWeight: 700 }}>ALWAYS</span>}
                      {item.text}
                    </span>
                  </label>
                ))}
                {selChecklist.length === 0 && <div style={{ fontSize: "12px", color: "#9ca3af" }}>Generating checklist…</div>}
              </div>

              {/* ── AI Clinical Assessment ── */}
              {selected.aiTriage && (
                <div style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "16px 20px", marginBottom: "14px" }}>
                  <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "8px" }}>AI CLINICAL ASSESSMENT</div>
                  <div style={{ fontSize: "13px", color: "#374151", lineHeight: 1.75, background: "#f8fafb", padding: "12px", borderLeft: "3px solid #00a86b" }}>{selected.aiTriage}</div>
                </div>
              )}

              {/* ── Units en route ── */}
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "14px 20px", marginBottom: "14px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "10px" }}>UNITS EN ROUTE</div>
                {selUnits.length === 0 ? (
                  <div style={{ fontSize: "12px", color: "#9ca3af" }}>Awaiting dispatch from 112 operator</div>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {selUnits.map(u => (
                      <div key={u.type} style={{ background: "#f9fafb", border: "1px solid #e5e7eb", padding: "8px 14px", display: "flex", gap: "8px", alignItems: "center", borderRadius: "4px" }}>
                        <span style={{ fontSize: "20px" }}>{UNIT_ICONS[u.type] || "🚒"}</span>
                        <div>
                          <div style={{ fontSize: "11px", fontWeight: 700, color: "#374151" }}>{u.type.replace("_", " ")}</div>
                          <div style={{ fontSize: "10px", color: "#6b7280" }}>ETA: {u.eta}</div>
                          <div style={{ fontSize: "9px", color: u.status === "ON_SCENE" ? "#00a86b" : "#ff8800", fontWeight: 600 }}>{u.status.replace("_", " ")}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* ── Notification log ── */}
              <div style={{ background: "#fff", border: "1px solid #e5e7eb", padding: "14px 20px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#9ca3af", letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "8px" }}>NOTIFICATION LOG</div>
                <div style={{ maxHeight: "150px", overflowY: "auto" }}>
                  {buildLog(selected).map((entry, i) => (
                    <div key={i} style={{ fontSize: "11px", color: i === 0 ? "#374151" : "#9ca3af", marginBottom: "3px", fontFamily: "'Courier New', monospace", animation: "logFadeIn 0.3s ease-out" }}>
                      {entry}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
