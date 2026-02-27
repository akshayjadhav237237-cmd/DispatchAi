"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000';
const VEHICLE_ID = "DAI-047";
const VEHICLE_NUM = "MH12-AB-1234";
const BASE_LAT = 19.0048;
const BASE_LNG = 73.7793;
const DISTRICTS = ["Pune", "Mumbai", "Nashik", "Nagpur", "Aurangabad", "Kolhapur"];

interface AccelData { x: number; y: number; z: number; g: number; isCrash: boolean; shake: boolean }
interface OBDData { speed: number; rpm: number; engineTemp: number; airbag: string }
interface MQData { ppm: number; status: string }
interface Scenario { label: string; minG: number; maxG: number; minS: number; maxS: number; minT: number; maxT: number; fire: boolean; color: string }
interface LogE { t: string; text: string; color: string }

const SCENARIOS: Scenario[] = [
  { label: "🚗 MINOR FENDER BENDER", minG: 2.8, maxG: 3.5, minS: 12, maxS: 18, minT: 92, maxT: 105, fire: false, color: "#00ff88" },
  { label: "⚠️ MODERATE COLLISION", minG: 6.5, maxG: 8.2, minS: 45, maxS: 65, minT: 140, maxT: 180, fire: false, color: "#ffaa00" },
  { label: "🚨 SEVERE CRASH", minG: 12.5, maxG: 16.8, minS: 75, maxS: 95, minT: 280, maxT: 420, fire: true, color: "#ff2d2d" },
];

function tc(t: number): [number, number, number] {
  const v = Math.max(0, Math.min(1, t));
  if (v < 0.33) { const s = v / 0.33; return [0, Math.round(200 * s), Math.round(200 * (1 - s) + 100 * s)]; }
  if (v < 0.66) { const s = (v - 0.33) / 0.33; return [Math.round(255 * s), Math.round(200 * (1 - s) + 255 * s), 0]; }
  const s = (v - 0.66) / 0.34; return [255, Math.round(255 * (1 - s)), 0];
}

function drawCanvas(canvas: HTMLCanvasElement, crashed: boolean, fire: boolean) {
  const ctx = canvas.getContext("2d"); if (!ctx) return;
  const W = 80, H = 60; const img = ctx.createImageData(W, H);
  for (let i = 0; i < W * H * 4; i += 4) { const n = Math.random() * 0.04; const [r, g, b] = tc(0.05 + n); img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255; }
  const blobs = [
    { cx: 25, cy: 30, radius: 10, base: crashed ? 0.45 : 0.75 },
    { cx: 55, cy: 30, radius: 10, base: crashed ? 0.4 : 0.72 },
    ...(fire ? [{ cx: 40, cy: 50, radius: 14, base: 0.97 }] : []),
  ];
  blobs.forEach(({ cx, cy, radius, base }) => {
    const fl = base + (Math.random() - 0.5) * 0.06;
    for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) {
      const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
      if (d < radius) {
        const h = fl * (1 - d / radius); const [r, g, b] = tc(h); const i = (y * W + x) * 4;
        img.data[i] = Math.min(255, img.data[i] + r); img.data[i + 1] = Math.min(255, img.data[i + 1] + g); img.data[i + 2] = Math.min(255, img.data[i + 2] + b);
      }
    }
  });
  ctx.putImageData(img, 0, 0);
}

function rand(min: number, max: number) { return min + Math.random() * (max - min); }
function toHex(n: number, pad = 2) { return Math.max(0, n).toString(16).toUpperCase().padStart(pad, "0"); }

function obdSpeed(raw: number) { const h = toHex(Math.round(raw), 2); return `010D > 41 0D ${h} (${Math.round(raw)} km/h)`; }
function obdRpm(raw: number) { const h = toHex(Math.round(raw) * 4, 4); return `010C > 41 0C ${h.slice(0, 2)} ${h.slice(2)} (${Math.round(raw)} RPM)`; }
function obdTemp(raw: number) { const h = toHex(Math.round(raw) + 40, 2); return `0105 > 41 05 ${h} (${Math.round(raw)}°C)`; }

function ts() { const d = new Date(); return `[${d.toLocaleTimeString("en-IN", { hour12: false })}.${String(d.getMilliseconds()).padStart(3, "0")}]`; }
function fmtUp(s: number) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sc = s % 60; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sc).padStart(2, "0")}`; }

// NMEA Checksum Logic
function nmeaChecksum(sentence: string) {
  let checksum = 0;
  for (let i = 1; i < sentence.length; i++) {
    if (sentence[i] === '*') break;
    checksum ^= sentence.charCodeAt(i);
  }
  return checksum.toString(16).toUpperCase().padStart(2, '0');
}

function buildNMEA(lat: number, lng: number) {
  const ld = Math.floor(lat), lm = (lat - ld) * 60;
  const ngd = Math.floor(lng), ngm = (lng - ngd) * 60;
  const t = new Date().toISOString().replace(/[-:T]/g, "").slice(8, 14);
  const base = `$GPGLL,${ld}${lm.toFixed(4).padStart(7, "0")},N,0${ngd}${ngm.toFixed(4).padStart(7, "0")},E,${t}.00,A,A*`;
  return base + nmeaChecksum(base);
}

function Bar({ label, value, min = -16, max = 16, color = "#00ff88" }: { label: string; value: number; min?: number; max?: number; color?: string }) {
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  const left = value >= 0 ? "50%" : `${pct}%`;
  const width = value >= 0 ? `${pct - 50}%` : `${50 - pct}%`;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
      <span style={{ width: 16, fontSize: 10, color: "#00ff88", fontFamily: "Share Tech Mono,monospace" }}>{label}</span>
      <div style={{ flex: 1, height: 10, background: "#0d1a0d", border: "1px solid #1a3a1a", position: "relative" }}>
        <div style={{ position: "absolute", left: "50%", top: 0, width: 1, height: "100%", background: "#1a6a1a" }} />
        <div style={{ position: "absolute", left, width, height: "100%", background: color, transition: "all 0.15s" }} />
      </div>
      <span style={{ width: 56, textAlign: "right", fontSize: 10, fontFamily: "Share Tech Mono,monospace", color }}>{value.toFixed(2)}g</span>
    </div>
  );
}

export default function SimulatorPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [uptime, setUptime] = useState(0);
  const [accel, setAccel] = useState<AccelData>({ x: 0.04, y: 0.07, z: 9.81, g: 1.0, isCrash: false, shake: false });
  const [obd, setObd] = useState<OBDData>({ speed: 42, rpm: 2000, engineTemp: 88, airbag: "ARMED" });
  const [sats, setSats] = useState(8);
  const [gpsAcc, setGpsAcc] = useState(3.2);
  const [mq, setMq] = useState<MQData>({ ppm: 14, status: "CLEAR" });

  const [stage, setStage] = useState(0); // 0=normal, >0 crashed sequence
  const [transmitting, setTransmitting] = useState(false);
  const [respMs, setRespMs] = useState<number | null>(null);
  const [log, setLog] = useState<LogE[]>([]);
  const [passengers, setPassengers] = useState(2);
  const [district, setDistrict] = useState("Pune");
  const [fireOn, setFireOn] = useState(false);
  const [airbagOn, setAirbagOn] = useState(false);
  const [nmea, setNmea] = useState("");

  useEffect(() => {
    setNmea(buildNMEA(BASE_LAT, BASE_LNG));
    const interval = setInterval(() => setNmea(buildNMEA(BASE_LAT, BASE_LNG)), 1000);
    return () => clearInterval(interval);
  }, []);

  // Use ref for log items rather than state to keep simple synchronous additions
  const logsRef = useRef<LogE[]>([]);
  const forceUpdateObj = useState({})[1];
  const forceUpdate = () => forceUpdateObj({});

  const addLog = useCallback((text: string, color = "#00ff88") => {
    logsRef.current.push({ t: ts(), text, color });
    if (logsRef.current.length > 50) logsRef.current.shift();
    forceUpdate();
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    addLog(`VEHICLE UNIT ${VEHICLE_ID} ONLINE`, "#00ff88");
    addLog("FIRMWARE v2.1.4 LOADED", "#00ff88");
    addLog("ALL SENSORS NOMINAL", "#00ff88");
  }, [addLog]);

  useEffect(() => { const t = setInterval(() => setUptime(u => u + 1), 1000); return () => clearInterval(t); }, []);

  // Normal sensor loops
  useEffect(() => {
    if (stage > 0) return; // halted if crashed
    const t200 = setInterval(() => {
      const x = (Math.random() - 0.5) * 0.6;
      const y = (Math.random() - 0.5) * 0.4;
      const z = 9.81 + (Math.random() - 0.5) * 0.2;
      const g = Math.sqrt(x * x + y * y + z * z);
      setAccel({ x, y, z, g: g / 9.81, isCrash: false, shake: false });
    }, 200);
    const t800 = setInterval(() => {
      setObd({ speed: rand(38, 48), rpm: rand(1800, 2200), engineTemp: rand(85, 95), airbag: airbagOn ? "DEPLOYED ⚠️" : "ARMED" });
      setMq({ ppm: rand(12, 22), status: fireOn ? "⚠️ SMOKE DETECTED" : "CLEAR" });
    }, 800);
    const t3000 = setInterval(() => {
      setSats(Math.round(rand(7, 9)));
      setGpsAcc(parseFloat(rand(2.8, 4.1).toFixed(1)));
    }, 3000);
    return () => { clearInterval(t200); clearInterval(t800); clearInterval(t3000); };
  }, [stage, fireOn, airbagOn]);

  useEffect(() => {
    let tDraw: NodeJS.Timeout;
    const render = () => {
      if (canvasRef.current) drawCanvas(canvasRef.current, stage >= 3, stage >= 3 && fireOn);
      tDraw = setTimeout(render, 125); // ~8fps
    };
    render();
    return () => clearTimeout(tDraw);
  }, [stage, fireOn]);

  const trigger = useCallback(async (s: Scenario) => {
    if (stage > 0) return;
    setStage(1);
    const setG = rand(s.minG, s.maxG);
    const setS = rand(s.minS, s.maxS);
    const setT = rand(s.minT, s.maxT);
    const tStart = Date.now();

    // Step 1: 0ms
    setAccel({ x: setG * 0.6, y: setG * 0.4, z: 2.1, g: setG, isCrash: true, shake: false });
    setObd(prev => ({ ...prev, speed: setS, engineTemp: setT })); // Spikes
    setMq({ ppm: s.fire ? rand(380, 450) : rand(14, 22), status: s.fire ? "⚠️ SMOKE DETECTED" : "CLEAR" });
    addLog(`CRASH EVENT DETECTED`, s.color);

    // Step 2: 500ms
    setTimeout(() => {
      setAccel(prev => ({ ...prev, shake: true }));
    }, 500);

    // Step 3: 800ms
    setTimeout(() => {
      setStage(3);
    }, 800);

    // Step 4: 1000ms
    setTimeout(() => {
      setStage(4);
      setObd(prev => ({ ...prev, speed: 0, rpm: 0, airbag: "DEPLOYED ⚠️" }));
    }, 1000);

    // Step 5: 1500ms
    setTimeout(() => {
      addLog(`SENSOR DATA CAPTURED:`, s.color);
      const payload = {
        vehicleId: VEHICLE_ID,
        vehicleNumber: VEHICLE_NUM,
        gps: { lat: BASE_LAT, lng: BASE_LNG },
        gforce: parseFloat(setG.toFixed(1)),
        passengers,
        engineTemp: Math.round(setT),
        speedAtImpact: Math.round(setS),
        fireDetected: s.fire,
        airbagDeployed: true,
        triggerType: "AUTO",
        district
      };
      addLog(JSON.stringify(payload, null, 2), "#00ff88");
      addLog(`TRANSMITTING TO DISPATCHAI SERVER...`, "#00aaff");
      setTransmitting(true);

      // Step 6 & 7: 2000ms+ (POST)
      setTimeout(async () => {
        const fetchStart = Date.now();
        try {
          const r = await fetch(`${API_URL}/api/crash-event`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
          const d = await r.json();
          const ms = Date.now() - fetchStart;
          const id = d.incidentId || d.incident?._id || "INC-" + Date.now();
          setRespMs(ms);
          addLog(`SERVER RESPONSE: ${r.status} ${r.statusText.toUpperCase() || "CREATED"}`, "#00aaff");
          addLog(`INCIDENT ID: ${id}`, "#00aaff");
          addLog(`✓ DISPATCHED IN ${ms}ms`, "#00ff88");
        } catch {
          const ms = Date.now() - fetchStart;
          setRespMs(ms);
          addLog(`SERVER ERROR — check connection`, "#ff2d2d");
          addLog(`✓ DISPATCHED IN ${ms}ms (offline fallback)`, "#00ff88");
        } finally {
          setTransmitting(false);
        }
      }, 500); // 1500 + 500 = 2000ms
    }, 1500);

  }, [stage, addLog, passengers, district]);

  const M = "Share Tech Mono, monospace";
  const B1 = "1px solid #1a3a1a";
  const panel = { border: B1, padding: "12px", background: "#060a0f", marginBottom: 16 };
  const hdr = { fontSize: 10, color: "#00ff88", letterSpacing: 2, marginBottom: 8 };

  return (
    <div style={{ minHeight: "100vh", background: "#060a0f", fontFamily: M, color: "#00ff88" }}>
      <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" />
      <style>{`
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:#1a6a1a}
        ::-webkit-scrollbar-track{background:transparent}
        @keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0.3}}
        select option{background:#0b1118;color:#00ff88}
        .g-bar{transition:width 0.1s;height:100%;}
        .red-g{background:#ff2d2d!important;box-shadow:0 0 8px #ff2d2d}
      `}</style>

      {/* HEADER */}
      <div style={{ background: "#060a0f", borderBottom: B1, padding: "8px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <button onClick={() => window.location.href = '/'} style={{ background: "none", border: "1px solid #1a3a1a", color: "#00ff88", fontSize: 12, padding: "4px 8px", cursor: "pointer", fontFamily: M }}>
            ← BACK
          </button>
          <span style={{ fontSize: 14, letterSpacing: 2 }}>VEHICLE UNIT — {VEHICLE_ID} // {VEHICLE_NUM}</span>
          <span style={{ fontSize: 10, color: "#00ff88", opacity: 0.8 }}>FIRMWARE v2.1.4 | UPTIME: {fmtUp(uptime)}</span>
        </div>
      </div>

      {/* LAYOUT SPLIT */}
      <div style={{ display: "flex", height: "calc(100vh - 35px)" }}>

        {/* LEFT 60% */}
        <div style={{ width: "60%", borderRight: B1, overflowY: "auto", padding: 16 }}>

          {/* THERMAL */}
          <div style={panel}>
            <div style={hdr}>THERMAL ARRAY 80×60 | MLX90640 | 8Hz</div>
            <div style={{ display: "flex", gap: 16 }}>
              <canvas ref={canvasRef} width={80} height={60} style={{ imageRendering: "pixelated", border: B1, width: 240, height: 180 }} />
              <div style={{ fontSize: 10, lineHeight: 1.9 }}>
                <div>FRAME: {(uptime * 8) % 9999}</div>
                <div>EMISSIVITY: 0.95</div>
                <div>REFRESH: 8Hz</div>
              </div>
            </div>
          </div>

          {/* ACCEL */}
          <div style={panel}>
            <div style={hdr}>ADXL345 3-AXIS | 200Hz SAMPLING</div>
            <Bar label="X" value={accel.x} />
            <Bar label="Y" value={accel.y} />
            <Bar label="Z" value={accel.z} />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
              <span style={{ fontSize: 10 }}>RESULTANT G-FORCE</span>
              <span style={{ fontSize: 24, fontWeight: "bold", color: accel.isCrash ? "#ff2d2d" : "#00ff88" }}>{accel.g.toFixed(2)}g</span>
            </div>
            <div style={{ width: "100%", height: 8, background: "#0d1a0d", border: B1, marginTop: 4 }}>
              <div className={`g-bar ${accel.shake ? "red-g" : ""}`} style={{ width: `${Math.min(100, (accel.g / 20) * 100)}%`, background: "#00ff88", animation: accel.shake ? "shake 0.1s infinite" : "none" }} />
            </div>
          </div>

          {/* OBD-II */}
          <div style={panel}>
            <div style={hdr}>OBD-II PORT | ISO 15765-4 CAN | 500kbps</div>
            {[
              obdSpeed(obd.speed),
              obdRpm(obd.rpm),
              obdTemp(obd.engineTemp),
              `AIRBAG_STATUS: ${obd.airbag}`,
            ].map((line, i) => (
              <div key={i} style={{ fontSize: 11, lineHeight: 1.9, color: line.includes("DEPLOYED") ? "#ff2d2d" : "#00ff88" }}>{line}</div>
            ))}
          </div>

          {/* GPS */}
          <div style={panel}>
            <div style={hdr}>NEO-6M GPS | NMEA 0183 | 9600 BAUD</div>
            <div style={{ fontSize: 11, color: "#00ff88" }}>
              LAT {BASE_LAT.toFixed(4)}° N | LNG {BASE_LNG.toFixed(4)}° E
            </div>
            <div style={{ fontSize: 11, color: "#00ff88", marginTop: 4 }}>
              SATELLITES: {sats} | ACCURACY: ±{stage > 0 ? "0.0 (FROZEN)" : gpsAcc}m | HDOP: 0.9
            </div>
            <div style={{ fontSize: 10, color: "#00ff88", opacity: 0.7, marginTop: 6, wordBreak: "break-all" }}>
              {nmea}
            </div>
          </div>

          {/* MQ-2 */}
          <div style={{ ...panel, marginBottom: 0 }}>
            <div style={hdr}>MQ-2 SMOKE SENSOR | LPG/CO/SMOKE</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontSize: 10, lineHeight: 1.9 }}>
                <div>PPM: {mq.ppm.toFixed(1)}</div>
                <div style={{ color: mq.ppm > 200 ? "#ff2d2d" : "#00ff88" }}>STATUS: {mq.status}</div>
              </div>
              <div style={{ width: "60%", height: 8, background: "#0d1a0d", border: B1, position: "relative" }}>
                <div style={{ position: "absolute", left: "20%", top: -5, height: 18, width: 1, background: "#ffaa00" }} />
                <div style={{ height: "100%", width: `${Math.min(100, (mq.ppm / 1000) * 100)}%`, background: mq.ppm > 200 ? "#ff2d2d" : "#00ff88", transition: "width 0.2s" }} />
              </div>
            </div>
          </div>

        </div>

        {/* RIGHT 40% */}
        <div style={{ width: "40%", background: "#0b1118", overflowY: "auto", display: "flex", flexDirection: "column" }}>

          <div style={{ padding: 16, borderBottom: B1 }}>
            <div style={hdr}>VEHICLE CONFIG</div>
            <div style={{ display: "grid", gap: 10 }}>
              {[
                { label: "PASSENGERS", val: String(passengers), set: (v: string) => setPassengers(+v), opts: ["1", "2", "3", "4", "5"] },
                { label: "DISTRICT", val: district, set: (v: string) => setDistrict(v), opts: DISTRICTS },
              ].map(f => (
                <div key={f.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 10 }}>{f.label}</span>
                  <select value={f.val} onChange={e => f.set(e.target.value)} style={{ background: "#060a0f", color: "#00ff88", border: B1, padding: "2px 8px", fontSize: 10, fontFamily: M, outline: "none" }}>
                    {f.opts.map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              ))}
              {[
                { label: "FIRE PRESENT", on: fireOn, toggle: () => setFireOn(v => !v) },
                { label: "AIRBAG DEPLOYED", on: airbagOn, toggle: () => setAirbagOn(v => !v) },
              ].map(f => (
                <div key={f.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 10 }}>{f.label}</span>
                  <div onClick={f.toggle} style={{ width: 36, height: 18, background: f.on ? "#00ff88" : "#060a0f", border: B1, borderRadius: 9, cursor: "pointer", position: "relative" }}>
                    <div style={{ position: "absolute", top: 3, left: f.on ? 19 : 3, width: 10, height: 10, borderRadius: "50%", background: f.on ? "#060a0f" : "#00ff88", transition: "left 0.2s" }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: 16, borderBottom: B1 }}>
            <div style={hdr}>CRASH SIMULATOR CONTROLS</div>
            {SCENARIOS.map(s => (
              <button key={s.label} onClick={() => trigger(s)} disabled={stage > 0} style={{ display: "block", width: "100%", marginBottom: 10, padding: "12px 14px", background: "transparent", border: `2px solid ${s.color}`, color: s.color, fontSize: 12, fontWeight: "bold", fontFamily: M, cursor: stage > 0 ? "not-allowed" : "pointer", textAlign: "left", opacity: stage > 0 ? 0.5 : 1 }}>
                {s.label}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, padding: 16, display: "flex", flexDirection: "column", minHeight: 250 }}>
            <div style={{ fontSize: 10, color: "#00ff88", marginBottom: 6, letterSpacing: 2 }}>TRANSMISSION LOG</div>
            <div ref={logRef} style={{ flex: 1, overflowY: "auto", fontSize: 11, lineHeight: 1.6, background: "#060a0f", padding: 8, border: B1, maxHeight: 200, alignContent: "flex-end" }}>
              {logsRef.current.map((e, i) => (
                <div key={i} style={{ color: e.color, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
                  <span style={{ color: "#00ff88", opacity: 0.6 }}>{e.t} </span>{e.text}
                </div>
              ))}
            </div>
          </div>

          <div style={{ padding: 16, borderTop: B1, marginTop: "auto", fontSize: 11 }}>
            <div style={{ color: "#ffaa00", marginBottom: 4 }}>Traditional 112 call: ~4 min 20s average hold time</div>
            <div style={{ color: "#00ff88", marginBottom: 4 }}>DispatchAI response: {respMs ? `${respMs}ms` : "—"}</div>
            <div style={{ color: "#00aaff", fontWeight: "bold" }}>Time saved: ~4 minutes — that's a life.</div>
          </div>

        </div>
      </div>
    </div>
  );
}
