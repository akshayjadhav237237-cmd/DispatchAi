"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import Link from "next/link";

// ─── Types ────────────────────────────────────────────────────────────────────

type UnitStatus = "AVAILABLE" | "EN_ROUTE" | "OFF_DUTY" | "MAINTENANCE";
type UnitType = "AMBULANCE" | "AIR_AMBULANCE" | "FIRE" | "POLICE";
type FilterType = "ALL" | UnitType;

interface Unit {
    id: string;
    type: UnitType;
    station: string;
    status: UnitStatus;
    incidentId?: string;
    etaSeconds?: number;
    avgResponseTime: string;
    incidentsToday: number;
    distanceKm: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const API_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

const INITIAL_UNITS: Unit[] = [
    { id: "AMB-014", type: "AMBULANCE", station: "Mumbai Central", status: "EN_ROUTE", incidentId: "INC-1772213823402", etaSeconds: 252, avgResponseTime: "3m 45s", incidentsToday: 4, distanceKm: 3.2 },
    { id: "AMB-007", type: "AMBULANCE", station: "Nashik Station", status: "AVAILABLE", avgResponseTime: "4m 10s", incidentsToday: 2, distanceKm: 0 },
    { id: "AMB-021", type: "AMBULANCE", station: "Pune Central", status: "AVAILABLE", avgResponseTime: "3m 58s", incidentsToday: 3, distanceKm: 0 },
    { id: "AIR-02", type: "AIR_AMBULANCE", station: "Nashik Air Base", status: "AVAILABLE", avgResponseTime: "8m 22s", incidentsToday: 1, distanceKm: 0 },
    { id: "AIR-05", type: "AIR_AMBULANCE", station: "Mumbai Helipad", status: "OFF_DUTY", avgResponseTime: "7m 55s", incidentsToday: 0, distanceKm: 0 },
    { id: "FIRE-07", type: "FIRE", station: "Panvel Depot", status: "AVAILABLE", avgResponseTime: "5m 30s", incidentsToday: 2, distanceKm: 0 },
    { id: "FIRE-03", type: "FIRE", station: "Thane Station", status: "EN_ROUTE", incidentId: "INC-1772213801234", etaSeconds: 480, avgResponseTime: "5m 10s", incidentsToday: 3, distanceKm: 6.1 },
    { id: "FIRE-11", type: "FIRE", station: "Thane Station", status: "MAINTENANCE", avgResponseTime: "5m 50s", incidentsToday: 0, distanceKm: 0 },
];

const TYPE_META: Record<UnitType, { icon: string; label: string; bg: string; color: string }> = {
    AMBULANCE: { icon: "🚑", label: "Ambulance", bg: "#eff6ff", color: "#2563eb" },
    AIR_AMBULANCE: { icon: "🚁", label: "Air Ambulance", bg: "#faf5ff", color: "#7c3aed" },
    FIRE: { icon: "🚒", label: "Fire Engine", bg: "#fff7ed", color: "#ea580c" },
    POLICE: { icon: "🚓", label: "Police", bg: "#f0fdf4", color: "#16a34a" },
};

const STATUS_META: Record<UnitStatus, { label: string; bg: string; color: string; border: string }> = {
    AVAILABLE: { label: "Available", bg: "#f0fdf4", color: "#16a34a", border: "#bbf7d0" },
    EN_ROUTE: { label: "En Route", bg: "#eef2ff", color: "#4f46e5", border: "#c7d2fe" },
    OFF_DUTY: { label: "Off Duty", bg: "#f8f9fa", color: "#8a94a6", border: "#e5e9f2" },
    MAINTENANCE: { label: "Maintenance", bg: "#fff7ed", color: "#f97316", border: "#fed7aa" },
};

function fmtEta(s: number): string {
    if (s <= 0) return "00:00";
    const m = Math.floor(s / 60);
    return `${m}m ${s % 60}s`;
}

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: UnitStatus }) {
    const m = STATUS_META[status];
    return (
        <span style={{
            display: "inline-flex", alignItems: "center", gap: "5px",
            fontSize: "11px", fontWeight: 600,
            background: m.bg, color: m.color,
            border: `1px solid ${m.border}`,
            borderRadius: "5px", padding: "3px 9px",
            lineHeight: 1,
        }}>
            {status === "EN_ROUTE" && (
                <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: m.color, display: "inline-block", animation: "pulseDot 1.2s ease-in-out infinite" }} />
            )}
            {m.label}
        </span>
    );
}

// ─── Stat Cell ────────────────────────────────────────────────────────────────

function StatCell({ label, value }: { label: string; value: string }) {
    return (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "2px" }}>
            <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6" }}>{label}</div>
            <div style={{ fontSize: "12px", fontWeight: 600, color: "#0d1117", fontFamily: "'JetBrains Mono', monospace" }}>{value}</div>
        </div>
    );
}

// ─── Unit Card ────────────────────────────────────────────────────────────────

function UnitCard({ unit }: { unit: Unit }) {
    const tm = TYPE_META[unit.type];
    const isEnRoute = unit.status === "EN_ROUTE";
    const isOff = unit.status === "OFF_DUTY" || unit.status === "MAINTENANCE";

    const [etaSecs, setEtaSecs] = useState(unit.etaSeconds ?? 0);
    useEffect(() => {
        if (!isEnRoute) return;
        const t = setInterval(() => setEtaSecs(p => Math.max(0, p - 1)), 1000);
        return () => clearInterval(t);
    }, [isEnRoute]);

    // Reset ETA when unit prop changes
    useEffect(() => { setEtaSecs(unit.etaSeconds ?? 0); }, [unit.etaSeconds]);

    return (
        <div style={{
            background: "#ffffff",
            border: "1.5px solid #e5e9f2",
            borderRadius: "10px",
            padding: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            boxShadow: "0 1px 3px rgba(13,17,27,.06)",
            transition: "box-shadow 0.2s, border-color 0.2s",
            opacity: isOff ? 0.72 : 1,
        }}
            onMouseEnter={e => {
                if (!isOff) {
                    (e.currentTarget as HTMLDivElement).style.boxShadow = "0 4px 16px rgba(13,17,27,.10)";
                    (e.currentTarget as HTMLDivElement).style.borderColor = "#cdd4e4";
                }
            }}
            onMouseLeave={e => {
                (e.currentTarget as HTMLDivElement).style.boxShadow = "0 1px 3px rgba(13,17,27,.06)";
                (e.currentTarget as HTMLDivElement).style.borderColor = "#e5e9f2";
            }}
        >
            {/* Header row */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ width: "48px", height: "48px", borderRadius: "10px", background: tm.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "24px", flexShrink: 0 }}>
                    {tm.icon}
                </div>
                <StatusBadge status={unit.status} />
            </div>

            {/* Identity */}
            <div>
                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "16px", fontWeight: 600, color: "#0d1117", marginBottom: "3px" }}>
                    {unit.id}
                </div>
                <div style={{ fontSize: "12px", color: "#4a5568" }}>
                    <span style={{ fontWeight: 600, color: tm.color }}>{tm.label}</span>
                    <span style={{ color: "#8a94a6" }}> · {unit.station}</span>
                </div>
            </div>

            {/* En Route info */}
            {isEnRoute && unit.incidentId && (
                <div style={{ display: "flex", alignItems: "center", gap: "7px", padding: "8px 10px", background: "#f8faff", border: "1.5px solid #c7d2fe", borderRadius: "8px" }}>
                    <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#16a34a", flexShrink: 0, animation: "pulseDot 1.2s ease-in-out infinite" }} />
                    <span style={{ fontSize: "11px", color: "#4a5568" }}>En route to</span>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "11px", fontWeight: 600, color: "#4f46e5" }}>
                        {unit.incidentId.length > 14 ? unit.incidentId.slice(0, 14) + "…" : unit.incidentId}
                    </span>
                </div>
            )}

            {/* ETA for en-route units */}
            {isEnRoute && (
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div>
                        <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "2px" }}>ETA</div>
                        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "26px", fontWeight: 600, color: etaSecs < 120 ? "#ef4444" : "#4f46e5", lineHeight: 1 }}>
                            {fmtEta(etaSecs)}
                        </div>
                    </div>
                </div>
            )}

            {/* Stats row */}
            <div style={{ display: "flex", gap: "4px", paddingTop: "4px", borderTop: "1px solid #e5e9f2" }}>
                <StatCell label="Avg Time" value={unit.avgResponseTime} />
                <div style={{ width: "1px", background: "#e5e9f2" }} />
                <StatCell label="Today" value={`${unit.incidentsToday} inc`} />
                {isEnRoute && unit.distanceKm > 0 && (
                    <>
                        <div style={{ width: "1px", background: "#e5e9f2" }} />
                        <StatCell label="Distance" value={`${unit.distanceKm} km`} />
                    </>
                )}
            </div>

            {/* Action buttons */}
            <div style={{ display: "flex", gap: "8px" }}>
                <button style={{
                    flex: 1, padding: "8px 0", borderRadius: "8px",
                    fontSize: "12px", fontWeight: 600, cursor: isOff ? "not-allowed" : "pointer",
                    background: "transparent", border: "1.5px solid #e5e9f2", color: "#4a5568",
                    transition: "border-color 0.15s, color 0.15s",
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                }}>View Details</button>

                {isEnRoute ? (
                    <button style={{
                        flex: 1, padding: "8px 0", borderRadius: "8px",
                        fontSize: "12px", fontWeight: 600, cursor: "pointer",
                        background: "#f0fdf4", border: "1.5px solid #bbf7d0", color: "#16a34a",
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                    }}>Track →</button>
                ) : (
                    <button style={{
                        flex: 1, padding: "8px 0", borderRadius: "8px",
                        fontSize: "12px", fontWeight: 600,
                        cursor: isOff ? "not-allowed" : "pointer",
                        background: isOff ? "#f8f9fa" : "#4f46e5",
                        border: `1.5px solid ${isOff ? "#e5e9f2" : "#4f46e5"}`,
                        color: isOff ? "#8a94a6" : "#ffffff",
                        fontFamily: "'Plus Jakarta Sans', sans-serif",
                    }}>Dispatch</button>
                )}
            </div>
        </div>
    );
}

// ─── Filter Pill ──────────────────────────────────────────────────────────────

function Pill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
    return (
        <button onClick={onClick} style={{
            padding: "7px 16px", borderRadius: "8px", fontSize: "13px", fontWeight: 600,
            cursor: "pointer", transition: "all 0.15s",
            background: active ? "#4f46e5" : "#ffffff",
            color: active ? "#ffffff" : "#4a5568",
            border: `1.5px solid ${active ? "#4f46e5" : "#e5e9f2"}`,
            fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}>
            {label}
        </button>
    );
}

// ─── Status Toggle ────────────────────────────────────────────────────────────

function StatusToggle({ label, active, color, border, bg, onClick }: { label: string; active: boolean; color: string; border: string; bg: string; onClick: () => void }) {
    return (
        <button onClick={onClick} style={{
            display: "flex", alignItems: "center", gap: "6px",
            padding: "7px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: 600,
            cursor: "pointer", transition: "all 0.15s",
            background: active ? bg : "#ffffff",
            color: active ? color : "#8a94a6",
            border: `1.5px solid ${active ? border : "#e5e9f2"}`,
            fontFamily: "'Plus Jakarta Sans', sans-serif",
        }}>
            <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: active ? color : "#d1d5db", display: "inline-block" }} />
            {label}
        </button>
    );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function UnitsPage() {
    const [units, setUnits] = useState<Unit[]>(INITIAL_UNITS);
    const [typeFilter, setTypeFilter] = useState<FilterType>("ALL");
    const [search, setSearch] = useState("");
    const [statusFilters, setStatusFilters] = useState<Set<UnitStatus>>(new Set<UnitStatus>(["AVAILABLE", "EN_ROUTE", "OFF_DUTY", "MAINTENANCE"]));
    const socketRef = useRef<Socket | null>(null);

    // Socket.IO real-time updates
    useEffect(() => {
        const s = io(API_URL, { transports: ["websocket", "polling"] });
        socketRef.current = s;
        s.on("unit_status_update", (update: { unitId: string; status: UnitStatus; incidentId?: string; etaSeconds?: number }) => {
            setUnits(prev => prev.map(u =>
                u.id === update.unitId
                    ? { ...u, status: update.status, incidentId: update.incidentId, etaSeconds: update.etaSeconds }
                    : u
            ));
        });
        return () => { s.disconnect(); };
    }, []);

    const toggleStatus = (s: UnitStatus) => {
        setStatusFilters(prev => {
            const next = new Set(prev);
            next.has(s) ? next.delete(s) : next.add(s);
            return next;
        });
    };

    const filtered = units.filter(u => {
        if (typeFilter !== "ALL" && u.type !== typeFilter) return false;
        if (!statusFilters.has(u.status)) return false;
        if (search && !u.id.toLowerCase().includes(search.toLowerCase()) && !u.station.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
    });

    const counts: Record<FilterType, number> = {
        ALL: units.length,
        AMBULANCE: units.filter(u => u.type === "AMBULANCE").length,
        AIR_AMBULANCE: units.filter(u => u.type === "AIR_AMBULANCE").length,
        FIRE: units.filter(u => u.type === "FIRE").length,
        POLICE: units.filter(u => u.type === "POLICE").length,
    };

    const TYPE_LABELS: Record<FilterType, string> = {
        ALL: "All",
        AMBULANCE: "Ambulance",
        AIR_AMBULANCE: "Air",
        FIRE: "Fire",
        POLICE: "Police",
    };

    return (
        <div style={{ minHeight: "100vh", background: "#f4f6fb", fontFamily: "'Plus Jakarta Sans', sans-serif", color: "#0d1117" }}>
            <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
            <style>{`
        * { box-sizing: border-box; }
        @keyframes pulseDot {
          0%, 100% { transform: scale(1); opacity: 1; }
          50%       { transform: scale(1.4); opacity: 0.6; }
        }
        button:hover { filter: brightness(0.97); }
        input::placeholder { color: #8a94a6; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-thumb { background: #cdd4e4; border-radius: 3px; }
        @media (max-width: 1100px) { .units-grid { grid-template-columns: repeat(2, 1fr) !important; } }
        @media (max-width: 680px)  { .units-grid { grid-template-columns: 1fr !important; } }
      `}</style>

            {/* ── Page header ── */}
            <div style={{ background: "#ffffff", borderBottom: "1.5px solid #e5e9f2", padding: "20px 32px" }}>

                {/* Breadcrumb */}
                <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12px", color: "#8a94a6", marginBottom: "16px" }}>
                    <Link href="/dispatch/dashboard" style={{ color: "#4f46e5", textDecoration: "none", fontWeight: 600 }}>Dashboard</Link>
                    <span>/</span>
                    <span>All Units</span>
                </div>

                {/* Title row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px", marginBottom: "20px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 800, color: "#0d1117", letterSpacing: "-0.3px" }}>All Units</h1>
                        <span style={{ background: "#eef2ff", color: "#4f46e5", border: "1.5px solid #c7d2fe", borderRadius: "6px", padding: "3px 10px", fontSize: "12px", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" }}>
                            {filtered.length} / {units.length}
                        </span>
                    </div>

                    {/* Search */}
                    <div style={{ position: "relative", minWidth: "260px" }}>
                        <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", fontSize: "14px", color: "#8a94a6", pointerEvents: "none" }}>🔍</span>
                        <input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search unit ID or station..."
                            style={{
                                width: "100%", padding: "9px 12px 9px 36px",
                                border: "1.5px solid #e5e9f2", borderRadius: "8px",
                                fontSize: "13px", color: "#0d1117", background: "#f4f6fb",
                                outline: "none", fontFamily: "'Plus Jakarta Sans', sans-serif",
                            }}
                        />
                    </div>
                </div>

                {/* Filter row */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                    {/* Type pills */}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        {(["ALL", "AMBULANCE", "AIR_AMBULANCE", "FIRE", "POLICE"] as FilterType[]).map(t => (
                            <Pill
                                key={t}
                                label={`${TYPE_LABELS[t]} ${t !== "ALL" ? `(${counts[t]})` : ""}`}
                                active={typeFilter === t}
                                onClick={() => setTypeFilter(t)}
                            />
                        ))}
                    </div>

                    {/* Status toggles */}
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        <StatusToggle label="Available" active={statusFilters.has("AVAILABLE")} color="#16a34a" border="#bbf7d0" bg="#f0fdf4" onClick={() => toggleStatus("AVAILABLE")} />
                        <StatusToggle label="En Route" active={statusFilters.has("EN_ROUTE")} color="#4f46e5" border="#c7d2fe" bg="#eef2ff" onClick={() => toggleStatus("EN_ROUTE")} />
                        <StatusToggle label="Off Duty" active={statusFilters.has("OFF_DUTY")} color="#8a94a6" border="#e5e9f2" bg="#f8f9fa" onClick={() => toggleStatus("OFF_DUTY")} />
                        <StatusToggle label="Maintenance" active={statusFilters.has("MAINTENANCE")} color="#f97316" border="#fed7aa" bg="#fff7ed" onClick={() => toggleStatus("MAINTENANCE")} />
                    </div>
                </div>
            </div>

            {/* ── Main grid ── */}
            <div style={{ maxWidth: "1400px", margin: "0 auto", padding: "28px 32px" }}>
                {filtered.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "80px 0", color: "#8a94a6" }}>
                        <div style={{ fontSize: "40px", marginBottom: "12px" }}>🔍</div>
                        <div style={{ fontSize: "16px", fontWeight: 600, color: "#4a5568", marginBottom: "4px" }}>No units match your filters</div>
                        <div style={{ fontSize: "13px" }}>Try adjusting the search or filter options</div>
                    </div>
                ) : (
                    <div className="units-grid" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
                        {filtered.map(unit => (
                            <UnitCard key={unit.id} unit={unit} />
                        ))}
                    </div>
                )}

                {/* Live indicator */}
                <div style={{ marginTop: "32px", display: "flex", alignItems: "center", gap: "8px", color: "#8a94a6", fontSize: "12px" }}>
                    <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#16a34a", display: "inline-block", animation: "pulseDot 2s ease-in-out infinite" }} />
                    Live — synced via Socket.IO
                </div>
            </div>
        </div>
    );
}
