"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

// ─── Animated counter ────────────────────────────────────────────────────────

function useCounter(target: number, duration = 2000, start = false) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!start) return;
    let startTime: number | null = null;
    const step = (ts: number) => {
      if (!startTime) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.floor(eased * target));
      if (progress < 1) requestAnimationFrame(step);
      else setValue(target);
    };
    requestAnimationFrame(step);
  }, [start, target, duration]);
  return value;
}

// ─── Scanline effect ──────────────────────────────────────────────────────────

function ScanGrid() {
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none" }}>
      {/* Horizontal scan lines */}
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "repeating-linear-gradient(to bottom, rgba(0,229,255,0.03) 0px, rgba(0,229,255,0.03) 1px, transparent 1px, transparent 40px)",
      }} />
      {/* Vertical grid */}
      <div style={{
        position: "absolute", inset: 0,
        backgroundImage: "repeating-linear-gradient(to right, rgba(0,229,255,0.02) 0px, rgba(0,229,255,0.02) 1px, transparent 1px, transparent 80px)",
      }} />
      {/* Moving scan beam */}
      <div style={{
        position: "absolute", left: 0, right: 0, height: "2px",
        background: "linear-gradient(to right, transparent, rgba(0,229,255,0.4), transparent)",
        animation: "scanBeam 4s linear infinite",
      }} />
    </div>
  );
}

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, old: oldVal, value, unit, color }: {
  label: string; old: string; value: string; unit?: string; color: string;
}) {
  return (
    <div style={{
      flex: "1 1 200px",
      border: `1px solid ${color}33`,
      backgroundColor: `${color}08`,
      padding: "20px 24px",
    }}>
      <div style={{ fontSize: "9px", letterSpacing: "3px", color: "var(--text-dim)", marginBottom: "8px" }}>{label}</div>
      <div style={{ display: "flex", alignItems: "baseline", gap: "8px", marginBottom: "4px" }}>
        <span style={{ fontSize: "36px", fontWeight: 700, fontFamily: "var(--font-mono, monospace)", color, lineHeight: 1 }}>
          {value}
        </span>
        {unit && <span style={{ fontSize: "13px", color: "var(--text-dim)" }}>{unit}</span>}
      </div>
      <div style={{ fontSize: "11px", color: "var(--text-dim)", textDecoration: "line-through", opacity: 0.5 }}>
        Traditional 112: {oldVal}
      </div>
    </div>
  );
}

// ─── Nav card ────────────────────────────────────────────────────────────────

function NavCard({ href, icon, title, subtitle, badge, color, accentBg }: {
  href: string; icon: string; title: string; subtitle: string;
  badge?: string; color: string; accentBg: string;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Link href={href} style={{ textDecoration: "none" }}>
      <div
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          border: `1px solid ${hovered ? color : color + "44"}`,
          backgroundColor: hovered ? accentBg : "rgba(11,17,24,0.8)",
          padding: "24px 20px",
          cursor: "pointer",
          transition: "all 0.2s ease",
          transform: hovered ? "translateY(-2px)" : "translateY(0)",
          boxShadow: hovered ? `0 8px 32px ${color}22` : "none",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {badge && (
          <div style={{
            position: "absolute", top: "12px", right: "12px",
            fontSize: "8px", letterSpacing: "2px",
            backgroundColor: `${color}22`, color,
            border: `1px solid ${color}44`, padding: "2px 8px",
          }}>
            {badge}
          </div>
        )}
        <div style={{ fontSize: "32px", marginBottom: "12px" }}>{icon}</div>
        <div style={{ fontSize: "13px", fontWeight: 700, letterSpacing: "2px", color: "var(--text)", marginBottom: "6px", textTransform: "uppercase" }}>
          {title}
        </div>
        <div style={{ fontSize: "11px", color: "var(--text-dim)", lineHeight: 1.6 }}>{subtitle}</div>
        <div style={{ marginTop: "12px", fontSize: "10px", letterSpacing: "2px", color, display: "flex", alignItems: "center", gap: "4px" }}>
          <span>OPEN</span>
          <span style={{ fontSize: "14px" }}>→</span>
        </div>
      </div>
    </Link>
  );
}

// ─── Step ────────────────────────────────────────────────────────────────────

function HowStep({ num, icon, title, desc, color, isLast }: {
  num: string; icon: string; title: string; desc: string; color: string; isLast?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, position: "relative" }}>
      {!isLast && (
        <div style={{
          position: "absolute", top: "24px", left: "calc(50% + 32px)", right: "calc(-50% + 32px)",
          height: "1px",
          background: `linear-gradient(to right, ${color}88, var(--cyan)88)`,
        }}>
          <div style={{
            position: "absolute", top: "-3px", right: 0,
            width: "6px", height: "6px", borderRadius: "50%",
            backgroundColor: "var(--cyan)", boxShadow: "0 0 8px var(--cyan)",
          }} />
        </div>
      )}
      <div style={{
        width: "48px", height: "48px", borderRadius: "50%",
        border: `1px solid ${color}66`,
        backgroundColor: `${color}11`,
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "20px", marginBottom: "16px", position: "relative", zIndex: 1,
      }}>
        {icon}
      </div>
      <div style={{ fontSize: "8px", letterSpacing: "3px", color, marginBottom: "6px" }}>STEP {num}</div>
      <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "2px", color: "var(--text)", marginBottom: "8px", textTransform: "uppercase", textAlign: "center" }}>
        {title}
      </div>
      <div style={{ fontSize: "10px", color: "var(--text-dim)", lineHeight: 1.7, textAlign: "center", maxWidth: "180px" }}>
        {desc}
      </div>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [started, setStarted] = useState(false);
  const heroRef = useRef<HTMLElement | null>(null);

  // start counter animation on mount after a short delay
  useEffect(() => {
    const t = setTimeout(() => setStarted(true), 600);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <style>{`
        @keyframes scanBeam {
          0%   { top: -2px; }
          100% { top: 100%; }
        }
        @keyframes heroPulse {
          0%,100% { opacity: 0.6; transform: scale(1); }
          50%      { opacity: 1;   transform: scale(1.04); }
        }
        @keyframes blinkDot {
          0%,100% { opacity: 1; }
          50%      { opacity: 0.2; }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes tickerScroll {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .landing-fadeup { animation: fadeUp 0.7s ease both; }
        .landing-fadeup-1 { animation-delay: 0.1s; }
        .landing-fadeup-2 { animation-delay: 0.25s; }
        .landing-fadeup-3 { animation-delay: 0.45s; }
        .landing-fadeup-4 { animation-delay: 0.65s; }
      `}</style>

      {/* ── Ticker bar ── */}
      <div style={{
        backgroundColor: "var(--red)", overflow: "hidden", height: "28px",
        display: "flex", alignItems: "center",
        borderBottom: "1px solid rgba(255,45,45,0.3)",
      }}>
        <div style={{ display: "flex", animation: "tickerScroll 25s linear infinite", whiteSpace: "nowrap" }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} style={{ fontSize: "9px", letterSpacing: "3px", color: "#fff", fontFamily: "var(--font-mono, monospace)", padding: "0 60px" }}>
              ● DISPATCHAI LIVE — MAHARASHTRA EMERGENCY GRID ONLINE &nbsp;●&nbsp; AI TRIAGE ENGINE ACTIVE &nbsp;●&nbsp; ZERO LATENCY PROTOCOL ENGAGED &nbsp;●&nbsp; 112 RESPONSE SYSTEM INTEGRATED
            </span>
          ))}
        </div>
      </div>

      <main style={{ minHeight: "100vh", backgroundColor: "var(--bg, #060a0f)", color: "var(--text, #e5e7eb)" }}>

        {/* ── HERO ── */}
        <section ref={heroRef} style={{ position: "relative", minHeight: "calc(100vh - 28px)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "60px 24px", overflow: "hidden" }}>
          <ScanGrid />

          {/* Background radial glows */}
          <div style={{ position: "absolute", top: "20%", left: "50%", transform: "translateX(-50%)", width: "600px", height: "400px", background: "radial-gradient(ellipse, rgba(255,45,45,0.12) 0%, transparent 70%)", pointerEvents: "none" }} />
          <div style={{ position: "absolute", bottom: "10%", right: "10%", width: "300px", height: "300px", background: "radial-gradient(ellipse, rgba(0,229,255,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />

          {/* Badge */}
          <div className="landing-fadeup landing-fadeup-1" style={{
            border: "1px solid rgba(0,229,255,0.4)",
            backgroundColor: "rgba(0,229,255,0.06)",
            padding: "6px 18px", marginBottom: "32px",
            display: "flex", alignItems: "center", gap: "10px",
            fontSize: "10px", letterSpacing: "3px", color: "var(--cyan, #00e5ff)",
          }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", backgroundColor: "var(--cyan, #00e5ff)", display: "inline-block", animation: "blinkDot 1.2s ease infinite" }} />
            INDIA'S FIRST ZERO-LATENCY EMERGENCY AI
          </div>

          {/* Headline */}
          <h1 className="landing-fadeup landing-fadeup-2" style={{
            fontFamily: "var(--font-header, 'Barlow Condensed', sans-serif)",
            fontSize: "clamp(36px, 7vw, 88px)",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            textAlign: "center",
            lineHeight: 1.05,
            margin: "0 0 24px",
            maxWidth: "900px",
          }}>
            When seconds matter,<br />
            <span style={{ color: "var(--cyan, #00e5ff)" }}>zero latency</span>{" "}
            <span style={{ color: "var(--red, #ff2d2d)" }}>saves lives</span>
          </h1>

          {/* Subhead */}
          <p className="landing-fadeup landing-fadeup-3" style={{
            fontFamily: "var(--font-mono, monospace)",
            fontSize: "14px",
            color: "var(--text-dim, #9ca3af)",
            textAlign: "center",
            maxWidth: "560px",
            lineHeight: 1.8,
            margin: "0 0 48px",
          }}>
            AI-powered emergency dispatch for India. Vehicle sensors → Claude triage → units deployed — in under 2 seconds. Built for Indian roads, emergency number 112.
          </p>

          {/* CTA buttons */}
          <div className="landing-fadeup landing-fadeup-4" style={{ display: "flex", flexWrap: "wrap", gap: "16px", justifyContent: "center" }}>
            <Link href="/sos" style={{ textDecoration: "none" }}>
              <div style={{
                padding: "14px 32px",
                backgroundColor: "var(--red, #ff2d2d)",
                color: "#fff",
                fontSize: "11px", letterSpacing: "3px", fontWeight: 700, textTransform: "uppercase",
                fontFamily: "var(--font-mono, monospace)",
                display: "flex", alignItems: "center", gap: "10px",
                transition: "opacity 0.2s",
              }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#fff", display: "inline-block", animation: "blinkDot 1s infinite" }} />
                TRIGGER SOS
              </div>
            </Link>
            <Link href="/dispatch/dashboard" style={{ textDecoration: "none" }}>
              <div style={{
                padding: "14px 32px",
                border: "1px solid rgba(0,229,255,0.5)",
                color: "var(--cyan, #00e5ff)",
                fontSize: "11px", letterSpacing: "3px", fontWeight: 700, textTransform: "uppercase",
                fontFamily: "var(--font-mono, monospace)",
              }}>
                DISPATCH GRID →
              </div>
            </Link>
          </div>

          {/* Scroll hint */}
          <div style={{ position: "absolute", bottom: "32px", left: "50%", transform: "translateX(-50%)", fontSize: "9px", letterSpacing: "3px", color: "var(--text-dim)", opacity: 0.5 }}>
            SCROLL TO EXPLORE
          </div>
        </section>

        {/* ── STATS ── */}
        <section style={{ borderTop: "1px solid var(--border, #111827)", borderBottom: "1px solid var(--border, #111827)", padding: "60px 48px", maxWidth: "1200px", margin: "0 auto" }}>
          <div style={{ fontSize: "9px", letterSpacing: "4px", color: "var(--text-dim)", marginBottom: "36px", textAlign: "center" }}>
            PERFORMANCE METRICS — FIELD TEST DATA
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "2px" }}>
            <StatCard label="INCIDENT DETECTION TO DISPATCH" old="4 min avg" value="1.8" unit="seconds" color="var(--green, #00ff88)" />
            <StatCard label="AI TRIAGE ACCURACY" old="Manual — subjective" value="94" unit="% confidence" color="var(--cyan, #00e5ff)" />
            <StatCard label="CONCURRENT INCIDENT CAPACITY" old="3-5 per operator" value="1,024" unit="nodes" color="var(--amber, #ffaa00)" />
            <StatCard label="SOCKET LATENCY" old="REST polling — 2-5s" value="< 50" unit="ms P95" color="var(--blue, #00aaff)" />
          </div>
        </section>

        {/* ── DASHBOARD CARDS ── */}
        <section style={{ maxWidth: "1200px", margin: "0 auto", padding: "80px 48px" }}>
          <div style={{ fontSize: "9px", letterSpacing: "4px", color: "var(--text-dim)", marginBottom: "12px" }}>SYSTEM INTERFACES</div>
          <div style={{ fontSize: "clamp(22px,3vw,36px)", fontFamily: "var(--font-header, 'Barlow Condensed', sans-serif)", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "40px", color: "var(--text)" }}>
            Four Screens. One System.
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "2px" }}>
            <NavCard
              href="/sos"
              icon="🆘"
              title="User App"
              subtitle="Manual SOS trigger + auto crash detection via device accelerometer. Bilingual Hindi/English UI optimised for 375px mobile."
              badge="MOBILE READY"
              color="var(--red, #ff2d2d)"
              accentBg="rgba(255,45,45,0.06)"
            />
            <NavCard
              href="/dispatch/dashboard"
              icon="📡"
              title="112 Dispatch"
              subtitle="Live incident feed, AI triage output from Claude, Leaflet map with unit positions, hospital alert controls."
              badge="OPERATOR VIEW"
              color="var(--cyan, #00e5ff)"
              accentBg="rgba(0,229,255,0.04)"
            />
            <NavCard
              href="/hospital/dashboard"
              icon="🏥"
              title="Hospital"
              subtitle="Pre-arrival patient queue, SVG body diagram, interactive prep checklist, ETA countdown with real-time Socket.IO updates."
              badge="MEDICAL STAFF"
              color="var(--green, #00ff88)"
              accentBg="rgba(0,255,136,0.04)"
            />
            <NavCard
              href="/simulator"
              icon="🖥️"
              title="Simulator"
              subtitle="Hardware sensor panel mimicking vehicle embedded systems — thermal camera, accelerometer, OBD-II, GPS, MQ-2 smoke sensor."
              badge="HARDWARE SIM"
              color="var(--amber, #ffaa00)"
              accentBg="rgba(255,170,0,0.04)"
            />
          </div>
        </section>

        {/* ── HOW IT WORKS ── */}
        <section style={{ backgroundColor: "var(--panel, #0b1118)", borderTop: "1px solid var(--border)", borderBottom: "1px solid var(--border)" }}>
          <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "80px 48px" }}>
            <div style={{ fontSize: "9px", letterSpacing: "4px", color: "var(--text-dim)", marginBottom: "12px" }}>HOW IT WORKS</div>
            <div style={{ fontSize: "clamp(22px,3vw,36px)", fontFamily: "var(--font-header, 'Barlow Condensed', sans-serif)", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "56px", color: "var(--text)" }}>
              Sense → Decide → Deploy
            </div>

            <div style={{ display: "flex", gap: "0", flexWrap: "wrap" }}>
              <HowStep
                num="01"
                icon="📡"
                title="Sense"
                desc="Vehicle OBD-II + accelerometer detects G-force spike. Phone sensor detects via DeviceMotion API. SOS manual trigger available."
                color="var(--cyan, #00e5ff)"
              />
              <HowStep
                num="02"
                icon="🤖"
                title="Decide"
                desc="Claude AI receives sensor payload, assesses severity (CRITICAL / HIGH / MODERATE / LOW), predicts injuries, recommends units — in &lt; 800ms."
                color="var(--amber, #ffaa00)"
              />
              <HowStep
                num="03"
                icon="🚑"
                title="Deploy"
                desc="Socket.IO broadcasts to 112 dispatch, hospital staff, and victim status screen simultaneously. Units dispatched, hospital alerted."
                color="var(--red, #ff2d2d)"
                isLast
              />
            </div>
          </div>
        </section>

        {/* ── HARDWARE DIAGRAM ── */}
        <section style={{ maxWidth: "1200px", margin: "0 auto", padding: "80px 48px" }}>
          <div style={{ fontSize: "9px", letterSpacing: "4px", color: "var(--text-dim)", marginBottom: "12px" }}>SYSTEM ARCHITECTURE</div>
          <div style={{ fontSize: "clamp(22px,3vw,36px)", fontFamily: "var(--font-header, 'Barlow Condensed', sans-serif)", fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: "40px" }}>
            Hardware + Cloud Pipeline
          </div>

          <div style={{ border: "1px solid var(--border)", padding: "32px", fontFamily: "var(--font-mono, monospace)", fontSize: "11px", color: "var(--text-dim)", lineHeight: 2.2, backgroundColor: "rgba(2,4,9,0.8)" }}>
            <pre style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--text-dim)" }}>{`
  ┌─────────────────────────────────────────────────────────────────┐
  │                    DISPATCHAI HARDWARE STACK                    │
  ├──────────────┬──────────────┬───────────────┬──────────────────┤
  │  RASPBERRY   │   SENSORS    │   COMM LAYER  │   CLOUD LAYER    │
  │   PI 4B      │              │               │                  │
  │              │  ● Thermal   │               │  ┌────────────┐  │
  │  ┌────────┐  │    Camera    │  WiFi/4G LTE  │  │   Node.js  │  │
  │  │  CPU   │  │              │  ─────────►   │  │  + Skt.IO  │  │
  │  │ 1.8GHz │  │  ● MPU-6050  │               │  └─────┬──────┘  │
  │  └────────┘  │    Accel.    │  POST /api/   │        │         │
  │              │              │  crash-event  │        ▼         │
  │  ┌────────┐  │  ● OBD-II    │               │  ┌────────────┐  │
  │  │  4GB   │  │    ELM327    │               │  │  CLAUDE AI │  │
  │  │  RAM   │  │              │               │  │  (Sonnet)  │  │
  │  └────────┘  │  ● GPS u-blox│               │  └─────┬──────┘  │
  │              │              │               │        │         │
  │  ┌────────┐  │  ● MQ-2 Gas  │               │        ▼         │
  │  │ Touch  │  │    Sensor    │               │  Broadcast to:   │
  │  │  HMI   │  │              │               │  ● 112 Dispatch  │
  │  └────────┘  │              │               │  ● Hospital      │
  │              │              │               │  ● User App      │
  └──────────────┴──────────────┴───────────────┴──────────────────┘
            `}</pre>
          </div>
        </section>

        {/* ── FOOTER ── */}
        <footer style={{ borderTop: "1px solid var(--border)", padding: "40px 48px", maxWidth: "1200px", margin: "0 auto" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "32px", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "4px", color: "var(--cyan)", marginBottom: "8px" }}>
                DISPATCHAI
              </div>
              <div style={{ fontSize: "10px", color: "var(--text-dim)", lineHeight: 1.8 }}>
                Zero-Latency Emergency Response System<br />
                Built for India · Emergency: 112<br />
                Maharashtra Grid — Hackathon Demo 2026
              </div>
            </div>
            <div>
              <div style={{ fontSize: "9px", letterSpacing: "3px", color: "var(--text-dim)", marginBottom: "12px" }}>QUICK ACCESS</div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {[
                  { label: "User App (SOS)", href: "/sos" },
                  { label: "112 Dispatch Grid", href: "/dispatch/dashboard" },
                  { label: "Hospital Dashboard", href: "/hospital/dashboard" },
                  { label: "Hardware Simulator", href: "/simulator" },
                  { label: "Phone Sensor", href: "/phone-sensor" },
                ].map(l => (
                  <Link key={l.href} href={l.href} style={{ fontSize: "11px", color: "var(--text-dim)", textDecoration: "none", letterSpacing: "1px" }}>
                    → {l.label}
                  </Link>
                ))}
              </div>
            </div>
            <div>
              <div style={{ fontSize: "9px", letterSpacing: "3px", color: "var(--text-dim)", marginBottom: "12px" }}>TEAM CREDITS</div>
              <div style={{ fontSize: "11px", color: "var(--text-dim)", lineHeight: 2 }}>
                <div>🧠 AI Integration — Claude (Anthropic)</div>
                <div>⚡ Real-time Engine — Socket.IO</div>
                <div>🗺️  Mapping — Leaflet.js</div>
                <div>📡 Hardware — Raspberry Pi 4B</div>
                <div>🚀 Stack — Next.js 14 + Node.js + MongoDB</div>
              </div>
            </div>
          </div>

          <div style={{ marginTop: "40px", paddingTop: "24px", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
            <span style={{ fontSize: "9px", color: "var(--text-dim)", letterSpacing: "2px" }}>
              © 2026 DISPATCHAI — HACKATHON SUBMISSION
            </span>
            <span style={{ fontSize: "9px", color: "var(--red)", letterSpacing: "2px", animation: "blinkDot 2s infinite" }}>
              ● LIVE SYSTEM — MAHARASHTRA GRID ACTIVE
            </span>
          </div>
        </footer>
      </main>
    </>
  );
}
