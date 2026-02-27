"use client";

const STATUS_STEPS = [
  { key: "DETECTED", label: "Crash Detected", hindi: "दुर्घटना का पता चला", icon: "💥" },
  { key: "TRIAGING", label: "AI Triage Complete", hindi: "AI विश्लेषण पूर्ण", icon: "🤖" },
  { key: "DISPATCHED", label: "Units Dispatched", hindi: "दल भेजा गया", icon: "🚨" },
  { key: "EN_ROUTE", label: "En Route", hindi: "रास्ते में", icon: "🚑" },
  { key: "ON_SCENE", label: "On Scene", hindi: "घटनास्थल पर", icon: "🏥" },
];

const STATUS_ORDER = STATUS_STEPS.map((s) => s.key);

interface StatusTrackerProps {
  currentStatus: string;
}

export default function StatusTracker({ currentStatus }: StatusTrackerProps) {
  const currentIdx = STATUS_ORDER.indexOf(currentStatus);

  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {STATUS_STEPS.map((step, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        const pending = i > currentIdx;

        return (
          <div key={step.key} style={{ display: "flex", alignItems: "stretch", gap: "12px" }}>
            {/* Timeline column */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "28px", flexShrink: 0 }}>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: done ? "#00aa55" : active ? "#CC0000" : "#e5e7eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "13px",
                  color: "#fff",
                  fontWeight: 700,
                  flexShrink: 0,
                  animation: active ? "stepSpin 1.5s ease-in-out infinite" : "none",
                  boxShadow: active ? "0 0 0 4px rgba(204,0,0,0.15)" : "none",
                }}
              >
                {done ? "✓" : active ? "⟳" : "·"}
              </div>
              {i < STATUS_STEPS.length - 1 && (
                <div style={{ width: "2px", flex: 1, minHeight: "24px", backgroundColor: done ? "#00aa55" : "#e5e7eb", margin: "2px 0" }} />
              )}
            </div>

            {/* Text */}
            <div style={{ padding: "0 0 20px", flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                <span style={{ fontSize: "16px" }}>{step.icon}</span>
                <div>
                  <div style={{ fontSize: "14px", fontWeight: active ? 700 : done ? 600 : 400, color: done ? "#374151" : active ? "#CC0000" : "#9ca3af" }}>
                    {step.label}
                  </div>
                  <div style={{ fontSize: "11px", color: pending ? "#d1d5db" : "#6b7280", fontFamily: "'Tiro Devanagari Hindi', serif" }}>
                    {step.hindi}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}

      <style>{`
        @keyframes stepSpin {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.1); }
        }
      `}</style>
    </div>
  );
}
