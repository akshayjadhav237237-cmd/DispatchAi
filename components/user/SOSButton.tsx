"use client";

import { useEffect, useRef, useState } from "react";

interface SOSButtonProps {
  onTrigger: () => void;
  disabled?: boolean;
  vehicleNumber?: string;
}

type BtnState = "idle" | "countdown" | "sending" | "dispatched";

export default function SOSButton({ onTrigger, disabled = false, vehicleNumber }: SOSButtonProps) {
  const [state, setState] = useState<BtnState>("idle");
  const [count, setCount] = useState(3);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  function startCountdown() {
    if (disabled || state !== "idle") return;
    setState("countdown");
    setCount(3);
    navigator.vibrate?.([100, 50, 100]);

    let c = 3;
    intervalRef.current = setInterval(() => {
      c--;
      setCount(c);
      navigator.vibrate?.(80);
      if (c <= 0) {
        clearInterval(intervalRef.current!);
        setState("sending");
        onTrigger();
      }
    }, 1000);
  }

  function cancel() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setState("idle");
    setCount(3);
    navigator.vibrate?.(200);
  }

  // Allow parent to signal dispatched state
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const isDisabled = disabled || state === "sending" || state === "dispatched";
  const btnBg = state === "dispatched" ? "#00aa55" : state === "sending" ? "#990000" : "#CC0000";

  const insideLabel =
    state === "idle" ? "SOS" :
      state === "countdown" ? String(count) :
        state === "sending" ? "···" : "✓";

  const insideSub =
    state === "idle" ? "दबाएं" :
      state === "countdown" ? `Sending in ${count}…` :
        state === "sending" ? "TRANSMITTING..." : "Help Coming!";

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
      {/* Pulse ring + button */}
      <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {state === "idle" && (
          <div
            style={{
              position: "absolute",
              width: "240px",
              height: "240px",
              borderRadius: "50%",
              border: "3px solid #CC0000",
              opacity: 0.3,
              animation: "sosPulseRing 2s ease-out infinite",
              pointerEvents: "none",
            }}
          />
        )}
        <button
          type="button"
          aria-label="Emergency SOS Button"
          onClick={state === "countdown" ? cancel : startCountdown}
          disabled={isDisabled}
          style={{
            width: "200px",
            height: "200px",
            borderRadius: "50%",
            backgroundColor: btnBg,
            border: "none",
            cursor: isDisabled ? "default" : "pointer",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 8px 40px ${btnBg}55`,
            transition: "background-color 0.3s, transform 0.1s",
            transform: state === "sending" ? "scale(0.95)" : "scale(1)",
            WebkitTapHighlightColor: "transparent",
            zIndex: 2,
          }}
        >
          <span
            style={{
              color: "#fff",
              fontSize: state === "countdown" ? "72px" : "48px",
              fontWeight: 700,
              lineHeight: 1,
              fontFamily: "Poppins, sans-serif",
              transition: "font-size 0.2s",
            }}
          >
            {insideLabel}
          </span>
          <span
            style={{
              color: "rgba(255,255,255,0.85)",
              fontSize: "12px",
              marginTop: "6px",
              fontWeight: 500,
              fontFamily: "'Tiro Devanagari Hindi', serif",
            }}
          >
            {insideSub}
          </span>
        </button>
      </div>

      {/* Cancel button during countdown */}
      {state === "countdown" && (
        <button
          type="button"
          onClick={cancel}
          style={{
            padding: "12px 32px",
            backgroundColor: "#fff",
            border: "2px solid #CC0000",
            borderRadius: "9999px",
            color: "#CC0000",
            fontWeight: 700,
            fontSize: "14px",
            fontFamily: "Poppins, sans-serif",
            cursor: "pointer",
            minHeight: "56px",
          }}
        >
          CANCEL
        </button>
      )}

      {vehicleNumber && state === "idle" && (
        <p style={{ fontSize: "12px", color: "#6b7280", margin: 0 }}>
          Vehicle: <strong style={{ color: "#374151", fontFamily: "monospace" }}>{vehicleNumber}</strong>
        </p>
      )}

      <style>{`
        @keyframes sosPulseRing {
          0% { transform: scale(1); opacity: 0.4; }
          70% { transform: scale(1.4); opacity: 0; }
          100% { transform: scale(1.4); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
