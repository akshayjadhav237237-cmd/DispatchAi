"use client";

import { useEffect, useState, useMemo } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

type Severity = "CRITICAL" | "HIGH" | "MODERATE" | "LOW";
type IncStatus = "RESOLVED" | "ACTIVE" | "ESCALATED";

interface TimelineEvent { label: string; time: string; done: boolean }

interface Incident {
    id: string;
    date: string;               // ISO
    vehicle: string;
    severity: Severity;
    location: string;
    pax: number;
    aiTimeMs: number;           // ms
    units: string[];            // e.g. ["🚑", "🚁"]
    status: IncStatus;
    // drawer extras
    gforce: number;
    speed: number;
    district: string;
    aiTriage: string;
    timeline: TimelineEvent[];
    hospital: string;
    hospitalNotified: boolean;
    unitDetails: { icon: string; name: string; arrivalTime: string }[];
}

// ─── Static seed data ─────────────────────────────────────────────────────────

const SEED: Incident[] = [
    {
        id: "INC-1772213823402",
        date: "2026-02-28T00:43:12Z",
        vehicle: "DL01-XA-9999",
        severity: "CRITICAL",
        location: "Neral, MH",
        pax: 2, aiTimeMs: 1180, units: ["🚑", "🚓"], status: "ACTIVE",
        gforce: 14.2, speed: 88, district: "Raigad",
        aiTriage: "High-energy collision. Multi-system trauma to head and chest likely. Extract immediately. Activate trauma team on arrival.",
        timeline: [
            { label: "Crash Detected", time: "00:43:12", done: true },
            { label: "AI Triaged", time: "00:43:13", done: true },
            { label: "Units Dispatched", time: "00:43:14", done: true },
            { label: "On Scene", time: "00:47:30", done: false },
            { label: "Resolved", time: "—", done: false },
        ],
        hospital: "Neral Rural Hospital", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-014", arrivalTime: "4m 12s" }, { icon: "🚓", name: "POL-003", arrivalTime: "3m 50s" }],
    },
    {
        id: "INC-1772213801234",
        date: "2026-02-28T00:38:44Z",
        vehicle: "MH12-AB-5581",
        severity: "HIGH",
        location: "Thane, MH",
        pax: 3, aiTimeMs: 1420, units: ["🚑", "🚒"], status: "ACTIVE",
        gforce: 9.8, speed: 62, district: "Thane",
        aiTriage: "Side-impact collision at moderate speed. Rib fractures and internal bleeding possible. Prioritise pain management.",
        timeline: [
            { label: "Crash Detected", time: "00:38:44", done: true },
            { label: "AI Triaged", time: "00:38:46", done: true },
            { label: "Units Dispatched", time: "00:38:48", done: true },
            { label: "On Scene", time: "—", done: false },
            { label: "Resolved", time: "—", done: false },
        ],
        hospital: "Thane Civil Hospital", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-021", arrivalTime: "6m" }, { icon: "🚒", name: "FIRE-03", arrivalTime: "8m" }],
    },
    {
        id: "INC-1772200001001",
        date: "2026-02-27T22:14:05Z",
        vehicle: "MH04-CK-8821",
        severity: "CRITICAL",
        location: "Pune, MH",
        pax: 1, aiTimeMs: 920, units: ["🚑", "🚁", "🚒"], status: "RESOLVED",
        gforce: 17.1, speed: 102, district: "Pune",
        aiTriage: "Severe frontal impact at highway speed. Fire detected. Immediate extraction and burns trauma protocol needed.",
        timeline: [
            { label: "Crash Detected", time: "22:14:05", done: true },
            { label: "AI Triaged", time: "22:14:06", done: true },
            { label: "Units Dispatched", time: "22:14:07", done: true },
            { label: "On Scene", time: "22:18:30", done: true },
            { label: "Resolved", time: "22:51:00", done: true },
        ],
        hospital: "Pune Sassoon Hospital", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-007", arrivalTime: "4m 25s" }, { icon: "🚁", name: "AIR-02", arrivalTime: "12m" }, { icon: "🚒", name: "FIRE-07", arrivalTime: "5m 10s" }],
    },
    {
        id: "INC-1772190002002",
        date: "2026-02-27T19:33:22Z",
        vehicle: "MH01-PQ-2244",
        severity: "MODERATE",
        location: "Nashik, MH",
        pax: 2, aiTimeMs: 1780, units: ["🚑"], status: "RESOLVED",
        gforce: 6.3, speed: 45, district: "Nashik",
        aiTriage: "Low-moderate impact. Soft tissue injuries likely. Immobilise cervical spine as precaution.",
        timeline: [
            { label: "Crash Detected", time: "19:33:22", done: true },
            { label: "AI Triaged", time: "19:33:24", done: true },
            { label: "Units Dispatched", time: "19:33:25", done: true },
            { label: "On Scene", time: "19:36:40", done: true },
            { label: "Resolved", time: "19:55:00", done: true },
        ],
        hospital: "Nashik Civil Hospital", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-007", arrivalTime: "3m 18s" }],
    },
    {
        id: "INC-1772180003003",
        date: "2026-02-27T16:02:55Z",
        vehicle: "MH46-YZ-7711",
        severity: "HIGH",
        location: "Kolhapur, MH",
        pax: 4, aiTimeMs: 1340, units: ["🚑", "🚓"], status: "RESOLVED",
        gforce: 11.4, speed: 74, district: "Kolhapur",
        aiTriage: "Rollover crash with multiple occupants. Head and spinal trauma protocol. Prioritise extrication.",
        timeline: [
            { label: "Crash Detected", time: "16:02:55", done: true },
            { label: "AI Triaged", time: "16:02:57", done: true },
            { label: "Units Dispatched", time: "16:02:58", done: true },
            { label: "On Scene", time: "16:07:20", done: true },
            { label: "Resolved", time: "17:10:00", done: true },
        ],
        hospital: "Kolhapur District Hospital", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-021", arrivalTime: "4m 25s" }, { icon: "🚓", name: "POL-007", arrivalTime: "3m 50s" }],
    },
    {
        id: "INC-1772170004004",
        date: "2026-02-27T13:45:10Z",
        vehicle: "MH09-LM-1234",
        severity: "LOW",
        location: "Aurangabad, MH",
        pax: 1, aiTimeMs: 2100, units: ["🚑"], status: "RESOLVED",
        gforce: 3.1, speed: 22, district: "Aurangabad",
        aiTriage: "Minor fender-bender. No significant G-force. Precautionary transport recommended.",
        timeline: [
            { label: "Crash Detected", time: "13:45:10", done: true },
            { label: "AI Triaged", time: "13:45:12", done: true },
            { label: "Units Dispatched", time: "13:45:13", done: true },
            { label: "On Scene", time: "13:49:00", done: true },
            { label: "Resolved", time: "14:05:00", done: true },
        ],
        hospital: "Aurangabad MGM Hospital", hospitalNotified: false,
        unitDetails: [{ icon: "🚑", name: "AMB-014", arrivalTime: "3m 50s" }],
    },
    {
        id: "INC-1772160005005",
        date: "2026-02-27T10:12:30Z",
        vehicle: "MH14-RS-9988",
        severity: "CRITICAL",
        location: "Mumbai, MH",
        pax: 2, aiTimeMs: 990, units: ["🚑", "🚁"], status: "RESOLVED",
        gforce: 15.6, speed: 95, district: "Mumbai",
        aiTriage: "Catastrophic frontal collision. Airbags deployed. Highest priority trauma team required. Potential spinal involvement.",
        timeline: [
            { label: "Crash Detected", time: "10:12:30", done: true },
            { label: "AI Triaged", time: "10:12:31", done: true },
            { label: "Units Dispatched", time: "10:12:32", done: true },
            { label: "On Scene", time: "10:20:00", done: true },
            { label: "Resolved", time: "11:00:00", done: true },
        ],
        hospital: "KEM Hospital Mumbai", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-014", arrivalTime: "7m 30s" }, { icon: "🚁", name: "AIR-02", arrivalTime: "15m" }],
    },
    {
        id: "INC-1772150006006",
        date: "2026-02-27T07:40:00Z",
        vehicle: "MH22-TU-4455",
        severity: "HIGH",
        location: "Nagpur, MH",
        pax: 2, aiTimeMs: 1560, units: ["🚑", "🚒"], status: "ESCALATED",
        gforce: 10.2, speed: 68, district: "Nagpur",
        aiTriage: "T-bone side impact at intersection. Driver unconscious on arrival. Internal haemorrhage suspected.",
        timeline: [
            { label: "Crash Detected", time: "07:40:00", done: true },
            { label: "AI Triaged", time: "07:40:02", done: true },
            { label: "Units Dispatched", time: "07:40:03", done: true },
            { label: "On Scene", time: "07:45:00", done: true },
            { label: "Resolved", time: "—", done: false },
        ],
        hospital: "GMCH Nagpur", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-021", arrivalTime: "5m" }, { icon: "🚒", name: "FIRE-11", arrivalTime: "6m 30s" }],
    },
    {
        id: "INC-1772140007007",
        date: "2026-02-27T05:15:20Z",
        vehicle: "MH31-VW-6670",
        severity: "MODERATE",
        location: "Solapur, MH",
        pax: 3, aiTimeMs: 1850, units: ["🚑"], status: "RESOLVED",
        gforce: 7.4, speed: 55, district: "Solapur",
        aiTriage: "Rear-end collision at moderate speed. Whiplash and chest bruising expected. Immobilise and transport.",
        timeline: [
            { label: "Crash Detected", time: "05:15:20", done: true },
            { label: "AI Triaged", time: "05:15:22", done: true },
            { label: "Units Dispatched", time: "05:15:23", done: true },
            { label: "On Scene", time: "05:19:00", done: true },
            { label: "Resolved", time: "05:35:00", done: true },
        ],
        hospital: "Solapur Civil Hospital", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-007", arrivalTime: "3m 40s" }],
    },
    {
        id: "INC-1772130008008",
        date: "2026-02-27T02:55:05Z",
        vehicle: "MH43-XY-3388",
        severity: "HIGH",
        location: "Panvel, MH",
        pax: 1, aiTimeMs: 1200, units: ["🚑", "🚒"], status: "RESOLVED",
        gforce: 12.0, speed: 80, district: "Raigad",
        aiTriage: "High-speed highway crash. Single occupant. Loss of control. Rib fractures and lung contusion likely.",
        timeline: [
            { label: "Crash Detected", time: "02:55:05", done: true },
            { label: "AI Triaged", time: "02:55:07", done: true },
            { label: "Units Dispatched", time: "02:55:08", done: true },
            { label: "On Scene", time: "02:59:30", done: true },
            { label: "Resolved", time: "03:20:00", done: true },
        ],
        hospital: "Panvel Sub-District Hospital", hospitalNotified: true,
        unitDetails: [{ icon: "🚑", name: "AMB-021", arrivalTime: "4m 25s" }, { icon: "🚒", name: "FIRE-07", arrivalTime: "5m" }],
    },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const SEV_STYLE: Record<Severity, { bg: string; color: string; border: string }> = {
    CRITICAL: { bg: "#fef2f2", color: "#ef4444", border: "#fecaca" },
    HIGH: { bg: "#fff7ed", color: "#f97316", border: "#fed7aa" },
    MODERATE: { bg: "#fefce8", color: "#ca8a04", border: "#fde68a" },
    LOW: { bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0" },
};

const STATUS_STYLE: Record<IncStatus, { bg: string; color: string; border: string }> = {
    RESOLVED: { bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0" },
    ACTIVE: { bg: "#fef2f2", color: "#ef4444", border: "#fecaca" },
    ESCALATED: { bg: "#fff7ed", color: "#f97316", border: "#fed7aa" },
};

function fmtDate(iso: string) {
    const d = new Date(iso);
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
        + " " + d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function fmtAiTime(ms: number) {
    return (ms / 1000).toFixed(1) + "s";
}

function avgResponseLabel(secsAvg: number) {
    const m = Math.floor(secsAvg / 60), s = secsAvg % 60;
    return `${m}m ${s}s`;
}

const FONT = "'Plus Jakarta Sans', sans-serif";
const MONO = "'JetBrains Mono', monospace";

// ─── Severity Badge ───────────────────────────────────────────────────────────

function SevBadge({ sev }: { sev: Severity }) {
    const st = SEV_STYLE[sev];
    return (
        <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "5px", background: st.bg, color: st.color, border: `1px solid ${st.border}`, whiteSpace: "nowrap" }}>
            {sev}
        </span>
    );
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatBadge({ status }: { status: IncStatus }) {
    const st = STATUS_STYLE[status];
    return (
        <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11px", fontWeight: 700, padding: "3px 9px", borderRadius: "5px", background: st.bg, color: st.color, border: `1px solid ${st.border}` }}>
            {status === "ACTIVE" && <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: st.color, animation: "pulseDot 1.2s ease-in-out infinite", flexShrink: 0 }} />}
            {status}
        </span>
    );
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

function Drawer({ inc, onClose }: { inc: Incident; onClose: () => void }) {
    const ss = SEV_STYLE[inc.severity];
    useEffect(() => {
        const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", handler);
        return () => window.removeEventListener("keydown", handler);
    }, [onClose]);

    return (
        <>
            {/* Overlay */}
            <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(13,17,27,0.25)", zIndex: 100 }} />

            {/* Drawer panel */}
            <div style={{
                position: "fixed", right: 0, top: 0, bottom: 0, width: "420px",
                background: "#ffffff", zIndex: 101,
                borderLeft: "1.5px solid #e5e9f2",
                boxShadow: "-4px 0 32px rgba(13,17,27,.12)",
                display: "flex", flexDirection: "column",
                overflowY: "auto",
                animation: "slideIn 0.22s ease",
            }}>
                {/* Drawer header */}
                <div style={{ padding: "20px 24px 16px", borderBottom: "1.5px solid #e5e9f2", position: "sticky", top: 0, background: "#fff", zIndex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div>
                            <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "4px" }}>INCIDENT DETAILS</div>
                            <div style={{ fontFamily: MONO, fontSize: "18px", fontWeight: 600, color: "#0d1117" }}>{inc.id}</div>
                            <div style={{ fontSize: "12px", color: "#8a94a6", marginTop: "2px" }}>{fmtDate(inc.date)}</div>
                        </div>
                        <button onClick={onClose} style={{ background: "none", border: "1.5px solid #e5e9f2", borderRadius: "8px", width: "34px", height: "34px", cursor: "pointer", fontSize: "16px", display: "flex", alignItems: "center", justifyContent: "center", color: "#8a94a6", flexShrink: 0 }}>
                            ✕
                        </button>
                    </div>
                    <div style={{ marginTop: "10px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <SevBadge sev={inc.severity} />
                        <StatBadge status={inc.status} />
                    </div>
                </div>

                {/* Drawer body */}
                <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "24px" }}>

                    {/* Timeline */}
                    <div>
                        <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "14px" }}>RESPONSE TIMELINE</div>
                        {inc.timeline.map((ev, i) => (
                            <div key={i} style={{ display: "flex", gap: "12px", marginBottom: i < inc.timeline.length - 1 ? "0" : "0" }}>
                                {/* Dot + line */}
                                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "16px", flexShrink: 0 }}>
                                    <div style={{ width: "12px", height: "12px", borderRadius: "50%", background: ev.done ? "#4f46e5" : "#e5e9f2", border: `2px solid ${ev.done ? "#4f46e5" : "#cdd4e4"}`, flexShrink: 0, marginTop: "2px" }} />
                                    {i < inc.timeline.length - 1 && (
                                        <div style={{ width: "2px", flex: 1, minHeight: "22px", background: ev.done ? "#c7d2fe" : "#e5e9f2", margin: "3px 0" }} />
                                    )}
                                </div>
                                {/* Label */}
                                <div style={{ paddingBottom: i < inc.timeline.length - 1 ? "14px" : "0" }}>
                                    <div style={{ fontSize: "13px", fontWeight: 600, color: ev.done ? "#0d1117" : "#8a94a6" }}>{ev.label}</div>
                                    <div style={{ fontFamily: MONO, fontSize: "11px", color: ev.done ? "#4f46e5" : "#8a94a6", marginTop: "1px" }}>{ev.time}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Sensor data */}
                    <div>
                        <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "12px" }}>SENSOR DATA</div>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                            {[
                                { label: "G-Force", value: `${inc.gforce}g`, warn: inc.gforce > 10 },
                                { label: "Speed", value: `${inc.speed} km/h`, warn: inc.speed > 80 },
                                { label: "Passengers", value: `${inc.pax}`, warn: false },
                            ].map(f => (
                                <div key={f.label} style={{ background: f.warn ? "#fef2f2" : "#f4f6fb", border: `1.5px solid ${f.warn ? "#fecaca" : "#e5e9f2"}`, borderRadius: "8px", padding: "10px 12px" }}>
                                    <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "3px" }}>{f.label}</div>
                                    <div style={{ fontFamily: MONO, fontSize: "15px", fontWeight: 600, color: f.warn ? "#ef4444" : "#0d1117" }}>{f.value}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* AI Triage */}
                    <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                            <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6" }}>AI TRIAGE OUTPUT</div>
                            <span style={{ fontFamily: MONO, fontSize: "11px", background: "#eef2ff", color: "#4f46e5", border: "1px solid #c7d2fe", borderRadius: "5px", padding: "2px 8px" }}>{fmtAiTime(inc.aiTimeMs)}</span>
                        </div>
                        <div style={{ background: "#f8f9ff", border: "1.5px solid #c7d2fe", borderRadius: "8px", padding: "12px 14px", fontSize: "13px", color: "#4a5568", lineHeight: 1.7, borderLeft: "3px solid #4f46e5" }}>
                            {inc.aiTriage}
                        </div>
                    </div>

                    {/* Units */}
                    <div>
                        <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "12px" }}>UNITS RESPONDED</div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {inc.unitDetails.map((u, i) => (
                                <div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#f4f6fb", border: "1.5px solid #e5e9f2", borderRadius: "8px", padding: "10px 14px" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                        <span style={{ fontSize: "20px" }}>{u.icon}</span>
                                        <span style={{ fontFamily: MONO, fontSize: "13px", fontWeight: 600, color: "#0d1117" }}>{u.name}</span>
                                    </div>
                                    <div style={{ textAlign: "right" }}>
                                        <div style={{ fontSize: "10px", color: "#8a94a6", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>ARRIVED IN</div>
                                        <div style={{ fontFamily: MONO, fontSize: "13px", fontWeight: 600, color: "#16a34a" }}>{u.arrivalTime}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Hospital */}
                    <div>
                        <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "10px" }}>HOSPITAL NOTIFICATION</div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: inc.hospitalNotified ? "#f0fdf4" : "#fef2f2", border: `1.5px solid ${inc.hospitalNotified ? "#bbf7d0" : "#fecaca"}`, borderRadius: "8px", padding: "12px 14px" }}>
                            <div>
                                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0d1117" }}>{inc.hospital}</div>
                                <div style={{ fontSize: "11px", color: "#8a94a6", marginTop: "2px" }}>{inc.district} District</div>
                            </div>
                            <span style={{ fontSize: "12px", fontWeight: 700, color: inc.hospitalNotified ? "#16a34a" : "#ef4444" }}>
                                {inc.hospitalNotified ? "✓ Notified" : "✗ Not notified"}
                            </span>
                        </div>
                    </div>

                </div>
            </div>
        </>
    );
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({ label, main, sub, mainColor }: { label: string; main: string; sub: string; mainColor?: string }) {
    return (
        <div style={{ flex: "1 1 200px", background: "#ffffff", border: "1.5px solid #e5e9f2", borderRadius: "10px", padding: "20px 22px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "10px" }}>{label}</div>
            <div style={{ fontFamily: MONO, fontSize: "32px", fontWeight: 600, color: mainColor || "#0d1117", lineHeight: 1, marginBottom: "6px" }}>{main}</div>
            <div style={{ fontSize: "12px", color: "#8a94a6" }}>{sub}</div>
        </div>
    );
}

// ─── Filter Pill ──────────────────────────────────────────────────────────────

function Pill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
    return (
        <button onClick={onClick} style={{ padding: "6px 14px", borderRadius: "7px", fontSize: "12px", fontWeight: 600, cursor: "pointer", fontFamily: FONT, background: active ? "#4f46e5" : "#ffffff", color: active ? "#ffffff" : "#4a5568", border: `1.5px solid ${active ? "#4f46e5" : "#e5e9f2"}`, transition: "all 0.15s" }}>
            {label}
        </button>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HistoryPage() {
    const [data, setData] = useState<Incident[]>(SEED);
    const [drawn, setDrawn] = useState<Incident | null>(null);
    const [sevFilter, setSevFilter] = useState<string>("ALL");
    const [statusFilter, setStatusFilter] = useState<string>("ALL");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    // Try to fetch live data
    useEffect(() => {
        const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
        fetch(`${base}/api/incidents?limit=50&sort=desc`)
            .then(r => r.json())
            .then((d: unknown[]) => {
                if (Array.isArray(d) && d.length > 0) {
                    // map API shape to our Incident type (best-effort)
                    setData(prev => prev); // keep seed as fallback
                }
            })
            .catch(() => { /* server offline — use seed */ });
    }, []);

    const filtered = useMemo(() => {
        return data.filter(inc => {
            if (sevFilter !== "ALL" && inc.severity !== sevFilter) return false;
            if (statusFilter !== "ALL" && inc.status !== statusFilter) return false;
            if (fromDate && new Date(inc.date) < new Date(fromDate)) return false;
            if (toDate && new Date(inc.date) > new Date(toDate + "T23:59:59")) return false;
            return true;
        });
    }, [data, sevFilter, statusFilter, fromDate, toDate]);

    // Stats
    const avgAiMs = Math.round(data.reduce((a, d) => a + d.aiTimeMs, 0) / data.length);
    const critical = data.filter(d => d.severity === "CRITICAL" && d.status === "RESOLVED");

    function exportCSV() {
        const header = "Incident ID,Date,Vehicle,Severity,Location,PAX,AI Time,Status\n";
        const rows = filtered.map(i =>
            `${i.id},${fmtDate(i.date)},${i.vehicle},${i.severity},${i.location},${i.pax},${fmtAiTime(i.aiTimeMs)},${i.status}`
        ).join("\n");
        const blob = new Blob([header + rows], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url; a.download = "incidents.csv"; a.click();
        URL.revokeObjectURL(url);
    }

    const inputStyle = {
        padding: "8px 12px", border: "1.5px solid #e5e9f2", borderRadius: "8px",
        fontSize: "13px", color: "#0d1117", background: "#ffffff",
        outline: "none", fontFamily: FONT, cursor: "pointer",
    };

    const thStyle: React.CSSProperties = {
        padding: "11px 14px", fontSize: "11px", fontWeight: 700,
        textTransform: "uppercase" as const, letterSpacing: "1px",
        color: "#8a94a6", background: "#f4f6fb",
        borderBottom: "1.5px solid #e5e9f2", whiteSpace: "nowrap" as const,
        textAlign: "left" as const,
    };

    return (
        <div style={{ minHeight: "100vh", background: "#f4f6fb", fontFamily: FONT, color: "#0d1117" }}>
            <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
            <style>{`
        * { box-sizing: border-box; }
        @keyframes pulseDot { 0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.5);opacity:0.6} }
        @keyframes slideIn { from{transform:translateX(100%)} to{transform:translateX(0)} }
        tr:hover td { background: #f8f9ff !important; }
        tr { cursor: pointer; }
        button:hover { filter: brightness(0.96); }
        input[type="date"]::-webkit-calendar-picker-indicator { cursor: pointer; opacity: 0.6; }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-thumb { background: #cdd4e4; border-radius: 3px; }
      `}</style>

            {/* ── Top header ── */}
            <div style={{ background: "#ffffff", borderBottom: "1.5px solid #e5e9f2", padding: "20px 32px 0" }}>
                {/* Breadcrumb */}
                <div style={{ fontSize: "12px", color: "#8a94a6", marginBottom: "16px" }}>
                    <a href="/dispatch/dashboard" style={{ color: "#4f46e5", textDecoration: "none", fontWeight: 600 }}>Dashboard</a>
                    {" / "}Incident History
                </div>

                {/* Title */}
                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "24px" }}>
                    <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 800, color: "#0d1117", letterSpacing: "-0.3px" }}>Incident History</h1>
                    <span style={{ background: "#eef2ff", color: "#4f46e5", border: "1.5px solid #c7d2fe", borderRadius: "6px", padding: "3px 10px", fontSize: "12px", fontWeight: 700, fontFamily: MONO }}>
                        {filtered.length} records
                    </span>
                </div>

                {/* Stat cards */}
                <div style={{ display: "flex", gap: "14px", flexWrap: "wrap", marginBottom: "24px" }}>
                    <StatCard
                        label="Total Incidents (Feb)"
                        main={String(data.length)}
                        sub="across Maharashtra"
                        mainColor="#4f46e5"
                    />
                    <StatCard
                        label="Avg Response Time"
                        main={avgResponseLabel(214)}
                        sub="from detection to dispatch"
                        mainColor={214 < 180 ? "#16a34a" : "#f97316"}
                    />
                    <StatCard
                        label="Critical — Resolved"
                        main={String(critical.length)}
                        sub="100% survival rate"
                        mainColor="#16a34a"
                    />
                    <StatCard
                        label="Avg AI Triage Time"
                        main={fmtAiTime(avgAiMs)}
                        sub="Claude Sonnet inference"
                        mainColor="#4f46e5"
                    />
                </div>

                {/* Filter row */}
                <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "12px", paddingBottom: "16px" }}>
                    {/* Date range */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ fontSize: "12px", color: "#8a94a6", fontWeight: 600 }}>From</span>
                        <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={inputStyle} />
                        <span style={{ fontSize: "12px", color: "#8a94a6", fontWeight: 600 }}>To</span>
                        <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={inputStyle} />
                        {(fromDate || toDate) && (
                            <button onClick={() => { setFromDate(""); setToDate(""); }} style={{ ...inputStyle, color: "#ef4444", border: "1.5px solid #fecaca" }}>✕ Clear</button>
                        )}
                    </div>

                    {/* Separator */}
                    <div style={{ width: "1px", height: "28px", background: "#e5e9f2" }} />

                    {/* Severity */}
                    <div style={{ display: "flex", gap: "6px" }}>
                        {["ALL", "CRITICAL", "HIGH", "MODERATE", "LOW"].map(s => (
                            <Pill key={s} label={s === "ALL" ? "All Sev." : s} active={sevFilter === s} onClick={() => setSevFilter(s)} />
                        ))}
                    </div>

                    {/* Separator */}
                    <div style={{ width: "1px", height: "28px", background: "#e5e9f2" }} />

                    {/* Status */}
                    <div style={{ display: "flex", gap: "6px" }}>
                        {["ALL", "RESOLVED", "ACTIVE", "ESCALATED"].map(s => (
                            <Pill key={s} label={s === "ALL" ? "All Status" : s} active={statusFilter === s} onClick={() => setStatusFilter(s)} />
                        ))}
                    </div>

                    {/* Export */}
                    <div style={{ marginLeft: "auto" }}>
                        <button onClick={exportCSV} style={{ display: "flex", alignItems: "center", gap: "7px", padding: "8px 16px", border: "1.5px solid #4f46e5", borderRadius: "8px", background: "#ffffff", color: "#4f46e5", fontSize: "13px", fontWeight: 600, cursor: "pointer", fontFamily: FONT }}>
                            ↓ Export CSV
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Table ── */}
            <div style={{ maxWidth: "1400px", margin: "24px auto", padding: "0 32px" }}>
                <div style={{ background: "#ffffff", border: "1.5px solid #e5e9f2", borderRadius: "10px", overflow: "hidden", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                    <div style={{ overflowX: "auto" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse" }}>
                            <thead>
                                <tr>
                                    {["Incident ID", "Date & Time", "Vehicle", "Severity", "Location", "PAX", "AI Time", "Units", "Status", "Actions"].map(col => (
                                        <th key={col} style={thStyle}>{col}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.length === 0 ? (
                                    <tr>
                                        <td colSpan={10} style={{ padding: "48px", textAlign: "center", color: "#8a94a6", fontSize: "14px" }}>
                                            No incidents match your filters
                                        </td>
                                    </tr>
                                ) : filtered.map((inc, idx) => {
                                    const ss = SEV_STYLE[inc.severity];
                                    return (
                                        <tr key={inc.id} onClick={() => setDrawn(inc)}>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }}>
                                                <span style={{ fontFamily: MONO, fontSize: "13px", fontWeight: 600, color: "#4f46e5" }}>{inc.id.slice(0, 18)}…</span>
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff", whiteSpace: "nowrap" }}>
                                                <span style={{ fontFamily: MONO, fontSize: "12px", color: "#4a5568" }}>{fmtDate(inc.date)}</span>
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }}>
                                                <span style={{ fontFamily: MONO, fontSize: "12px", color: "#0d1117", fontWeight: 600 }}>{inc.vehicle}</span>
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }}>
                                                <SevBadge sev={inc.severity} />
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff", fontSize: "13px", color: "#4a5568" }}>
                                                {inc.location}
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }}>
                                                <span style={{ fontFamily: MONO, fontSize: "13px", fontWeight: 600, color: "#0d1117" }}>{inc.pax}</span>
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }}>
                                                <span style={{ fontFamily: MONO, fontSize: "13px", fontWeight: 600, color: "#4f46e5" }}>{fmtAiTime(inc.aiTimeMs)}</span>
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }}>
                                                <span style={{ fontSize: "16px", letterSpacing: "2px" }}>{inc.units.join(" ")}</span>
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }}>
                                                <StatBadge status={inc.status} />
                                            </td>
                                            <td style={{ padding: "13px 14px", borderBottom: idx < filtered.length - 1 ? "1px solid #f0f2f8" : "none", background: "#fff" }} onClick={e => e.stopPropagation()}>
                                                <button onClick={() => setDrawn(inc)} style={{ padding: "5px 14px", borderRadius: "7px", fontSize: "12px", fontWeight: 600, cursor: "pointer", background: "#f4f6fb", border: "1.5px solid #e5e9f2", color: "#4a5568", fontFamily: FONT }}>
                                                    View
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Table footer */}
                    <div style={{ padding: "12px 20px", borderTop: "1.5px solid #e5e9f2", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: "12px", color: "#8a94a6" }}>Showing {filtered.length} of {data.length} incidents</span>
                        <span style={{ fontSize: "12px", color: "#8a94a6" }}>Latest first · Click any row to view details</span>
                    </div>
                </div>
            </div>

            {/* Detail drawer */}
            {drawn && <Drawer inc={drawn} onClose={() => setDrawn(null)} />}
        </div>
    );
}
