"use client";

import { useState } from "react";
import Link from "next/link";
import toast, { Toaster } from "react-hot-toast";

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const FONT = "'Plus Jakarta Sans', sans-serif";
const MONO = "'JetBrains Mono', monospace";
const BORDER = "1.5px solid #e5e9f2";

interface LogEntry {
  id: string;
  time: string;
  incidentId: string;
}

export default function SimulatorPage() {
  // Section 1: Vehicle
  const [vehiclePlate, setVehiclePlate] = useState("DL01-XA-9999");
  const [passengers, setPassengers] = useState(2);

  // Section 2: Sensors
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [gforce, setGforce] = useState(14.7);
  const [speed, setSpeed] = useState(72);
  const [smokePpm, setSmokePpm] = useState(380);
  const [engineTemp, setEngineTemp] = useState(340);
  const [airbagOn, setAirbagOn] = useState(true);

  // GPS
  const [manualGps, setManualGps] = useState(false);
  const [lat, setLat] = useState(19.0048);
  const [lng, setLng] = useState(73.7793);

  // State
  const [loading, setLoading] = useState(false);
  const [successEvent, setSuccessEvent] = useState<string | null>(null);
  const [errorEvent, setErrorEvent] = useState<string | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  // Presets
  const applyPreset = (preset: "LOW" | "HIGH" | "CRITICAL" | "FIRE") => {
    switch (preset) {
      case "LOW":
        setGforce(4); setSpeed(20); setSmokePpm(0); setEngineTemp(80);
        break;
      case "HIGH":
        setGforce(8); setSpeed(50); setSmokePpm(100); setEngineTemp(180);
        break;
      case "CRITICAL":
        setGforce(14.7); setSpeed(72); setSmokePpm(380); setEngineTemp(340);
        break;
      case "FIRE":
        setGforce(12); setSpeed(60); setSmokePpm(480); setEngineTemp(420);
        break;
    }
    toast.success(`${preset} preset applied.`, { style: { background: "#f8f9ff", color: "#4f46e5", border: "1.5px solid #e5e9f2", fontFamily: FONT, fontWeight: 600 } });
  };

  const addLog = (incidentId: string) => {
    setLogs(prev => {
      const newLog = { id: crypto.randomUUID(), time: new Date().toLocaleTimeString("en-IN", { hour12: false }) + "." + String(new Date().getMilliseconds()).padStart(3, "0"), incidentId };
      const updated = [newLog, ...prev];
      return updated.slice(0, 5); // Keep last 5
    });
  };

  const triggerCrash = async () => {
    if (!vehiclePlate) {
      toast.error("Vehicle Plate is required.");
      return;
    }

    setLoading(true);
    setSuccessEvent(null);
    setErrorEvent(null);

    const payload = {
      vehicleId: "SIM-VEHICLE-01",
      vehicleNumber: vehiclePlate,
      gps: { lat, lng },
      gforce: Number(gforce),
      passengers: Number(passengers),
      engineTemp: Number(engineTemp),
      speedAtImpact: Number(speed),
      fireDetected: smokePpm > 200, // Trigger fire risk if smoke > 200
      airbagDeployed: airbagOn,
      triggerType: "MANUAL_SIM",
      district: "Demo District"
    };

    try {
      const response = await fetch(`${API_URL}/api/crash-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to trigger crash event");
      }

      const id = data.incident?.incidentId || data.incident?._id || "INC-UNKNOWN";
      try { sessionStorage.setItem("dispatchai_active_incident", JSON.stringify(data.incident)); } catch { /* ignore */ }
      setSuccessEvent(id);
      addLog(id);

    } catch (err: any) {
      setErrorEvent(err.message || "Network Error");
    } finally {
      setLoading(false);
    }
  };

  // UI Components
  const Label = ({ children }: { children: React.ReactNode }) => (
    <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px", color: "#8a94a6", marginBottom: "6px" }}>
      {children}
    </div>
  );

  const SliderRow = ({ label, value, min, max, unit, onChange }: any) => (
    <div style={{ marginBottom: "16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
        <Label>{label}</Label>
        <div style={{ fontFamily: MONO, fontSize: "14px", fontWeight: 600, color: "#4f46e5" }}>{value}{unit}</div>
      </div>
      <input
        type="range" min={min} max={max} step={label === "G-Force" ? 0.1 : 1}
        value={value} onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%", accentColor: "#4f46e5", cursor: "pointer" }}
      />
    </div>
  );

  const PresetButton = ({ label, colorBg, colorText, colorBorder }: any) => (
    <button
      onClick={() => applyPreset(label)}
      style={{ flex: 1, padding: "8px 0", background: colorBg, color: colorText, border: `1.5px solid ${colorBorder}`, borderRadius: "6px", fontSize: "12px", fontWeight: 700, fontFamily: FONT, cursor: "pointer", transition: "all 0.2s" }}
      onMouseOver={(e) => e.currentTarget.style.transform = "translateY(-1px)"}
      onMouseOut={(e) => e.currentTarget.style.transform = "translateY(0)"}
    >
      {label}
    </button>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#f4f6fb", fontFamily: FONT, color: "#0d1117", padding: "32px 16px" }}>
      <Toaster position="top-right" />
      <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />

      <div style={{ maxWidth: "680px", margin: "0 auto" }}>

        {/* PAGE HEADER */}
        <div style={{ textAlign: "center", marginBottom: "32px" }}>
          <span style={{ display: "inline-block", background: "#f97316", color: "#ffffff", padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: 800, letterSpacing: "1px", marginBottom: "12px" }}>
            DEMO MODE
          </span>
          <h1 style={{ fontSize: "32px", fontWeight: 800, color: "#0d1117", margin: "0 0 8px 0", letterSpacing: "-0.5px" }}>Crash Event Simulator</h1>
          <p style={{ fontSize: "15px", color: "#4a5568", margin: 0, fontWeight: 500 }}>Trigger synthetic crash events to test the full DispatchAI pipeline.</p>
        </div>

        {/* FEEDBACK CARDS */}
        {successEvent && (
          <div style={{ background: "#f0fdf4", border: "1.5px solid #bbf7d0", borderRadius: "10px", padding: "16px 20px", marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 4px 16px rgba(22,163,74,.1)" }}>
            <div>
              <div style={{ fontSize: "14px", fontWeight: 700, color: "#16a34a", marginBottom: "4px" }}>✅ Crash Event Triggered Successfully</div>
              <div style={{ fontSize: "13px", color: "#22c55e", fontWeight: 500 }}>Check dispatch dashboard to see the response.</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontFamily: MONO, fontSize: "16px", fontWeight: 700, color: "#15803d", marginBottom: "6px", background: "#dcfce7", display: "inline-block", padding: "2px 8px", borderRadius: "4px" }}>{successEvent}</div>
              <br />
              <Link href="/dispatch/dashboard" style={{ fontSize: "12px", color: "#16a34a", fontWeight: 700, textDecoration: "underline" }}>View Dashboard →</Link>
            </div>
          </div>
        )}

        {errorEvent && (
          <div style={{ background: "#fef2f2", border: "1.5px solid #fecaca", borderRadius: "10px", padding: "16px 20px", marginBottom: "24px" }}>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#ef4444", marginBottom: "4px" }}>❌ Failed to Trigger Event</div>
            <div style={{ fontSize: "13px", color: "#dc2626", fontWeight: 500, fontFamily: MONO }}>{errorEvent}</div>
          </div>
        )}

        {/* FORM CARD */}
        <div style={{ background: "#ffffff", borderRadius: "10px", border: BORDER, padding: "32px", boxShadow: "0 4px 16px rgba(13,17,27,.08)", marginBottom: "32px" }}>

          {/* Section 1 — Vehicle */}
          <div style={{ marginBottom: "24px", paddingBottom: "24px", borderBottom: BORDER }}>
            <Label>Section 1 — Vehicle Details</Label>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginTop: "12px" }}>
              <div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0d1117", marginBottom: "8px" }}>Vehicle Plate</div>
                <input
                  type="text"
                  value={vehiclePlate}
                  onChange={(e) => setVehiclePlate(e.target.value)}
                  style={{ width: "100%", padding: "10px 14px", border: BORDER, borderRadius: "8px", fontSize: "14px", fontFamily: MONO, fontWeight: 600, outline: "none", color: "#0d1117", background: "#f8f9ff" }}
                />
              </div>
              <div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#0d1117", marginBottom: "8px" }}>PAX Count: {passengers}</div>
                <input
                  type="range" min={1} max={6} step={1}
                  value={passengers} onChange={(e) => setPassengers(Number(e.target.value))}
                  style={{ width: "100%", accentColor: "#4f46e5", height: "40px", cursor: "pointer" }}
                />
              </div>
            </div>
          </div>

          {/* Section 3 — Severity Presets (Moved up for better UX flow) */}
          <div style={{ marginBottom: "24px", paddingBottom: "24px", borderBottom: BORDER }}>
            <Label>Quick Presets</Label>
            <div style={{ display: "flex", gap: "10px", marginTop: "12px" }}>
              <PresetButton label="LOW" colorBg="#f0fdf4" colorText="#16a34a" colorBorder="#bbf7d0" />
              <PresetButton label="HIGH" colorBg="#fff7ed" colorText="#f97316" colorBorder="#fed7aa" />
              <PresetButton label="CRITICAL" colorBg="#fef2f2" colorText="#ef4444" colorBorder="#fecaca" />
              <PresetButton label="FIRE" colorBg="#fef2f2" colorText="#dc2626" colorBorder="#ef4444" />
            </div>
          </div>

          {/* Section 2 — Sensor Overrides */}
          <div style={{ marginBottom: "24px", paddingBottom: "24px", borderBottom: BORDER }}>
            <div
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
              onClick={() => setShowAdvanced(!showAdvanced)}
            >
              <Label>Section 2 — Sensor Overrides</Label>
              <span style={{ fontSize: "12px", fontWeight: 600, color: "#4f46e5", background: "#eef2ff", padding: "4px 10px", borderRadius: "6px" }}>
                {showAdvanced ? "Hide Advanced" : "Show Advanced"}
              </span>
            </div>

            {showAdvanced && (
              <div style={{ marginTop: "20px" }}>
                <SliderRow label="G-Force" value={gforce} min={0} max={25} unit="g" onChange={setGforce} />
                <SliderRow label="Speed at Impact" value={speed} min={0} max={120} unit=" km/h" onChange={setSpeed} />
                <SliderRow label="Smoke PPM" value={smokePpm} min={0} max={500} unit=" ppm" onChange={setSmokePpm} />
                <SliderRow label="Engine Temp" value={engineTemp} min={0} max={500} unit=" °C" onChange={setEngineTemp} />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "16px", padding: "12px", background: "#f8f9ff", borderRadius: "8px", border: BORDER }}>
                  <span style={{ fontSize: "13px", fontWeight: 600, color: "#0d1117" }}>Airbag Deployed</span>
                  <div
                    onClick={() => setAirbagOn(!airbagOn)}
                    style={{ width: "44px", height: "24px", background: airbagOn ? "#4f46e5" : "#cdd4e4", borderRadius: "12px", cursor: "pointer", position: "relative", transition: "all 0.2s" }}
                  >
                    <div style={{ position: "absolute", top: "4px", left: airbagOn ? "24px" : "4px", width: "16px", height: "16px", borderRadius: "50%", background: "#ffffff", transition: "all 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* GPS Info */}
          <div style={{ marginBottom: "32px", padding: "16px", background: "#f8f9ff", borderRadius: "8px", border: BORDER, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <Label>GPS Location Source</Label>
              <div style={{ fontSize: "13px", fontWeight: 600, color: "#0d1117" }}>
                {manualGps ? "Manual Entry" : "Using device GPS (Default Demo)"}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontFamily: MONO, fontSize: "12px", color: "#4a5568", fontWeight: 600 }}>LAT: {lat.toFixed(4)}</div>
              <div style={{ fontFamily: MONO, fontSize: "12px", color: "#4a5568", fontWeight: 600 }}>LNG: {lng.toFixed(4)}</div>
            </div>
          </div>

          {/* TRIGGER BUTTON */}
          <button
            onClick={triggerCrash}
            disabled={loading}
            style={{ width: "100%", padding: "18px", background: loading ? "#eef2ff" : "#4f46e5", color: loading ? "#4f46e5" : "#ffffff", border: loading ? "1.5px solid #4f46e5" : "none", borderRadius: "10px", fontSize: "16px", fontWeight: 800, fontFamily: FONT, cursor: loading ? "not-allowed" : "pointer", boxShadow: loading ? "none" : "0 8px 24px rgba(79,70,229,.25)", transition: "all 0.2s" }}
          >
            {loading ? "Sending to backend..." : "🚨 Trigger Crash Event"}
          </button>
        </div>

        {/* LIVE LOG */}
        <div>
          <Label>Event Log</Label>
          <div style={{ background: "#0d1117", borderRadius: "10px", padding: "16px", minHeight: "150px", border: "1.5px solid #1f2937", boxShadow: "inset 0 2px 10px rgba(0,0,0,0.5)" }}>
            {logs.length === 0 ? (
              <div style={{ color: "#4a5568", fontFamily: MONO, fontSize: "12px", textAlign: "center", marginTop: "40px" }}>Awaiting events...</div>
            ) : (
              logs.map((log) => (
                <div key={log.id} style={{ display: "flex", gap: "12px", marginBottom: "8px", fontFamily: MONO, fontSize: "13px", color: "#16a34a" }}>
                  <span style={{ color: "#4a5568", opacity: 0.8 }}>[{log.time}]</span>
                  <span style={{ color: "#ffffff" }}>CRASH_EVENT_POST</span>
                  <span>{log.incidentId}</span>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
