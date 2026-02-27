"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip, ResponsiveContainer,
    BarChart, Bar, PieChart, Pie, Cell, Legend
} from "recharts";

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_LINE_DATA = Array.from({ length: 30 }).map((_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (29 - i));
    const base = 20 + Math.random() * 15;
    return {
        date: date.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        Total: Math.round(base + (i * 0.5)),
        Critical: Math.round(base * 0.3 + (Math.random() * 5)),
    };
});

const MOCK_SEV_DATA = [
    { name: "Critical", value: 142, fill: "#ef4444" },
    { name: "High", value: 215, fill: "#f97316" },
    { name: "Moderate", value: 310, fill: "#ca8a04" },
    { name: "Low", value: 180, fill: "#16a34a" },
];

const MOCK_UNIT_DATA = [
    { name: "Ambulance", value: 55, fill: "#16a34a" },
    { name: "Air", value: 20, fill: "#2563eb" },
    { name: "Fire", value: 25, fill: "#f97316" },
];

const MOCK_HOUR_DATA = Array.from({ length: 24 }).map((_, i) => ({
    hour: `${i}:00`,
    time: Math.round(180 + Math.random() * 120 + (i >= 8 && i <= 19 ? 80 : 0)), // slower during day
}));

const MOCK_HOTSPOTS = [
    { loc: "Mumbai-Pune Expressway (Km 45)", count: 112, sev: "Critical", time: "3m 12s", last: "10 mins ago" },
    { loc: "Eastern Express Highway, Vikhroli", count: 85, sev: "High", time: "4m 05s", last: "1 hour ago" },
    { loc: "Pune-Bengaluru Highway, Katraj", count: 76, sev: "Moderate", time: "3m 50s", last: "3 hours ago" },
    { loc: "Nashik Highway, Kasara Ghat", count: 64, sev: "Critical", time: "6m 20s", last: "5 hours ago" },
    { loc: "Samruddhi Mahamarg, Wardha", count: 52, sev: "High", time: "5m 45s", last: "1 day ago" },
];

// ─── Theme Constants ──────────────────────────────────────────────────────────

const FONT = "'Plus Jakarta Sans', sans-serif";
const MONO = "'JetBrains Mono', monospace";
const BORDER = "1.5px solid #e5e9f2";

// ─── Components ───────────────────────────────────────────────────────────────

function StatCard({ icon, label, val, trend, trendUp, monoMain }: { icon: string; label: string; val: string | number; trend: string; trendUp?: boolean; monoMain?: boolean }) {
    return (
        <div style={{ background: "#ffffff", border: BORDER, borderRadius: "10px", padding: "20px", display: "flex", flexDirection: "column", gap: "10px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div style={{ padding: "8px", background: "#f4f6fb", borderRadius: "8px", fontSize: "18px", lineHeight: 1 }}>{icon}</div>
                <div style={{ fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "5px", background: trendUp ? "#f0fdf4" : "#fef2f2", color: trendUp ? "#16a34a" : "#ef4444", border: `1px solid ${trendUp ? "#bbf7d0" : "#fecaca"}` }}>
                    {trend}
                </div>
            </div>
            <div>
                <div style={{ fontSize: "28px", fontWeight: 700, color: "#0d1117", fontFamily: monoMain ? MONO : FONT, lineHeight: 1.2 }}>{val}</div>
                <div style={{ fontSize: "12px", fontWeight: 600, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginTop: "4px" }}>{label}</div>
            </div>
        </div>
    );
}

function SectionHeading({ title }: { title: string }) {
    return <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "16px" }}>{title}</div>;
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
        return (
            <div style={{ background: "#ffffff", border: BORDER, borderRadius: "8px", padding: "10px 14px", boxShadow: "0 4px 16px rgba(13,17,27,.08)", fontFamily: FONT }}>
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#8a94a6", marginBottom: "8px" }}>{label}</div>
                {payload.map((p: any, i: number) => (
                    <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: "16px", fontSize: "13px", fontWeight: 600, color: "#0d1117", marginBottom: "4px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: p.color || p.payload.fill }} />
                            {p.name}
                        </div>
                        <span style={{ fontFamily: MONO }}>{p.value}</span>
                    </div>
                ))}
            </div>
        );
    }
    return null;
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AnalyticsPage() {
    const [range, setRange] = useState("30d");
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) return null;

    return (
        <div style={{ minHeight: "100vh", background: "#f4f6fb", fontFamily: FONT, color: "#0d1117" }}>
            <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
            <style>{`
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-thumb { background: #cdd4e4; border-radius: 2px; }
        .recharts-cartesian-axis-tick-value { font-family: ${MONO} !important; font-size: 10px !important; fill: #8a94a6 !important; }
        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; padding: 12px 16px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #8a94a6; border-bottom: 1.5px solid #e5e9f2; background: #fdfdfd; white-space: nowrap; }
        td { padding: 14px 16px; font-size: 13px; color: #4a5568; border-bottom: 1px solid #f0f2f8; }
        tr:last-child td { border-bottom: none; }
        tr:hover td { background: #f8f9ff; }
      `}</style>

            {/* ── Page Header ── */}
            <div style={{ background: "#ffffff", borderBottom: BORDER, padding: "24px 32px" }}>

                {/* Breadcrumb */}
                <div style={{ fontSize: "12px", color: "#8a94a6", marginBottom: "16px" }}>
                    <Link href="/dispatch/dashboard" style={{ color: "#4f46e5", textDecoration: "none", fontWeight: 600 }}>Dashboard</Link>
                    <span> / Analytics</span>
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "16px" }}>
                    <div>
                        <h1 style={{ margin: 0, fontSize: "28px", fontWeight: 800, color: "#0d1117", letterSpacing: "-0.5px" }}>Analytics Engine</h1>
                        <div style={{ fontSize: "14px", color: "#8a94a6", marginTop: "4px" }}>System-wide performance and incident trends</div>
                    </div>

                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                        <select value={range} onChange={e => setRange(e.target.value)} style={{ padding: "8px 14px", borderRadius: "8px", border: BORDER, fontSize: "13px", fontWeight: 600, color: "#0d1117", background: "#ffffff", outline: "none", fontFamily: FONT, cursor: "pointer" }}>
                            <option value="7d">Last 7 days</option>
                            <option value="30d">Last 30 days</option>
                            <option value="90d">Last 90 days</option>
                            <option value="all">All time</option>
                        </select>
                        <button style={{ padding: "9px 18px", borderRadius: "8px", border: "none", background: "#4f46e5", color: "#ffffff", fontSize: "13px", fontWeight: 600, fontFamily: FONT, cursor: "pointer", boxShadow: "0 2px 4px rgba(79,70,229,.2)", display: "flex", gap: "6px", alignItems: "center" }}>
                            ↓ Generate Report
                        </button>
                    </div>
                </div>
            </div>

            {/* ── Main Content ── */}
            <div style={{ maxWidth: "1600px", margin: "0 auto", padding: "32px", display: "flex", flexDirection: "column", gap: "24px" }}>

                {/* ROW 1: Stats (1 col) + Wide Chart (3 cols) */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 3fr", gap: "24px", alignItems: "stretch" }}>

                    {/* Stat Cards Stack */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                        <StatCard icon="📊" label="Total Incidents" val="847" trend="↑ 12%" trendUp />
                        <StatCard icon="⚡" label="Avg Response Time" val="2.1s" trend="↓ 0.4s" trendUp monoMain />
                        <StatCard icon="❤️" label="Lives Saved (est.)" val="423" trend="↑ 8%" trendUp />
                        <StatCard icon="🧠" label="AI Accuracy" val="96.2%" trend="↓ 0.1%" trendUp={false} monoMain />
                    </div>

                    {/* Line Chart */}
                    <div style={{ background: "#ffffff", border: BORDER, borderRadius: "10px", padding: "24px", boxShadow: "0 1px 3px rgba(13,17,27,.06)", display: "flex", flexDirection: "column" }}>
                        <SectionHeading title="Incidents Over Time" />
                        <div style={{ flex: 1, minHeight: "300px", marginTop: "16px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={MOCK_LINE_DATA} margin={{ top: 5, right: 30, left: -20, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e9f2" />
                                    <XAxis dataKey="date" axisLine={false} tickLine={false} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} dx={-10} />
                                    <RTooltip content={<CustomTooltip />} />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: "12px", fontWeight: 600, fontFamily: FONT, paddingTop: "20px" }} />
                                    <Line type="monotone" dataKey="Total" stroke="#4f46e5" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: "#4f46e5", stroke: "#ffffff", strokeWidth: 2 }} />
                                    <Line type="monotone" dataKey="Critical" stroke="#ef4444" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: "#ef4444", stroke: "#ffffff", strokeWidth: 2 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* ROW 2: 3 Charts */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "24px" }}>

                    {/* Bar Chart 1 */}
                    <div style={{ background: "#ffffff", border: BORDER, borderRadius: "10px", padding: "24px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                        <SectionHeading title="Incidents by Severity" />
                        <div style={{ height: "260px", marginTop: "16px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={MOCK_SEV_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e9f2" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} dx={-10} />
                                    <RTooltip content={<CustomTooltip />} cursor={{ fill: "#f4f6fb" }} />
                                    <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                                        {MOCK_SEV_DATA.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.fill} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Donut Chart */}
                    <div style={{ background: "#ffffff", border: BORDER, borderRadius: "10px", padding: "24px", boxShadow: "0 1px 3px rgba(13,17,27,.06)", position: "relative" }}>
                        <SectionHeading title="Unit Response Distribution" />
                        <div style={{ height: "260px", marginTop: "16px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={MOCK_UNIT_DATA} cx="50%" cy="45%" innerRadius={70} outerRadius={90} paddingAngle={2} dataKey="value">
                                        {MOCK_UNIT_DATA.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.fill} stroke="none" />
                                        ))}
                                    </Pie>
                                    <RTooltip content={<CustomTooltip />} />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: "12px", fontWeight: 600, fontFamily: FONT }} />
                                </PieChart>
                            </ResponsiveContainer>
                            <div style={{ position: "absolute", top: "45%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" }}>
                                <div style={{ fontFamily: MONO, fontSize: "28px", fontWeight: 700, color: "#0d1117", lineHeight: 1 }}>{MOCK_UNIT_DATA.reduce((a, b) => a + b.value, 0)}%</div>
                                <div style={{ fontSize: "10px", fontWeight: 700, color: "#8a94a6", textTransform: "uppercase", letterSpacing: "1px", marginTop: "4px" }}>DISPATCHED</div>
                            </div>
                        </div>
                    </div>

                    {/* Bar Chart 2 */}
                    <div style={{ background: "#ffffff", border: BORDER, borderRadius: "10px", padding: "24px", boxShadow: "0 1px 3px rgba(13,17,27,.06)" }}>
                        <SectionHeading title="Response Time by Hour of Day" />
                        <div style={{ height: "260px", marginTop: "16px" }}>
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={MOCK_HOUR_DATA} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e9f2" />
                                    <XAxis dataKey="hour" axisLine={false} tickLine={false} dy={10} interval={3} />
                                    <YAxis axisLine={false} tickLine={false} dx={-10} domain={[0, 'dataMax + 60']} />
                                    <RTooltip content={<CustomTooltip />} cursor={{ fill: "#f4f6fb" }} />
                                    <Bar dataKey="time" radius={[3, 3, 0, 0]}>
                                        {MOCK_HOUR_DATA.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.time > 300 ? "#ef4444" : entry.time < 200 ? "#16a34a" : "#ca8a04"} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                </div>

                {/* ROW 3: Data Table */}
                <div style={{ background: "#ffffff", border: BORDER, borderRadius: "10px", boxShadow: "0 1px 3px rgba(13,17,27,.06)", overflow: "hidden" }}>
                    <div style={{ padding: "22px 24px 16px" }}>
                        <SectionHeading title="Top 5 Incident Hotspots" />
                    </div>
                    <div style={{ overflowX: "auto" }}>
                        <table>
                            <thead>
                                <tr>
                                    <th>Location</th>
                                    <th>Incident Count</th>
                                    <th>Avg Severity</th>
                                    <th>Avg Response</th>
                                    <th>Last Incident</th>
                                </tr>
                            </thead>
                            <tbody>
                                {MOCK_HOTSPOTS.map((h, i) => (
                                    <tr key={i}>
                                        <td style={{ fontWeight: 600, color: "#0d1117" }}>{h.loc}</td>
                                        <td style={{ fontFamily: MONO, fontWeight: 600 }}>{h.count}</td>
                                        <td>
                                            <span style={{ fontSize: "11px", fontWeight: 700, padding: "3px 8px", borderRadius: "5px", background: h.sev === "Critical" ? "#fef2f2" : h.sev === "High" ? "#fff7ed" : "#fefce8", color: h.sev === "Critical" ? "#ef4444" : h.sev === "High" ? "#f97316" : "#ca8a04", border: `1px solid ${h.sev === "Critical" ? "#fecaca" : h.sev === "High" ? "#fed7aa" : "#fde68a"}` }}>
                                                {h.sev}
                                            </span>
                                        </td>
                                        <td style={{ fontFamily: MONO, color: parseInt(h.time) > 4 ? "#ef4444" : "#16a34a", fontWeight: 600 }}>{h.time}</td>
                                        <td style={{ fontSize: "12px" }}>{h.last}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>

            </div>
        </div>
    );
}
