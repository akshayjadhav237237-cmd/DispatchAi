"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { io, type Socket } from "socket.io-client";
import { CheckCircle2, UserCircle, Car, AlertTriangle, ShieldAlert, Activity, Users, Wind, Flame, Bot, HelpCircle } from "lucide-react";

const MainMap = dynamic(() => import("./components/MapComponents").then(mod => mod.MainMap), { ssr: false });
const MiniMap = dynamic(() => import("./components/MapComponents").then(mod => mod.MiniMap), { ssr: false });

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

const FONT = "'Plus Jakarta Sans', sans-serif";
const MONO = "'JetBrains Mono', monospace";
const BORDER = "1.5px solid #e5e9f2";

function DesktopStatusContent() {
    const searchParams = useSearchParams();
    const id = searchParams.get("id");
    const socketRef = useRef<Socket | null>(null);

    const [incident, setIncident] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [etaSecs, setEtaSecs] = useState<number>(252); // Default to 4m 12s
    const [hospitalChecklist, setHospitalChecklist] = useState<any[]>([
        { text: "Trauma bay activated", done: true },
        { text: "O− blood crossmatched (4 units)", done: true },
        { text: "Neurosurgery alerted", done: false },
        { text: "Resuscitation bay ready", done: false }
    ]);

    // Fetch Incident Data
    useEffect(() => {
        if (!id) {
            try {
                const stored = sessionStorage.getItem("dispatchai_active_incident");
                if (stored) {
                    const parsed = JSON.parse(stored);
                    const incId = parsed.incidentId || parsed._id;
                    if (incId) {
                        window.location.href = `/status?id=${incId}`;
                        return;
                    }
                }
                const localId = localStorage.getItem("dispatchai_active_incident_id");
                if (localId) {
                    window.location.href = `/status?id=${localId}`;
                    return;
                }
            } catch { /* ignore */ }

            setError("No incident ID provided.");
            setLoading(false);
            return;
        }

        fetch(`${API_URL}/api/incidents/active`)
            .then(r => r.json())
            .then(d => {
                if (d.ok && Array.isArray(d.incidents)) {
                    const found = d.incidents.find((i: any) => i.incidentId === id);
                    if (found) {
                        setIncident(found);
                        // Setup ETA
                        const amb = found.dispatchedUnits?.find((u: any) => u.type === 'AMBULANCE');
                        if (amb?.eta) {
                            const tm = amb.eta.match(/(\d+)m/);
                            const ts = amb.eta.match(/(\d+)s/);
                            const total = (tm ? +tm[1] * 60 : 0) + (ts ? +ts[1] : 0);
                            if (total > 0) setEtaSecs(total);
                        }
                    } else {
                        setError(`Incident ${id} not found.`);
                    }
                }
            })
            .catch(() => setError("Error loading incident."))
            .finally(() => setLoading(false));
    }, [id]);

    // Socket
    useEffect(() => {
        if (!id) return;
        const s = io(SOCKET_URL, { transports: ["websocket", "polling"] });
        socketRef.current = s;

        s.emit("join_room", "public_status"); // Listen system-wide

        const handleUpdate = (updatedIncs: any) => {
            // In this setup, some events send a single object, some send arrays, adjusting logic
            const update = Array.isArray(updatedIncs) ? updatedIncs.find(i => i.incidentId === id) : updatedIncs;
            if (update && update.incidentId === id) {
                setIncident((prev: any) => ({ ...prev, ...update }));
            }
        };

        s.on("status_update", handleUpdate);
        s.on("unit_dispatched", handleUpdate);
        s.on("eta_update", (data: any) => { if (data.incidentId === id) setEtaSecs(data.etaSecs); });
        s.on("hospital_checklist_update", (data: any) => { if (data.incidentId === id) setHospitalChecklist(data.checklist); });

        return () => { s.disconnect(); };
    }, [id]);

    // ETA Ticker
    useEffect(() => {
        const t = setInterval(() => setEtaSecs(s => Math.max(0, s - 1)), 1000);
        return () => clearInterval(t);
    }, []);

    const [timeStr, setTimeStr] = useState("00:00:00");
    useEffect(() => {
        const t = setInterval(() => setTimeStr(new Date().toLocaleTimeString("en-US", { hour12: false })), 1000);
        return () => clearInterval(t);
    }, []);

    if (!id) {
        return (
            <div style={{ minHeight: "100vh", background: "#f4f6fb", fontFamily: FONT, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", padding: "24px" }}>
                <div style={{ background: "#ffffff", border: BORDER, borderRadius: "12px", padding: "32px", width: "100%", maxWidth: "420px", boxShadow: "0 4px 16px rgba(13,17,27,.08)", textAlign: "center" }}>
                    <div style={{ fontSize: "22px", fontWeight: 800, color: "#0d1117", letterSpacing: "-0.5px", marginBottom: "24px" }}>DISPATCH<span style={{ color: "#ef4444" }}>•</span>AI</div>
                    <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#0d1117", marginBottom: "8px" }}>Track Emergency Response</h2>
                    <p style={{ fontSize: "13px", color: "#4a5568", marginBottom: "24px", lineHeight: 1.5 }}>Enter your Incident ID to track live ambulance ETA and hospital preparations.</p>
                    <form onSubmit={(e) => {
                        e.preventDefault();
                        const val = (e.currentTarget.elements.namedItem('search') as HTMLInputElement).value;
                        if (val) window.location.href = `/status?id=${val}`;
                    }}>
                        <input required name="search" type="text" placeholder="INC-XXXXXXXXXXXXX" style={{ width: "100%", padding: "14px 16px", border: BORDER, borderRadius: "8px", fontSize: "14px", fontFamily: MONO, textAlign: "center", marginBottom: "16px", outline: "none", color: "#0d1117", fontWeight: 600 }} />
                        <button type="submit" style={{ width: "100%", padding: "14px", background: "#4f46e5", color: "#ffffff", border: "none", borderRadius: "8px", fontSize: "15px", fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 12px rgba(79,70,229,.3)", transition: "transform 0.2s" }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-1px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                            Track Target Incident
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    if (loading) return <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", fontFamily: FONT, background: "#f4f6fb", color: "#4a5568", fontWeight: 600 }}>Loading live tracking...</div>;
    if (error || !incident) return <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", fontFamily: FONT, background: "#fef2f2", color: "#ef4444", fontWeight: 600 }}>{error}</div>;

    const lat = incident.gps?.lat || 19.0048;
    const lng = incident.gps?.lng || 73.7793;
    const gforce = incident.gforce || 14.7;
    const speed = incident.speedAtImpact || 72;
    const pax = incident.passengers || 2;
    const ambIsEnRoute = incident.status !== 'ON_SCENE' && incident.status !== 'RESOLVED' && incident.status !== 'ARRIVED';

    const step4Done = incident.status === 'ON_SCENE' || incident.status === 'ARRIVED' || incident.status === 'RESOLVED';
    const step5Done = incident.status === 'RESOLVED';

    const formatEta = (s: number) => {
        if (s <= 0) return "ARRIVED";
        const m = Math.floor(s / 60);
        const sc = s % 60;
        return `${m}:${sc.toString().padStart(2, '0')}`;
    };

    const getFormatTime = (dateStr?: string) => {
        if (!dateStr) return "";
        const dt = new Date(dateStr);
        if (isNaN(dt.getTime())) return "";
        return dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
    }

    const creationTime = getFormatTime(incident.createdAt);

    return (
        <div style={{ minHeight: "100vh", background: "#f4f6fb", fontFamily: FONT, color: "#0d1117" }}>
            <style>{`
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-thumb { background: #cdd4e4; border-radius: 3px; }
        @keyframes pulseDot { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.2);opacity:0.8} }
      `}</style>

            {/* ── TOPBAR ── */}
            <header style={{ background: "#ffffff", borderBottom: BORDER, height: "64px", padding: "0 32px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "20px", fontWeight: 800, color: "#0d1117", letterSpacing: "-0.5px" }}>DISPATCH<span style={{ color: "#ef4444" }}>•</span>AI</span>
                        <span style={{ color: "#e5e9f2" }}>|</span>
                    </div>
                    <div style={{ display: "flex", gap: "24px", fontSize: "14px", fontWeight: 600, color: "#4a5568" }}>
                        <span style={{ color: "#4f46e5", borderBottom: "2px solid #4f46e5", paddingBottom: "20px", marginBottom: "-22px" }}>Status</span>
                    </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <span style={{ background: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca", padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#ef4444", animation: "pulseDot 1.2s infinite" }} /> INCIDENT ACTIVE
                    </span>
                    <span style={{ background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0", padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#16a34a" }} /> Help Dispatched
                    </span>
                    <span style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 600, color: "#4a5568", marginLeft: "12px" }}>{timeStr}</span>
                </div>
            </header>

            {/* ── 3-COLUMN LAYOUT ── */}
            <div style={{ display: "grid", gridTemplateColumns: "300px 1fr 340px", height: "calc(100vh - 64px)" }}>

                {/* LEFT COLUMN */}
                <div style={{ borderRight: BORDER, background: "#f8f9ff", padding: "24px", overflowY: "auto" }}>
                    <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Incident Overview</div>

                    <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "8px", padding: "12px", marginBottom: "16px" }}>
                        <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "4px" }}>Your Incident</div>
                        <div style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 600, color: "#0d1117" }}>{incident.incidentId}</div>
                    </div>

                    <div style={{ background: "#fef2f2", border: "1.5px solid #fecaca", borderRadius: "8px", padding: "16px", marginBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                            <div style={{ fontSize: "17px", fontWeight: 800, color: "#ef4444", marginBottom: "2px" }}>🔴 CRITICAL</div>
                            <div style={{ fontSize: "12px", color: "#b91c1c", fontWeight: 600 }}>All units dispatched</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                            <div style={{ fontFamily: MONO, fontSize: "26px", fontWeight: 700, color: "#4f46e5", lineHeight: 1 }}>1.8s</div>
                            <div style={{ fontSize: "10px", color: "#4a5568", fontWeight: 600, marginTop: "2px" }}>AI response</div>
                        </div>
                    </div>

                    {/* Stats grid */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "24px" }}>
                        <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "6px", padding: "12px" }}>
                            <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase" }}>G-Force</div>
                            <div style={{ fontFamily: MONO, fontSize: "16px", fontWeight: 700, color: "#ef4444", marginTop: "4px" }}>{gforce}g</div>
                        </div>
                        <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "6px", padding: "12px" }}>
                            <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase" }}>PAX Detected</div>
                            <div style={{ fontFamily: MONO, fontSize: "16px", fontWeight: 700, color: "#16a34a", marginTop: "4px" }}>{pax}</div>
                        </div>
                        <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "6px", padding: "12px" }}>
                            <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase" }}>Speed</div>
                            <div style={{ fontFamily: MONO, fontSize: "16px", fontWeight: 700, color: "#f97316", marginTop: "4px" }}>{speed} km/h</div>
                        </div>
                        <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "6px", padding: "12px" }}>
                            <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase" }}>Smoke PPM</div>
                            <div style={{ fontFamily: MONO, fontSize: "16px", fontWeight: 700, color: "#ef4444", marginTop: "4px" }}>380</div>
                        </div>
                    </div>

                    {/* Who Is Coming */}
                    <div style={{ background: "#ffffff", border: BORDER, borderRadius: "8px", padding: "16px", marginBottom: "16px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                        <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "12px" }}>Who Is Coming</div>

                        {(incident.dispatchedUnits || []).map((unit: any, idx: number) => {
                            let emoji = "🚑";
                            let name = "Ambulance AMB-014";
                            let desc = "Kasara Station · En Route";
                            let color = "#16a34a";
                            if (unit.type === 'FIRE') { emoji = "🚒"; name = "Fire Rescue Engine 9"; desc = "En Route"; color = "#ef4444"; }
                            if (unit.type === 'POLICE') { emoji = "🚓"; name = "Highway Patrol"; desc = "En Route"; color = "#2563eb"; }

                            return (
                                <div key={idx} style={{ display: "flex", gap: "10px", alignItems: "flex-start", marginBottom: "12px" }}>
                                    <span style={{ fontSize: "18px" }}>{emoji}</span>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#0d1117" }}>{name}</div>
                                        <div style={{ fontSize: "11px", color: "#4a5568", fontWeight: 500, marginTop: "2px" }}>{desc}</div>
                                    </div>
                                    {!step4Done && <div style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 700, color }}>{unit.eta || formatEta(etaSecs)}</div>}
                                </div>
                            )
                        })}

                        <div style={{ borderTop: BORDER, marginBottom: "12px" }} />

                        <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
                            <span style={{ fontSize: "18px" }}>🏥</span>
                            <div style={{ flex: 1 }}>
                                <div style={{ fontSize: "13px", fontWeight: 700, color: "#0d1117" }}>Kasara District Hospital</div>
                                <div style={{ fontSize: "11px", color: "#4a5568", fontWeight: 500, marginTop: "2px" }}>Trauma bay activated</div>
                            </div>
                            <div style={{ fontSize: "10px", fontWeight: 700, color: "#16a34a", background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "2px 6px", borderRadius: "4px" }}>✓ READY</div>
                        </div>
                    </div>

                    <div style={{ background: "#eef2ff", border: "1.5px solid #c7d2fe", borderRadius: "8px", padding: "16px", display: "flex", gap: "12px" }}>
                        <span style={{ fontSize: "18px" }}>👨‍👩‍👧</span>
                        <div style={{ fontSize: "12.5px", color: "#4338ca", fontWeight: 500, lineHeight: 1.4 }}>
                            Emergency contact notified automatically. Your family has been alerted with your location and incident details.
                        </div>
                    </div>
                </div>

                {/* CENTER COLUMN */}
                <div style={{ padding: "12px", background: "#f4f6fb", display: "flex", flexDirection: "column", gap: "10px", overflowY: "auto" }}>

                    {/* Map Card */}
                    <div style={{ height: "260px", background: "#ffffff", border: BORDER, borderRadius: "12px", overflow: "hidden", position: "relative", flexShrink: 0, boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                        <MainMap center={[lat, lng]} zoom={14} vehicleNumber={incident.vehicleNumber} ambEtaText={formatEta(etaSecs)} ambIsEnRoute={ambIsEnRoute} etaSecs={etaSecs} dispatchedUnits={incident.dispatchedUnits || []} />
                    </div>

                    {/* Timeline Card */}
                    <div style={{ flex: 1, background: "#ffffff", border: BORDER, borderRadius: "12px", padding: "16px 20px", display: "flex", flexDirection: "column", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
                            <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px" }}>Response Timeline</div>
                            <div style={{ fontSize: "11px", fontWeight: 700, color: "#16a34a", display: "flex", alignItems: "center", gap: "4px" }}>
                                <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#16a34a" }} /> Live Updates
                            </div>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                            {/* Step 1 */}
                            <div style={{ display: "flex", gap: "16px", position: "relative", marginBottom: "20px" }}>
                                <div style={{ position: "absolute", left: "18px", top: "38px", bottom: "-20px", width: "2px", background: "#16a34a" }} />
                                <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "#f0fdf4", border: "2px solid #bbf7d0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", zIndex: 1, flexShrink: 0 }}>✅</div>
                                <div style={{ paddingTop: "2px" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                                        <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#0d1117" }}>Crash Detected</div>
                                        <div style={{ fontFamily: MONO, fontSize: "10.5px", color: "#8a94a6" }}>{creationTime}</div>
                                    </div>
                                    <div style={{ fontSize: "13px", color: "#4a5568", marginTop: "4px", lineHeight: 1.4 }}>Your vehicle sensors detected a severe impact automatically — no call needed.</div>
                                </div>
                            </div>

                            {/* Step 2 */}
                            <div style={{ display: "flex", gap: "16px", position: "relative", marginBottom: "20px" }}>
                                <div style={{ position: "absolute", left: "18px", top: "38px", bottom: "-20px", width: "2px", background: step4Done ? "#16a34a" : "linear-gradient(to bottom, #16a34a, #e5e9f2)" }} />
                                <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: "#f0fdf4", border: "2px solid #bbf7d0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", zIndex: 1, flexShrink: 0 }}>🤖</div>
                                <div style={{ paddingTop: "2px" }}>
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                                        <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#0d1117" }}>AI Triage Complete</div>
                                        <div style={{ fontFamily: MONO, fontSize: "10.5px", color: "#8a94a6" }}>{creationTime} • AI conf: 94%</div>
                                    </div>
                                    <div style={{ fontSize: "13px", color: "#4a5568", marginTop: "4px", lineHeight: 1.4 }}>Severity assessed as CRITICAL. Units recommended and dispatched in 1.8 seconds.</div>
                                </div>
                            </div>

                            {/* Step 3 */}
                            <div style={{ display: "flex", gap: "16px", position: "relative", marginBottom: "20px" }}>
                                <div style={{ position: "absolute", left: "18px", top: "38px", bottom: "-20px", width: "2px", background: step4Done ? "#16a34a" : "#e5e9f2" }} />
                                <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: step4Done ? "#f0fdf4" : "#eef2ff", border: `2px solid ${step4Done ? "#bbf7d0" : "#c7d2fe"}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", zIndex: 1, flexShrink: 0, boxShadow: step4Done ? "none" : "0 0 12px rgba(79,70,229,.3)", animation: step4Done ? "none" : "pulseDot 1.5s infinite" }}>🚑</div>
                                <div style={{ paddingTop: "2px", width: "100%" }}>
                                    <div style={{ fontSize: "14.5px", fontWeight: 700, color: step4Done ? "#0d1117" : "#0d1117" }}>{step4Done ? "Ambulance Arrived" : "Ambulance En Route"}</div>
                                    <div style={{ fontSize: "13px", color: "#4a5568", marginTop: "4px", lineHeight: 1.4 }}>AMB-014 from Kasara Station is on the way to your location.</div>
                                    {!step4Done && (
                                        <div style={{ background: "#fef2f2", border: "1.5px solid #fecaca", borderRadius: "6px", padding: "4px 12px", display: "inline-block", marginTop: "8px", fontFamily: MONO, fontSize: "22px", fontWeight: 700, color: etaSecs === 0 ? "#16a34a" : "#ef4444" }}>
                                            {etaSecs === 0 ? "ARRIVED" : formatEta(etaSecs)}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Step 4 */}
                            <div style={{ display: "flex", gap: "16px", position: "relative", marginBottom: "20px" }}>
                                <div style={{ position: "absolute", left: "18px", top: "38px", bottom: "-20px", width: "2px", background: step5Done ? "#16a34a" : "#e5e9f2" }} />
                                <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: step4Done ? "#f0fdf4" : "#f4f6fb", border: `2px solid ${step4Done ? "#bbf7d0" : "#e5e9f2"}`, opacity: step4Done ? 1 : 0.45, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", zIndex: 1, flexShrink: 0 }}>🏁</div>
                                <div style={{ paddingTop: "2px" }}>
                                    <div style={{ fontSize: "14.5px", fontWeight: 700, color: step4Done ? "#0d1117" : "#8a94a6" }}>Ambulance Arrived</div>
                                    <div style={{ fontSize: "13px", color: step4Done ? "#4a5568" : "#8a94a6", marginTop: "4px", lineHeight: 1.4 }}>Paramedics will reach your exact GPS location.</div>
                                </div>
                            </div>

                            {/* Step 5 */}
                            <div style={{ display: "flex", gap: "16px" }}>
                                <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: step5Done ? "#f0fdf4" : "#f4f6fb", border: `2px solid ${step5Done ? "#bbf7d0" : "#e5e9f2"}`, opacity: step5Done ? 1 : 0.45, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", zIndex: 1, flexShrink: 0 }}>✔️</div>
                                <div style={{ paddingTop: "2px" }}>
                                    <div style={{ fontSize: "14.5px", fontWeight: 700, color: step5Done ? "#0d1117" : "#8a94a6" }}>Case Resolved</div>
                                    <div style={{ fontSize: "13px", color: step5Done ? "#4a5568" : "#8a94a6", marginTop: "4px", lineHeight: 1.4 }}>You will receive a case summary after resolution.</div>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>

                {/* RIGHT COLUMN */}
                <div style={{ background: "#ffffff", borderLeft: BORDER, overflowY: "auto", display: "flex", flexDirection: "column" }}>

                    <div style={{ padding: "24px" }}>
                        {/* AI Triage Report */}
                        <div style={{ marginBottom: "24px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px" }}>
                                <div style={{ width: "20px", height: "20px", background: "linear-gradient(135deg, #4f46e5, #818cf8)", borderRadius: "4px", display: "flex", alignItems: "center", justifyContent: "center", color: "#ffffff", fontSize: "10px", fontWeight: 800 }}>AI</div>
                                <span style={{ fontSize: "15px", fontWeight: 700, color: "#0d1117" }}>AI Triage Report</span>
                                <span style={{ background: "#f4f6fb", color: "#4a5568", border: BORDER, padding: "2px 6px", borderRadius: "4px", fontSize: "10px", fontWeight: 700, marginLeft: "auto" }}>94% conf.</span>
                            </div>

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", marginBottom: "12px" }}>
                                <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "6px", padding: "10px" }}>
                                    <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase" }}>Engine Temp</div>
                                    <div style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 700, color: "#f97316", marginTop: "2px" }}>340°</div>
                                </div>
                                <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "6px", padding: "10px" }}>
                                    <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase" }}>Airbag</div>
                                    <div style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 700, color: "#16a34a", marginTop: "2px" }}>DEPLOYED</div>
                                </div>
                            </div>

                            <div style={{ background: "#f8f9ff", border: BORDER, borderLeft: "3px solid #4f46e5", borderRadius: "6px", padding: "12px", fontSize: "13px", color: "#4a5568", lineHeight: 1.5, marginBottom: "12px" }}>
                                High-energy road traffic collision. Multi-system trauma assumed. Hydraulic extraction tools dispatched. Hospital pre-alerted with injury profile.
                            </div>

                            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "16px" }}>
                                <span style={{ fontSize: "11px", fontWeight: 600, background: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca", padding: "3px 9px", borderRadius: "5px" }}>Head Trauma</span>
                                <span style={{ fontSize: "11px", fontWeight: 600, background: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca", padding: "3px 9px", borderRadius: "5px" }}>Chest Compression</span>
                                <span style={{ fontSize: "11px", fontWeight: 600, background: "#fff7ed", color: "#f97316", border: "1px solid #fed7aa", padding: "3px 9px", borderRadius: "5px" }}>⚠ Fire Risk</span>
                                <span style={{ fontSize: "11px", fontWeight: 600, background: "#fefce8", color: "#ca8a04", border: "1px solid #fde68a", padding: "3px 9px", borderRadius: "5px" }}>Spinal Risk</span>
                            </div>

                            <div style={{ background: "#eef2ff", border: "1.5px solid #c7d2fe", borderRadius: "6px", padding: "12px", fontSize: "13px", fontWeight: 600, color: "#4f46e5", textAlign: "center" }}>
                                🇮🇳 गंभीर दुर्घटना — तत्काल सहायता आ रही है
                            </div>
                        </div>

                        {/* Your Location */}
                        <div style={{ marginBottom: "24px" }}>
                            <div style={{ fontSize: "11px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "8px" }}>Your Location</div>
                            <div style={{ background: "#f4f6fb", border: BORDER, borderRadius: "8px", overflow: "hidden" }}>
                                <div style={{ height: "130px", background: "#e5e9f2" }}>
                                    <MiniMap center={[lat, lng]} zoom={14} />
                                </div>
                                <div style={{ padding: "10px 12px", backgroundColor: "#ffffff" }}>
                                    <div style={{ fontFamily: MONO, fontSize: "12px", fontWeight: 600, color: "#0d1117" }}>{lat.toFixed(4)}°N, {lng.toFixed(4)}°E</div>
                                    <div style={{ fontSize: "11px", fontWeight: 600, color: "#16a34a", display: "flex", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                                        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#16a34a" }} /> GPS Precise · Shared with dispatch & hospital
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Hospital Preparation */}
                        <div style={{ marginBottom: "16px" }}>
                            <div style={{ fontSize: "15px", fontWeight: 700, color: "#0d1117", marginBottom: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                                🏥 Hospital Preparation
                            </div>
                            <div style={{ background: "#f0fdf4", border: "1.5px solid #bbf7d0", borderRadius: "8px", padding: "14px" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                                    <span style={{ fontSize: "13px", fontWeight: 700, color: "#15803d" }}>Kasara District Hospital</span>
                                    {incident?.hospitalAlerted && <span style={{ fontSize: "10px", fontWeight: 700, background: "#16a34a", color: "#ffffff", padding: "2px 6px", borderRadius: "4px" }}>✓ NOTIFIED</span>}
                                </div>
                                <div style={{ fontSize: "12px", color: "#15803d", lineHeight: 1.7, fontWeight: 500 }}>
                                    {hospitalChecklist.map((item, idx) => (
                                        <div key={idx}>{item.done ? "✓" : "○"} {item.text}</div>
                                    ))}
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* SOS Button */}
                    <div style={{ padding: "16px", borderTop: BORDER, background: "#ffffff", marginTop: "auto" }}>
                        <button
                            onClick={() => window.location.href = 'tel:112'}
                            style={{ width: "100%", padding: "15px", background: "#ef4444", color: "#ffffff", border: "none", borderRadius: "8px", fontSize: "15px", fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 14px rgba(239,68,68,.35)", transition: "all 0.2s", marginBottom: "8px" }}
                            onMouseOver={e => e.currentTarget.style.transform = 'translateY(-1px)'}
                            onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}
                        >
                            🆘 Call 112 — Emergency
                        </button>
                        <div style={{ fontSize: "11.5px", textAlign: "center", color: "#8a94a6", fontWeight: 500 }}>
                            Tap to speak directly with a 112 operator
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}

export default function DesktopStatusPage() {
    return (
        <Suspense fallback={<div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center", fontFamily: FONT, background: "#f4f6fb", color: "#4a5568", fontWeight: 600 }}>Loading live tracking...</div>}>
            <DesktopStatusContent />
        </Suspense>
    );
}
