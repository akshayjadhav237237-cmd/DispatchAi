"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const API = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";
const DEFAULT_GPS = { lat: 19.0048, lng: 73.7793 };
const DEFAULT_THRESHOLD = 6;
const ROLLING_WINDOW = 5;
const CRASH_CONFIRM_COUNT = 3;

interface SavedProfile {
    vehicleNumber: string;
    ownerName: string;
    bloodGroup?: string;
    phone?: string;
    passengers?: number;
}

type PermState = "idle" | "granted" | "denied";
type AppScreen = "permissions" | "live" | "countdown" | "dispatched";

function loadProfile(): SavedProfile | null {
    if (typeof window === "undefined") return null;
    try {
        const r = localStorage.getItem("dispatchai_profile");
        return r ? (JSON.parse(r) as SavedProfile) : null;
    } catch { return null; }
}

function loadThreshold(): number {
    if (typeof window === "undefined") return DEFAULT_THRESHOLD;
    try {
        const v = localStorage.getItem("dispatchai_sensor_settings");
        return v ? parseFloat(v) : DEFAULT_THRESHOLD;
    } catch { return DEFAULT_THRESHOLD; }
}

function saveThreshold(v: number) {
    try { localStorage.setItem("dispatchai_sensor_settings", String(v)); } catch { /* ignore */ }
}

function gColor(g: number): string {
    if (g >= 8.00) return "#ff2d2d";
    if (g >= 6.00) return "#ff7700";
    if (g >= 2.00) return "#ffaa00";
    return "#00ff88";
}

function gLabel(g: number): string {
    if (g >= 8.00) return "CRASH DETECTED";
    if (g >= 6.00) return "WARNING";
    if (g >= 2.00) return "ALERT";
    return "SAFE";
}

export default function PhoneSensorPage() {
    const router = useRouter();

    // Permissions
    const [gpsPerm, setGpsPerm] = useState<"idle" | "requesting" | "granted" | "unavailable" | "fallback" | "denied">("idle");
    const [motionPerm, setMotionPerm] = useState<"idle" | "requesting" | "granted" | "unavailable" | "denied">("idle");
    const [screen, setScreen] = useState<AppScreen>("permissions");
    const [gpsError, setGpsError] = useState<string | null>(null);
    const [gpsGranted, setGpsGranted] = useState(false);
    const [motionGranted, setMotionGranted] = useState(false);

    // Display state for interval
    const [displayGforce, setDisplayGforce] = useState(0);

    // Sensor data
    const [gforce, setGforce] = useState(0);
    const [gps, setGps] = useState(DEFAULT_GPS);
    const [gpsAccuracy, setGpsAccuracy] = useState<number | null>(null);
    const [gpsLocked, setGpsLocked] = useState(false);

    // Crash state
    const [countdown, setCountdown] = useState(10);
    const [cancelledMsg, setCancelledMsg] = useState("");
    const [peakGforce, setPeakGforce] = useState(0);
    const [incidentId, setIncidentId] = useState("");
    const [dispatchTime, setDispatchTime] = useState(0);
    const [navCountdown, setNavCountdown] = useState(3);
    const [shouldRedirect, setShouldRedirect] = useState(false);

    // Settings
    const [threshold, setThreshold] = useState(DEFAULT_THRESHOLD);
    const [demoMode, setDemoMode] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [pendingThreshold, setPendingThreshold] = useState(DEFAULT_THRESHOLD);
    const [passengers, setPassengers] = useState(1);

    // Profile
    const [profile, setProfile] = useState<SavedProfile | null>(null);

    // Refs to avoid stale closures
    const rollingBuf = useRef<number[]>([]);
    const peakRef = useRef(0);
    const screenRef = useRef<AppScreen>("permissions");
    const thresholdRef = useRef(DEFAULT_THRESHOLD);
    const gpsRef = useRef(DEFAULT_GPS);
    const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);
    const navTimerRef = useRef<NodeJS.Timeout | null>(null);
    const watchIdRef = useRef<number | null>(null);
    const crashTriggeredRef = useRef(false);

    useEffect(() => {
        setProfile(loadProfile());
        const t = loadThreshold();
        setThreshold(t);
        setPendingThreshold(t);
        thresholdRef.current = t;
    }, []);

    // Keep refs in sync
    useEffect(() => { screenRef.current = screen; }, [screen]);
    useEffect(() => {
        thresholdRef.current = demoMode ? 2.5 : threshold;
    }, [threshold, demoMode]);
    useEffect(() => { gpsRef.current = gps; }, [gps]);

    // Refs
    const currentGforceRef = useRef(0);

    // Start motion listener inside useEffect when live
    useEffect(() => {
        if (!motionGranted) return;

        const handleMotion = (event: DeviceMotionEvent) => {
            const acc = event.accelerationIncludingGravity;
            if (!acc || acc.x === null) return;

            const x = acc.x || 0;
            const y = acc.y || 0;
            const z = acc.z || 0;
            const total = Math.sqrt(x * x + y * y + z * z);
            const g = Math.max(0, total - 9.8);

            console.log('motion g:', g.toFixed(2));
            currentGforceRef.current = parseFloat(g.toFixed(2));

            // rolling buffer logic (kept for crash detection logic while display updates separately)
            rollingBuf.current = [...rollingBuf.current.slice(-(ROLLING_WINDOW - 1)), parseFloat(g.toFixed(2))];
            const currentPeak = Math.max(...rollingBuf.current);
            if (currentPeak > peakRef.current) {
                peakRef.current = currentPeak;
                setPeakGforce(currentPeak);
            }

            const thr = thresholdRef.current;
            const aboveCount = rollingBuf.current.filter(v => v >= thr).length;

            if (
                aboveCount >= CRASH_CONFIRM_COUNT &&
                screenRef.current === "live" &&
                !crashTriggeredRef.current
            ) {
                crashTriggeredRef.current = true;
                if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
                setCountdown(5);
                setScreen("countdown");
                screenRef.current = "countdown";
            }
        };

        window.addEventListener("devicemotion", handleMotion, true);
        return () => window.removeEventListener("devicemotion", handleMotion, true);
    }, [motionGranted]);

    // Separate interval just for display updates (not in event handler)
    useEffect(() => {
        if (!motionGranted) return;
        const interval = setInterval(() => {
            setDisplayGforce(currentGforceRef.current);
            setGforce(currentGforceRef.current); // Syncs UI color logic
        }, 200);
        return () => clearInterval(interval);
    }, [motionGranted]);



    // Cleanup on unmount
    useEffect(() => () => {
        if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
        if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
        if (navTimerRef.current) clearInterval(navTimerRef.current);
    }, []);

    // GPS permission
    const requestGps = useCallback(() => {
        if (!navigator.geolocation) {
            setGpsPerm('unavailable');
            setGps({ lat: 19.0048, lng: 73.7793 });
            setGpsGranted(true);
            return;
        }

        setGpsPerm('requesting');

        navigator.geolocation.getCurrentPosition(
            (position) => {
                setGps({ lat: position.coords.latitude, lng: position.coords.longitude });
                setGpsAccuracy(position.coords.accuracy);
                setGpsPerm('granted');
                setGpsGranted(true);
            },
            (error) => {
                console.error('GPS error code:', error.code, 'message:', error.message);
                // ANY error including code 0 — use default coords and continue
                setGps({ lat: 19.0048, lng: 73.7793 });
                setGpsPerm('fallback');
                setGpsError(error.message);
                setGpsGranted(true); // still allow proceeding
            },
            {
                enableHighAccuracy: false, // set to FALSE for HTTP (true causes code 0 on HTTP)
                timeout: 8000,
                maximumAge: 60000
            }
        );
    }, []);

    // Motion permission (iOS 13+ needs user gesture)
    const requestMotion = useCallback(() => {
        if (typeof DeviceMotionEvent === 'undefined') {
            setMotionPerm('unavailable');
            setMotionGranted(true); // allow proceeding without motion
            return;
        }

        if (typeof (DeviceMotionEvent as any).requestPermission === 'function') {
            // iOS only
            (DeviceMotionEvent as any).requestPermission()
                .then((state: string) => {
                    if (state === 'granted') {
                        setMotionGranted(true);
                        setMotionPerm('granted');
                    } else {
                        setMotionPerm('denied');
                    }
                })
                .catch(() => {
                    setMotionPerm('denied');
                });
        } else {
            // Android — no permission needed, just start listening
            setMotionGranted(true);
            setMotionPerm('granted');
        }
    }, []);

    // Countdown logic
    useEffect(() => {
        if (screen !== "countdown") return;
        countdownTimerRef.current = setInterval(() => {
            setCountdown(prev => {
                if (prev <= 1) {
                    clearInterval(countdownTimerRef.current!);
                    submitCrash();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => { if (countdownTimerRef.current) clearInterval(countdownTimerRef.current); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [screen]);

    const cancelCrash = useCallback(() => {
        if (countdownTimerRef.current) clearInterval(countdownTimerRef.current);
        crashTriggeredRef.current = false;
        peakRef.current = 0;
        setPeakGforce(0);
        rollingBuf.current = [];
        setScreen("live");
        setCancelledMsg("Cancelled — stay safe");
        setTimeout(() => setCancelledMsg(""), 3000);
    }, []);

    const submitCrash = useCallback(async () => {
        const t0 = Date.now();
        const currentGps = gpsRef.current;
        const payload = {
            vehicleNumber: profile?.vehicleNumber || "UNKNOWN",
            gps: currentGps,
            gforce: peakRef.current,
            passengers: passengers,
            engineTemp: 0,
            speedAtImpact: 0,
            triggerType: "PHONE_SENSOR",
        };
        try {
            const res = await fetch(`${API}/api/crash-event`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            const id = data.incident?.incidentId || data.incident?._id || "INC-" + Date.now();
            setIncidentId(id);
            try { sessionStorage.setItem("dispatchai_active_incident", JSON.stringify(data.incident || { incidentId: id })); } catch { /* ignore */ }
            setDispatchTime(Date.now() - t0);
            // Save for status page recovery across navigation
            try {
                localStorage.setItem("dispatchai_active_incident_id", id);
                localStorage.setItem("dispatchai_last_gps", JSON.stringify(currentGps));
            } catch { /* ignore */ }
        } catch {
            setIncidentId("INC-" + Date.now());
            setDispatchTime(Date.now() - t0);
        }
        setScreen("dispatched");

        // Navigation countdown — do NOT call router.push inside setState updater
        // Use a counter that decrements, and a separate useEffect handles the actual push
        setNavCountdown(3);
        let count = 3;
        navTimerRef.current = setInterval(() => {
            count -= 1;
            setNavCountdown(count);
            if (count <= 0) {
                clearInterval(navTimerRef.current!);
                setShouldRedirect(true);
            }
        }, 1000);
    }, [profile]);

    const saveSettings = useCallback(() => {
        const t = demoMode ? 2.5 : pendingThreshold;
        setThreshold(pendingThreshold);
        thresholdRef.current = t;
        saveThreshold(pendingThreshold);
        setSettingsOpen(false);
    }, [pendingThreshold, demoMode]);

    // Navigate AFTER render — never call router.push inside a state updater
    useEffect(() => {
        if (!shouldRedirect) return;
        const t = setTimeout(() => router.push(`/status?id=${incidentId}`), 0);
        return () => clearTimeout(t);
    }, [shouldRedirect, router, incidentId]);

    const M = "Share Tech Mono, monospace";
    const effectiveThreshold = demoMode ? 2.5 : threshold;
    const col = gColor(gforce);
    const label = gLabel(gforce);
    const gPct = Math.min(100, (gforce / effectiveThreshold) * 100);

    // ──────────────────────────────────────────────────────────────────
    // PERMISSION SCREEN
    // ──────────────────────────────────────────────────────────────────
    if (screen === "permissions") {
        return (
            <div style={{ minHeight: "100dvh", background: "#060a0f", fontFamily: M, color: "#00ff88", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, gap: 24 }}>
                <style>{`*{box-sizing:border-box} @keyframes blink{0%,100%{opacity:1}50%{opacity:0.3}}`}</style>
                <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" />

                {/* Back */}
                <button onClick={() => router.push("/user/sos")} style={{ position: "absolute", top: 16, left: 16, background: "none", border: "1px solid #1a3a1a", color: "#00ff88", fontSize: 12, padding: "6px 12px", cursor: "pointer", fontFamily: M }}>
                    ← BACK
                </button>

                <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 11, color: "#00ff88", letterSpacing: 3, marginBottom: 8, opacity: 0.8 }}>DISPATCHAI</div>
                    <div style={{ fontSize: 20, letterSpacing: 2, marginBottom: 4 }}>PHONE SENSOR UNIT</div>
                    <div style={{ fontSize: 10, color: "#00ff88", opacity: 0.6, letterSpacing: 1 }}>Real-time crash detection via hardware sensors</div>
                </div>

                <div style={{ width: "100%", maxWidth: 340, display: "flex", flexDirection: "column", gap: 16 }}>
                    {/* GPS */}
                    <div style={{ border: `1px solid ${gpsPerm === "granted" ? "#00ff88" : gpsPerm === "fallback" ? "#ffaa00" : gpsPerm === "denied" ? "#ff2d2d" : "#1a3a1a"}`, padding: 16, background: "#0b1118" }}>
                        <div style={{ fontSize: 10, color: "#00ff88", opacity: 0.8, marginBottom: 8, letterSpacing: 2 }}>📍 GPS SENSOR</div>
                        {gpsPerm === "requesting" && <div style={{ color: "#00aaff", fontSize: 11, marginBottom: 8 }}>📍 Getting location...</div>}
                        {gpsPerm === "granted" && <div style={{ color: "#00ff88", fontSize: 11, marginBottom: 8 }}>📍 GPS locked ✅ {gps.lat.toFixed(4)}°N, {gps.lng.toFixed(4)}°E</div>}
                        {gpsPerm === "fallback" && <div style={{ color: "#ffaa00", fontSize: 11, marginBottom: 8 }}>📍 Using default location (Talegaon, MH) ⚠️</div>}
                        {gpsPerm === "unavailable" && <div style={{ color: "#ffaa00", fontSize: 11, marginBottom: 8 }}>📍 GPS not available — using default location</div>}
                        {gpsPerm === "denied" && <div style={{ color: "#ff2d2d", fontSize: 11, marginBottom: 8 }}>✗ DENIED — Enable in Settings → Privacy → Location</div>}
                        {gpsPerm === "idle" && (
                            <button
                                onClick={requestGps}
                                style={{ width: "100%", padding: "10px 0", background: "#060a0f", border: "1px solid #1a3a1a", color: "#00ff88", fontSize: 12, fontFamily: M, cursor: "pointer", letterSpacing: 1 }}
                            >
                                📍 Allow GPS
                            </button>
                        )}
                    </div>

                    {/* Motion */}
                    <div style={{ border: `1px solid ${motionPerm === "granted" ? "#00ff88" : motionPerm === "unavailable" ? "#ffaa00" : motionPerm === "denied" ? "#ff2d2d" : "#1a3a1a"}`, padding: 16, background: "#0b1118" }}>
                        <div style={{ fontSize: 10, color: "#00ff88", opacity: 0.8, marginBottom: 8, letterSpacing: 2 }}>📳 ACCELEROMETER SENSOR</div>
                        {motionPerm === "granted" && <div style={{ color: "#00ff88", fontSize: 11, marginBottom: 8 }}>✓ ACCESS GRANTED</div>}
                        {motionPerm === "unavailable" && <div style={{ color: "#ffaa00", fontSize: 11, marginBottom: 8 }}>⚠️ Motion sensor not detected — try on Android Chrome</div>}
                        {motionPerm === "denied" && (
                            <div style={{ color: "#ff2d2d", fontSize: 11, marginBottom: 8, lineHeight: 1.5 }}>
                                ✗ DENIED<br />
                                iOS: Settings → Safari → Motion & Orientation Access → ON<br />
                                Android: Allow motion permissions in browser settings
                            </div>
                        )}
                        {motionPerm === "idle" && (
                            <button
                                onClick={requestMotion}
                                style={{ width: "100%", padding: "10px 0", background: "#060a0f", border: "1px solid #1a3a1a", color: "#00ff88", fontSize: 12, fontFamily: M, cursor: "pointer", letterSpacing: 1 }}
                            >
                                📳 Allow Motion
                            </button>
                        )}
                    </div>
                    {gpsGranted && motionGranted && (
                        <button
                            onClick={() => setScreen("live")}
                            style={{ width: "100%", padding: "14px 0", background: "#00ff88", color: "#060a0f", fontWeight: "bold", border: "none", fontSize: 14, fontFamily: M, cursor: "pointer", letterSpacing: 1 }}
                        >
                            START MONITORING
                        </button>
                    )}
                </div>

                <div style={{ position: "absolute", bottom: 16, width: "100%", textAlign: "center", fontSize: 9, color: "var(--text-dim, #666)", letterSpacing: 1 }}>
                    Traditional 112: ~4 min hold | DispatchAI: 0.2s detection
                </div>
            </div>
        );
    }

    // ──────────────────────────────────────────────────────────────────
    // COUNTDOWN SCREEN
    // ──────────────────────────────────────────────────────────────────
    if (screen === "countdown") {
        return (
            <div style={{ minHeight: "100dvh", background: "#ff2d2d", fontFamily: M, color: "#060a0f", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 24, position: "relative", overflow: "hidden" }}>
                <style>{`
          *{box-sizing:border-box}
          @keyframes flashRed{0%,100%{background:#ff2d2d}50%{background:#cc0000}}
          @keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}80%{transform:translateX(8px)}}
          body{animation:flashRed 0.5s infinite}
        `}</style>
                <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" />

                <div style={{ fontSize: 16, letterSpacing: 4, fontWeight: "bold" }}>⚠ CRASH DETECTED</div>

                <div style={{ fontSize: 12, letterSpacing: 2, background: "rgba(0,0,0,0.2)", padding: "4px 12px" }}>PEAK: {peakGforce.toFixed(2)}g</div>

                <div style={{ fontSize: 120, fontWeight: "bold", color: "#060a0f", animation: "shake 0.3s infinite", lineHeight: 1 }}>
                    {countdown}
                </div>

                <div style={{ fontSize: 14, letterSpacing: 2, fontWeight: "bold" }}>
                    {countdown === 0 ? "TRANSMITTING..." : `SENDING IN ${countdown}...`}
                </div>

                <button
                    onClick={cancelCrash}
                    style={{ marginTop: 20, minHeight: 80, padding: "0 48px", background: "#060a0f", border: "none", color: "#ff2d2d", fontSize: 24, fontWeight: "bold", fontFamily: M, cursor: "pointer", letterSpacing: 2, minWidth: 280, borderRadius: 8, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" }}
                >
                    TAP TO CANCEL
                </button>

                <div style={{ position: "absolute", bottom: 24, fontSize: 10, textAlign: "center", letterSpacing: 1, fontWeight: "bold" }}>
                    GPS: {gpsRef.current.lat.toFixed(4)}°N {gpsRef.current.lng.toFixed(4)}°E
                </div>
            </div>
        );
    }

    // ──────────────────────────────────────────────────────────────────
    // DISPATCHED SCREEN
    // ──────────────────────────────────────────────────────────────────
    if (screen === "dispatched") {
        return (
            <div style={{ minHeight: "100dvh", background: "#00ff88", fontFamily: M, color: "#060a0f", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: 24 }}>
                <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" />
                <div style={{ fontSize: 48 }}>✅</div>
                <div style={{ fontSize: 32, letterSpacing: 2, fontWeight: "bold", textAlign: "center" }}>HELP DISPATCHED</div>

                <div style={{ background: "rgba(0,0,0,0.1)", padding: "16px 32px", borderRadius: 8, textAlign: "center", width: "100%", maxWidth: 400 }}>
                    <div style={{ fontSize: 12, marginBottom: 8, fontWeight: "bold" }}>INCIDENT ID</div>
                    <div style={{ fontSize: 16, wordBreak: "break-all", fontWeight: "bold" }}>{incidentId}</div>
                </div>

                <div style={{ fontSize: 14, fontWeight: "bold", animation: "blink 1s infinite" }}>
                    Redirecting to status page in {navCountdown}...
                </div>
                <style>{`@keyframes blink{0%,100%{opacity:1}50%{opacity:0.3}}`}</style>
            </div>
        );
    }

    // ──────────────────────────────────────────────────────────────────
    // LIVE SENSOR SCREEN
    // ──────────────────────────────────────────────────────────────────
    return (
        <div style={{ minHeight: "100dvh", background: "#060a0f", fontFamily: M, color: "#00ff88", display: "flex", flexDirection: "column", position: "relative", overflow: "hidden" }}>
            <link href="https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap" rel="stylesheet" />
            <style>{`
        *{box-sizing:border-box}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:0.3}}
        @keyframes pulse-green{0%{box-shadow:0 0 0 0 rgba(0,255,136,0.6)}70%{box-shadow:0 0 0 8px rgba(0,255,136,0)}100%{box-shadow:0 0 0 0 rgba(0,255,136,0)}}
        @keyframes pulse-amber{0%{box-shadow:0 0 0 0 rgba(255,170,0,0.6)}70%{box-shadow:0 0 0 8px rgba(255,170,0,0)}100%{box-shadow:0 0 0 0 rgba(255,170,0,0)}}
        input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:4px;background:#0b1118;outline:none;border-radius:0;border:1px solid #1a3a1a;}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:16px;height:16px;background:#00ff88;cursor:pointer;border-radius:0}
      `}</style>

            {/* ── TOP BAR ── */}
            <div style={{ background: "#0b1118", borderBottom: "1px solid #1a3a1a", padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
                <button onClick={() => router.push("/user/sos")} style={{ background: "none", border: "none", color: "#00ff88", fontSize: 20, cursor: "pointer", fontFamily: M, padding: 0 }}>
                    ←
                </button>
                <div style={{ textAlign: "center" }}>
                    {profile ? (
                        <>
                            <div style={{ fontSize: 12, color: "#00ff88", letterSpacing: 2, fontWeight: "bold" }}>{profile.vehicleNumber}</div>
                            <div style={{ fontSize: 10, color: "#00ff88", opacity: 0.7, letterSpacing: 1 }}>{profile.ownerName}</div>
                        </>
                    ) : (
                        <div style={{ fontSize: 10, color: "#ffaa00", letterSpacing: 1, backgroundColor: "#332200", padding: "4px 8px", borderRadius: 4, cursor: "pointer" }} onClick={() => router.push("/user/profile")}>
                            ⚠️ Register vehicle for full protection
                        </div>
                    )}
                </div>
                <button
                    onClick={() => setSettingsOpen(true)}
                    style={{ background: "none", border: "none", color: "#00ff88", fontSize: 20, cursor: "pointer", fontFamily: M, padding: 0 }}
                >
                    ⚙️
                </button>
            </div>

            {/* Demo mode banner */}
            {demoMode && (
                <div style={{ background: "#ffaa00", padding: "6px 16px", textAlign: "center", fontSize: 11, color: "#060a0f", letterSpacing: 1, fontWeight: "bold" }}>
                    ⚠️ DEMO MODE — Threshold: 2.5g
                </div>
            )}

            {/* ── MAIN CONTENT ── */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, gap: 32 }}>

                {demoMode && (
                    <button
                        onClick={() => {
                            if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
                            setCountdown(5);
                            setScreen("countdown");
                            screenRef.current = "countdown";
                        }}
                        style={{ background: "#ff2d2d", color: "#060a0f", fontSize: 18, fontWeight: "bold", padding: "16px 32px", border: "none", cursor: "pointer", fontFamily: M, letterSpacing: 2, borderRadius: 8, boxShadow: "0 8px 32px rgba(255,45,45,0.4)" }}
                    >
                        MANUAL CRASH TRIGGER
                    </button>
                )}

                {/* Cancelled message */}
                {cancelledMsg && (
                    <div style={{ position: "absolute", top: (demoMode ? 100 : 80), background: "#0b1118", border: "1px solid #00ff88", padding: "8px 20px", fontSize: 11, color: "#00ff88", letterSpacing: 1 }}>
                        {cancelledMsg}
                    </div>
                )}

                {/* ── GIANT G-FORCE ── */}
                <div style={{ textAlign: "center" }}>
                    <div style={{ fontSize: 120, fontWeight: "bold", color: col, lineHeight: 1, transition: "color 0.15s", textShadow: `0 0 40px ${col}33` }}>
                        {gforce.toFixed(2)}
                    </div>
                    <div style={{ fontSize: 14, color: "#00ff88", opacity: 0.6, letterSpacing: 2, marginTop: 4 }}>g-force</div>
                    <div style={{
                        fontSize: 18,
                        color: col,
                        letterSpacing: 4,
                        marginTop: 12,
                        fontWeight: "bold",
                        animation: col === "#ff2d2d" ? "blink 0.3s infinite" : "none",
                    }}>
                        {label}
                    </div>
                </div>

                {/* ── THRESHOLD BAR ── */}
                <div style={{ width: "100%", maxWidth: 320 }}>
                    <div style={{ width: "100%", height: 16, background: "#0b1118", border: "1px solid #1a3a1a", position: "relative" }}>
                        <div style={{ height: "100%", width: `${gPct}%`, background: col, transition: "width 0.1s, background 0.15s" }} />
                        {/* Trigger line */}
                        <div style={{ position: "absolute", top: -4, left: `${Math.min(100, (effectiveThreshold / effectiveThreshold) * 100)}%`, transform: "translateX(-50%)", width: 2, height: 24, background: "#ffaa00" }}>
                            <div style={{ position: "absolute", bottom: -14, left: "50%", transform: "translateX(-50%)", fontSize: 10, color: "#ffaa00", whiteSpace: "nowrap" }}>TRIGGER {effectiveThreshold}g</div>
                        </div>
                    </div>
                </div>

                {/* ── PASSENGER SELECTOR ── */}
                <div style={{ width: "100%", maxWidth: 320 }}>
                    <div style={{ fontSize: 10, color: "#00ff88", opacity: 0.7, letterSpacing: 2, marginBottom: 10, textAlign: "center" }}>HOW MANY PEOPLE IN THE CAR?</div>
                    <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                        {[1, 2, 3, 4, 5].map(n => (
                            <button
                                key={n}
                                onClick={() => setPassengers(n)}
                                style={{
                                    width: 44, height: 44,
                                    background: passengers === n ? "#00ff88" : "#0b1118",
                                    color: passengers === n ? "#060a0f" : "#00ff88",
                                    border: `1px solid ${passengers === n ? "#00ff88" : "#1a3a1a"}`,
                                    fontSize: 16, fontWeight: "bold", fontFamily: M,
                                    cursor: "pointer",
                                }}
                            >
                                {n}
                            </button>
                        ))}
                    </div>
                </div>

                {/* ── GPS ── */}
                <div style={{ width: "100%", maxWidth: 320, marginTop: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: 8 }}>
                        <div style={{
                            width: 10, height: 10, borderRadius: "50%",
                            background: gpsLocked ? "#00ff88" : "#ffaa00",
                            animation: gpsLocked ? "pulse-green 2s infinite" : "pulse-amber 1s infinite",
                        }} />
                        <div style={{ fontSize: 12, color: "#00ff88", opacity: gpsLocked ? 1 : 0.6 }}>
                            LAT {gps.lat.toFixed(4)}° N | LNG {gps.lng.toFixed(4)}° E
                        </div>
                    </div>
                    <div style={{ textAlign: "center", fontSize: 10, color: "#00ff88", opacity: 0.5 }}>
                        {gpsAccuracy ? `Accuracy: ±${Math.round(gpsAccuracy)}m` : "Searching..."}
                    </div>
                </div>

                {/* ── PASSENGER SELECTOR ── */}
                <div style={{ width: "100%", maxWidth: 320, marginTop: 16 }}>
                    <div style={{ fontSize: 12, color: "#00ff88", opacity: 0.8, letterSpacing: 2, marginBottom: 8, textAlign: "center" }}>
                        HOW MANY PEOPLE IN CAR?
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        {[1, 2, 3, 4, 5].map(num => (
                            <button
                                key={num}
                                onClick={() => setPassengers(num)}
                                style={{
                                    flex: 1,
                                    padding: "10px 0",
                                    background: passengers === num ? "#00ff88" : "#0b1118",
                                    color: passengers === num ? "#060a0f" : "#00ff88",
                                    border: `1px solid ${passengers === num ? "#00ff88" : "#1a3a1a"}`,
                                    fontSize: 16,
                                    fontWeight: "bold",
                                    fontFamily: M,
                                    cursor: "pointer",
                                    borderRadius: 4,
                                    transition: "all 0.2s"
                                }}
                            >
                                {num}
                            </button>
                        ))}
                    </div>
                </div>

            </div>

            {/* ── BOTTOM STRIP ── */}
            <div style={{ background: "#060a0f", padding: "12px", textAlign: "center", borderTop: "1px solid #1a3a1a" }}>
                <div style={{ fontSize: 10, color: "var(--text-dim, #666)", letterSpacing: 1 }}>
                    Traditional 112: ~4 min hold | DispatchAI: 0.2s detection
                </div>
            </div>

            {/* ── SETTINGS PANEL ── */}
            {settingsOpen && (
                <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)", zIndex: 100, display: "flex", alignItems: "flex-end" }}>
                    <div style={{ width: "100%", background: "#0b1118", borderTop: "2px solid #1a3a1a", padding: 24, paddingBottom: 40, animation: "slideUp 0.3s ease-out" }}>
                        <style>{`@keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}`}</style>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                            <div style={{ fontSize: 14, letterSpacing: 2, color: "#00ff88", fontWeight: "bold" }}>SENSOR SETTINGS</div>
                            <button onClick={() => setSettingsOpen(false)} style={{ background: "none", border: "none", color: "#00ff88", fontSize: 24, cursor: "pointer", fontFamily: M }}>✕</button>
                        </div>

                        {/* Threshold slider */}
                        <div style={{ marginBottom: 32 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#00ff88", marginBottom: 12, letterSpacing: 1 }}>
                                <span>CRASH THRESHOLD</span>
                                <span style={{ fontWeight: "bold" }}>Trigger at {pendingThreshold}g</span>
                            </div>
                            <input
                                type="range"
                                min={4}
                                max={12}
                                step={0.5}
                                value={pendingThreshold}
                                onChange={e => setPendingThreshold(parseFloat(e.target.value))}
                                disabled={demoMode}
                                style={{ opacity: demoMode ? 0.4 : 1 }}
                            />
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#00ff88", opacity: 0.6, marginTop: 8 }}>
                                <span>4g (sensitive)</span>
                                <span>12g (high impact)</span>
                            </div>
                        </div>

                        {/* Demo mode toggle */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32, background: "#060a0f", padding: 16, border: "1px solid #1a3a1a" }}>
                            <div>
                                <div style={{ fontSize: 12, color: "#ffaa00", letterSpacing: 1, marginBottom: 4, fontWeight: "bold" }}>DEMO MODE</div>
                                <div style={{ fontSize: 10, color: "#00ff88", opacity: 0.8, letterSpacing: 1 }}>Forces threshold to 2.5g</div>
                            </div>
                            <div
                                onClick={() => setDemoMode(v => !v)}
                                style={{ width: 48, height: 24, background: demoMode ? "#ffaa00" : "#0b1118", border: `1px solid ${demoMode ? "#ffaa00" : "#1a3a1a"}`, borderRadius: 12, cursor: "pointer", position: "relative", flexShrink: 0 }}
                            >
                                <div style={{ position: "absolute", top: 3, left: demoMode ? 26 : 3, width: 16, height: 16, borderRadius: "50%", background: demoMode ? "#060a0f" : "#00ff88", transition: "left 0.2s" }} />
                            </div>
                        </div>

                        <button
                            onClick={saveSettings}
                            style={{ width: "100%", padding: 16, background: "#00ff88", border: "none", color: "#060a0f", fontSize: 14, fontWeight: "bold", fontFamily: M, cursor: "pointer", letterSpacing: 2 }}
                        >
                            SAVE SETTINGS
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
