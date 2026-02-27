"use client";

import { useEffect, useRef, useState } from "react";

interface TriageJson {
  immediateRisks?: string[];
  fireRisk?: boolean;
  extractionNeeded?: boolean;
  airAmbulanceNeeded?: boolean;
  hospitalPrep?: string;
  confidence?: number;
  hindiSummary?: string;
}

interface AITriageBoxProps {
  thinking: boolean;
  assessment: string;
  severity: string;
  triageJson?: TriageJson;
}

const SEVERITY_BLOCKS: Record<string, number> = {
  LOW: 3, MODERATE: 5, HIGH: 8, CRITICAL: 10,
};

const BLOCK_COLORS = [
  "#00ff88", "#66ff55", "#aaff00", "#ccff00", "#ffee00",
  "#ffcc00", "#ffaa00", "#ff7700", "#ff4400", "#ff2d2d",
];

function TypewriterText({ text, speed = 15 }: { text: string; speed?: number }) {
  const [displayed, setDisplayed] = useState("");
  const [done, setDone] = useState(false);
  const idxRef = useRef(0);

  useEffect(() => {
    setDisplayed("");
    setDone(false);
    idxRef.current = 0;
    if (!text) return;
    const t = setInterval(() => {
      if (idxRef.current < text.length) {
        setDisplayed(text.slice(0, idxRef.current + 1));
        idxRef.current++;
      } else {
        setDone(true);
        clearInterval(t);
      }
    }, speed);
    return () => clearInterval(t);
  }, [text, speed]);

  return (
    <span style={{ fontFamily: "var(--font-mono, monospace)", lineHeight: 1.7 }}>
      {displayed}
      {!done && <span style={{ animation: "cursorBlink 1s steps(1) infinite", marginLeft: "2px" }}>█</span>}
    </span>
  );
}

export default function AITriageBox({ thinking, assessment, severity, triageJson }: AITriageBoxProps) {
  const [hindiOpen, setHindiOpen] = useState(false);
  const [visibleBlocks, setVisibleBlocks] = useState(0);
  const filledBlocks = SEVERITY_BLOCKS[severity] || 5;
<<<<<<< HEAD
  // Handle both 0-1 (0.87) and 0-100 (87) ranges from Claude, cap at 99
  const rawConf = triageJson?.confidence ?? 0.87;
  const confidencePct = Math.min(99, rawConf > 1 ? Math.round(rawConf) : Math.round(rawConf * 100));
=======
  // Cap confidence at 99%. Claude sometimes outputs values > 1.
  const rawConf = triageJson?.confidence ?? 0.87;
  const confidence = rawConf > 1 ? 0.99 : rawConf;
>>>>>>> bb88f93 (fix: map tiles carto, eta countdown, dispatch ui polish)

  // Animate gauge blocks in one-by-one on result
  useEffect(() => {
    if (thinking || !assessment) { setVisibleBlocks(0); return; }
    setVisibleBlocks(0);
    let i = 0;
    const t = setInterval(() => {
      i++;
      setVisibleBlocks(i);
      if (i >= filledBlocks) clearInterval(t);
    }, 80);
    return () => clearInterval(t);
  }, [assessment, thinking, filledBlocks]);

  return (
    <div>
      <style>{`
        @keyframes scanLine {
          0% { top: 0; opacity: 0.6; }
          50% { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
        @keyframes dotPulse {
          0%, 80%, 100% { opacity: 0.2; transform: scale(0.8); }
          40% { opacity: 1; transform: scale(1); }
        }
        @keyframes cursorBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
        @keyframes chipFadeUp {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
        <span style={{ fontSize: "9px", letterSpacing: "2px", color: "var(--cyan, #00e5ff)", textTransform: "uppercase" }}>
          ⚡ AI TRIAGE ENGINE
        </span>
        {!thinking && assessment && (
          <span style={{ fontSize: "9px", color: "#00ff88", fontFamily: "var(--font-mono, monospace)" }}>
<<<<<<< HEAD
            {confidencePct}% confidence
=======
            {Math.round(confidence * 100)}% confidence
>>>>>>> bb88f93 (fix: map tiles carto, eta countdown, dispatch ui polish)
          </span>
        )}
        {thinking && (
          <span style={{ fontSize: "9px", color: "#ffaa00", fontFamily: "var(--font-mono, monospace)" }}>
            AI ANALYZING...
          </span>
        )}
      </div>

      {/* Scanning line (thinking only) */}
      {thinking && (
        <div style={{ position: "relative", height: "1px", marginBottom: "10px", overflow: "visible" }}>
          <div style={{
            position: "absolute", left: 0, right: 0, height: "1px",
            backgroundColor: "rgba(0,170,255,0.4)",
            animation: "scanLine 2s ease-in-out infinite",
          }} />
        </div>
      )}

      {/* Thinking dots */}
      {thinking && (
        <div style={{ padding: "10px 0", display: "flex", flexDirection: "column", gap: "8px" }}>
          <div style={{ fontSize: "9px", color: "var(--text-dim)", letterSpacing: "1px" }}>AI ANALYZING...</div>
          <div style={{ display: "flex", gap: "5px" }}>
            {[0, 150, 300].map(d => (
              <div key={d} style={{
                width: "7px", height: "7px", borderRadius: "50%", backgroundColor: "#00e5ff",
                animation: `dotPulse 1.2s ${d}ms ease-in-out infinite`,
              }} />
            ))}
          </div>
        </div>
      )}

      {/* Assessment text (typewriter) */}
      {!thinking && assessment && (
        <div style={{ fontSize: "10px", color: "var(--text)", lineHeight: 1.7, marginBottom: "12px" }}>
          <TypewriterText text={assessment} speed={15} />
        </div>
      )}

      {/* Severity gauge — 10 blocks */}
      {!thinking && (
        <div style={{ marginBottom: "12px" }}>
          <div style={{ fontSize: "8px", color: "var(--text-dim)", letterSpacing: "1px", marginBottom: "6px" }}>
            SEVERITY INDEX
          </div>
          <div style={{ display: "flex", gap: "3px" }}>
            {Array.from({ length: 10 }, (_, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: "8px",
                  backgroundColor: i < visibleBlocks ? BLOCK_COLORS[i] : "var(--border, #111827)",
                  transition: "background-color 0.1s",
                }}
              />
            ))}
          </div>
          {assessment && (
            <div style={{ fontSize: "8px", color: "var(--text-dim)", marginTop: "4px", textAlign: "right" }}>
              {confidencePct}% confidence
            </div>
          )}
        </div>
      )}

      {/* Hindi summary collapsible */}
      {!thinking && triageJson?.hindiSummary && (
        <div style={{ marginBottom: "12px" }}>
          <button
            onClick={() => setHindiOpen(h => !h)}
            style={{
              width: "100%", textAlign: "left",
              background: "none", border: "1px solid rgba(255,170,0,0.2)",
              padding: "5px 8px",
              fontSize: "11px", color: "#ffaa00",
              cursor: "pointer",
              fontFamily: "'Noto Sans Devanagari', 'Tiro Devanagari Hindi', serif",
            }}
          >
            {hindiOpen ? "▲" : "▼"} हिंदी में देखें
          </button>
          {hindiOpen && (
            <div style={{
              marginTop: "6px",
              padding: "10px",
              backgroundColor: "rgba(255,170,0,0.05)",
              border: "1px solid rgba(255,170,0,0.15)",
              fontSize: "18px",
              color: "var(--text)",
              lineHeight: 1.7,
              fontFamily: "'Noto Sans Devanagari', 'Tiro Devanagari Hindi', serif",
            }}>
              {triageJson.hindiSummary}
            </div>
          )}
        </div>
      )}

      {/* Warning chips */}
      {!thinking && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {triageJson?.fireRisk && (
            <span style={{
              backgroundColor: "rgba(255,45,45,0.15)",
              color: "var(--red, #ff2d2d)",
              border: "1px solid var(--red, #ff2d2d)",
              padding: "3px 10px",
              fontSize: "9px",
              letterSpacing: "1px",
              fontWeight: 700,
              animation: "chipFadeUp 0.3s ease-out",
            }}>🔥 FIRE RISK</span>
          )}
          {triageJson?.extractionNeeded && (
            <span style={{
              backgroundColor: "rgba(255,170,0,0.15)",
              color: "var(--amber, #ffaa00)",
              border: "1px solid var(--amber, #ffaa00)",
              padding: "3px 10px",
              fontSize: "9px",
              letterSpacing: "1px",
              fontWeight: 700,
              animation: "chipFadeUp 0.3s 0.1s ease-out both",
            }}>⚙️ EXTRACTION NEEDED</span>
          )}
          {triageJson?.airAmbulanceNeeded && (
            <span style={{
              backgroundColor: "rgba(0,229,255,0.1)",
              color: "var(--cyan, #00e5ff)",
              border: "1px solid var(--cyan, #00e5ff)",
              padding: "3px 10px",
              fontSize: "9px",
              letterSpacing: "1px",
              fontWeight: 700,
              animation: "chipFadeUp 0.3s 0.2s ease-out both",
            }}>✈️ AIR AMBULANCE REC.</span>
          )}
        </div>
      )}
    </div>
  );
}
