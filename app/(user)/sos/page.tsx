"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import SOSButton from "@/components/user/SOSButton";
import { useSocket } from "@/hooks/useSocket";
import { useIncident } from "@/hooks/useIncident";

const API = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";
const DEFAULT_GPS = { lat: 19.0048, lng: 73.7793 };
const RETRY_INTERVAL_MS = 5000;

interface SavedProfile {
  vehicleNumber: string;
  bloodGroup: string;
  ownerName: string;
  phone?: string;
  passengers?: number;
  emergencyContactPhone?: string;
}

interface QueuedPayload {
  vehicleNumber: string;
  gps: { lat: number; lng: number };
  gforce: number;
  passengers: number;
  triggerType: string;
  queuedAt: string;
}

function loadProfile(): SavedProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const r = localStorage.getItem("dispatchai_profile");
    return r ? (JSON.parse(r) as SavedProfile) : null;
  } catch { return null; }
}

function saveQueuedPayload(payload: QueuedPayload) {
  try { localStorage.setItem("dispatchai_queued_sos", JSON.stringify(payload)); } catch { /* ignore */ }
}

function loadQueuedPayload(): QueuedPayload | null {
  try {
    const r = localStorage.getItem("dispatchai_queued_sos");
    return r ? JSON.parse(r) : null;
  } catch { return null; }
}

function clearQueuedPayload() {
  try { localStorage.removeItem("dispatchai_queued_sos"); } catch { /* ignore */ }
}

function useGForce() {
  const [gf, setGf] = useState<number | null>(null);
  useEffect(() => {
    if (typeof DeviceMotionEvent === "undefined") return;
    let last = Date.now();
    const h = (e: DeviceMotionEvent) => {
      if (Date.now() - last < 500) return;
      last = Date.now();
      const a = e.accelerationIncludingGravity;
      if (a) {
        const g = Math.sqrt((a.x ?? 0) ** 2 + (a.y ?? 0) ** 2 + (a.z ?? 0) ** 2) / 9.81;
        setGf(parseFloat(g.toFixed(2)));
      }
    };
    window.addEventListener("devicemotion", h);
    return () => window.removeEventListener("devicemotion", h);
  }, []);
  return gf;
}

async function getCurrentGPS(): Promise<{ lat: number; lng: number }> {
  try {
    const pos = await new Promise<GeolocationPosition>((res, rej) =>
      navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000, maximumAge: 0 })
    );
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch {
    // Return last known or default Maharashtra coords
    try {
      const saved = localStorage.getItem("dispatchai_last_gps");
      if (saved) return JSON.parse(saved);
    } catch { /* ignore */ }
    return DEFAULT_GPS;
  }
}

export default function SosPage() {
  const router = useRouter();
  const { isConnected, socket } = useSocket();
  const { setIncident } = useIncident();
  const gforce = useGForce();
  const autoDone = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const [profile, setProfile] = useState<SavedProfile | null>(null);
  const [sending, setSending] = useState(false);
  const [dispatched, setDispatched] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
<<<<<<< HEAD
  const [passengerModalVisible, setPassengerModalVisible] = useState(false);
  const [passengers, setPassengers] = useState(1);
=======
  const [showPassengerModal, setShowPassengerModal] = useState(false);
>>>>>>> 1e582c1 (fix: map tiles, eta countdown, passenger count, simulator api url)

  useEffect(() => { setProfile(loadProfile()); }, []);

  // Check for queued payload on mount and start retrying if found
  useEffect(() => {
    const queued = loadQueuedPayload();
    if (queued) {
      setRetrying(true);
      startRetryLoop(queued);
    }
    return () => { if (retryTimer.current) clearInterval(retryTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save GPS for fallback
  useEffect(() => {
    if (typeof navigator === "undefined") return;
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        try { localStorage.setItem("dispatchai_last_gps", JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })); } catch { /* ignore */ }
      },
      () => { /* silent */ }
    );
  }, []);

  // Auto-trigger on g-force > 8
  useEffect(() => {
    if (gforce !== null && gforce > 8 && !autoDone.current && !sending) {
      autoDone.current = true;
      toast.error("⚠️ Crash detected! Auto-SOS in 10 seconds…", { duration: 10000 });
      const t = setTimeout(() => { if (autoDone.current) doSend("AUTO"); }, 10000);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gforce]);

  const startRetryLoop = useCallback((payload: QueuedPayload) => {
    let attempt = 0;
    retryTimer.current = setInterval(async () => {
      attempt += 1;
      setRetryCount(attempt);
      try {
        const res = await fetch(`${API}/api/crash-event`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data.ok && data.incident) {
          clearQueuedPayload();
          if (retryTimer.current) clearInterval(retryTimer.current);
          setRetrying(false);
          setIncident(data.incident);
          try { sessionStorage.setItem("dispatchai_active_incident", JSON.stringify(data.incident)); } catch { /* ignore */ }
          setDispatched(true);
          toast.success("Emergency services notified. Help is coming.", { duration: 6000 });
          setTimeout(() => router.push("/status"), 2000);
        }
      } catch { /* still offline, continue retrying */ }
    }, RETRY_INTERVAL_MS);
  }, [router, setIncident]);

  const doSend = useCallback(async (triggerType: "MANUAL_SOS" | "AUTO", selectedPassengers?: number) => {
    if (sending || dispatched) return;
    setSending(true);
    setShowPassengerModal(false);

    const gps = await getCurrentGPS();

    const body: QueuedPayload = {
      vehicleNumber: profile?.vehicleNumber || "UNKNOWN",
      gps,
      gforce: triggerType === "MANUAL_SOS" ? 0 : (gforce ?? 0),
<<<<<<< HEAD
      passengers: passengers,
=======
      passengers: selectedPassengers ?? profile?.passengers ?? 1,
>>>>>>> 1e582c1 (fix: map tiles, eta countdown, passenger count, simulator api url)
      triggerType,
      queuedAt: new Date().toISOString(),
    };

    try {
      if (triggerType === "MANUAL_SOS") {
        socket?.emit("manual_sos", body);
      }
      const res = await fetch(`${API}/api/crash-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.ok && data.incident) {
        setIncident(data.incident);
        try { sessionStorage.setItem("dispatchai_active_incident", JSON.stringify(data.incident)); } catch { /* ignore */ }
        setDispatched(true);
        toast.success("Emergency services notified. Help is coming.", { duration: 6000 });
        setTimeout(() => router.push("/status"), 2000);
      } else throw new Error("Bad response");
    } catch {
      // Server unreachable — queue locally and retry every 5s
      saveQueuedPayload(body);
      setRetrying(true);
      setRetryCount(0);
      startRetryLoop(body);
      setSending(false);
      toast.custom(
        () => (
          <div style={{ background: "#fff7ed", border: "1.5px solid #ffaa00", borderRadius: "10px", padding: "12px 16px", fontSize: "13px", color: "#92400e", fontWeight: 600 }}>
            ⚠️ Server unreachable — SOS queued. Retrying every 5 seconds…
          </div>
        ),
        { duration: 10000 }
      );
    }
  }, [profile, gforce, router, setIncident, socket, sending, dispatched, startRetryLoop]);

<<<<<<< HEAD
  const handleTrigger = useCallback(() => {
    // Show passenger picker before sending
    setPassengerModalVisible(true);
  }, []);

  const handlePassengerSelect = useCallback((count: number) => {
    setPassengers(count);
    setPassengerModalVisible(false);
    doSend("MANUAL_SOS");
  }, [doSend]);
=======
  const handleTrigger = useCallback(() => { setShowPassengerModal(true); }, []);
>>>>>>> 1e582c1 (fix: map tiles, eta countdown, passenger count, simulator api url)

  return (
    <div style={{ minHeight: "calc(100dvh - 80px)", backgroundColor: "#f8f9fa", display: "flex", flexDirection: "column", alignItems: "center", padding: "16px 16px 100px", gap: "20px" }}>

      {/* Offline retry banner */}
      {retrying && (
        <div style={{ width: "100%", maxWidth: "420px", backgroundColor: "#fff7ed", border: "1.5px solid #ffaa00", borderRadius: "12px", padding: "12px 16px", display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "#ffaa00", flexShrink: 0, animation: "sos-ping 1.2s ease-in-out infinite" }} />
          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#92400e" }}>SOS Queued — Retrying…</div>
            <div style={{ fontSize: "11px", color: "#b45309", marginTop: "2px" }}>Attempt {retryCount} · connecting to server every 5s</div>
          </div>
        </div>
      )}

      {/* Status bar */}
      <div style={{ width: "100%", maxWidth: "420px", backgroundColor: "#fff", borderRadius: "12px", padding: "10px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: isConnected ? "#00aa55" : "#CC0000" }} />
          <span style={{ fontSize: "14px", fontWeight: 500, color: "#374151" }}>
            {retrying
              ? "Retrying connection…"
              : isConnected
                ? "Connected to DispatchAI"
                : "Offline — Retrying…"}
          </span>
        </div>
        <span style={{ fontSize: "13px", fontFamily: "monospace", color: "#6b7280", fontWeight: 600 }}>
          {profile?.vehicleNumber || "Register vehicle"}
        </span>
      </div>

      {/* Bilingual title */}
      <p style={{ margin: 0, fontSize: "13px", fontWeight: 600, color: "#9ca3af", letterSpacing: "2px", textTransform: "uppercase" }}>
        आपातकालीन सहायता / Emergency
      </p>

      {/* SOS Button */}
      <SOSButton
        onTrigger={handleTrigger}
        disabled={sending || dispatched || retrying}
        vehicleNumber={profile?.vehicleNumber}
      />

      {/* Sensor monitor link */}
      <a
        href="/phone-sensor"
        style={{ textDecoration: "none", color: "#6b7280", fontSize: "14px", textAlign: "center" }}
      >
        📳 Using vehicle sensor unit?{" "}
        <span style={{ color: "#00aa55", fontWeight: 600 }}>Open sensor monitor →</span>
      </a>

      {dispatched && (
        <p style={{ fontSize: "16px", fontWeight: 700, color: "#00aa55", margin: 0 }}>
          ✓ Emergency services notified! Redirecting…
        </p>
      )}

      {/* Passenger count modal */}
      {passengerModalVisible && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", borderRadius: "16px", padding: "28px 24px", width: "90%", maxWidth: "360px", textAlign: "center", boxShadow: "0 16px 48px rgba(0,0,0,0.25)" }}>
            <div style={{ fontSize: "22px", marginBottom: "8px" }}>🚗</div>
            <div style={{ fontSize: "17px", fontWeight: 700, color: "#111827", marginBottom: "4px" }}>How many people need help?</div>
            <div style={{ fontSize: "13px", color: "#6b7280", marginBottom: "20px" }}>कितने लोगों को सहायता चाहिए?</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {[
                { label: "Just Me", sub: "सिर्फ मैं", count: 1 },
                { label: "2 People", sub: "2 लोग", count: 2 },
                { label: "3+ People", sub: "3 या अधिक", count: 3 },
              ].map(opt => (
                <button
                  key={opt.count}
                  onClick={() => handlePassengerSelect(opt.count)}
                  style={{ padding: "14px 16px", background: "#f9fafb", border: "2px solid #e5e7eb", borderRadius: "10px", fontSize: "15px", fontWeight: 600, color: "#111827", cursor: "pointer", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                >
                  <span>{opt.label}</span>
                  <span style={{ fontSize: "12px", color: "#9ca3af" }}>{opt.sub}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setPassengerModalVisible(false)}
              style={{ marginTop: "16px", background: "none", border: "none", color: "#9ca3af", fontSize: "13px", cursor: "pointer" }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Quick Info Cards */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "10px", width: "100%", maxWidth: "420px" }}>
        {[
          { icon: "🏥", top: "Nearest Hospital", bottom: "City Trauma Center — 3.2 km" },
          { icon: "🚓", top: "Nearest Police", bottom: "Talegaon Station — 1.8 km" },
          { icon: "🩸", top: "Blood Group", bottom: profile?.bloodGroup || "Add in Profile" },
        ].map((c) => (
          <div key={c.top} style={{ flex: "1 1 100px", maxWidth: "150px", backgroundColor: "#fff", borderRadius: "12px", padding: "14px 8px", textAlign: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
            <div style={{ fontSize: "24px", marginBottom: "4px" }}>{c.icon}</div>
            <div style={{ fontSize: "11px", color: "#6b7280", marginBottom: "2px" }}>{c.top}</div>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#1a1a1a" }}>{c.bottom}</div>
          </div>
        ))}
      </div>

      {/* Auto-detect card */}
      <div style={{ width: "100%", maxWidth: "420px", backgroundColor: "#fff", borderRadius: "12px", padding: "16px", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: "14px", fontWeight: 600, color: "#374151", marginBottom: "4px" }}>
              🛡️ Auto-Detection{" "}
              <span style={{ backgroundColor: gforce !== null ? "#dcfce7" : "#fee2e2", color: gforce !== null ? "#166534" : "#991b1b", fontSize: "11px", padding: "2px 8px", borderRadius: "9999px", fontWeight: 600 }}>
                {gforce !== null ? "Active" : "Manual SOS available"}
              </span>
            </div>
            <div style={{ fontSize: "13px", color: "#6b7280", fontFamily: "'Tiro Devanagari Hindi', serif" }}>
              {gforce !== null
                ? "आपका वाहन दुर्घटना को स्वतः पहचान लेगा"
                : "Your vehicle unit will auto-detect crashes"}
            </div>
          </div>
          {gforce !== null && (
            <div style={{ textAlign: "center", flexShrink: 0, marginLeft: "12px" }}>
              <div style={{ fontSize: "20px", fontWeight: 700, fontFamily: "monospace", color: gforce > 8 ? "#CC0000" : "#374151" }}>{gforce}g</div>
              <div style={{ fontSize: "10px", color: "#9ca3af" }}>live</div>
            </div>
          )}
        </div>
      </div>

      {/* Call 112 — thumb-reachable dead bottom */}
      <a href="tel:112" style={{ textDecoration: "none", width: "100%", maxWidth: "420px" }}>
        <div style={{ backgroundColor: "#CC0000", borderRadius: "12px", padding: "18px", textAlign: "center", color: "#fff", fontWeight: 700, fontSize: "16px", minHeight: "60px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          📞 Call 112 — National Emergency
        </div>
      </a>

      {/* Passenger Selection Modal */}
      {showPassengerModal && (
        <div style={{ position: "fixed", inset: 0, backgroundColor: "rgba(0,0,0,0.6)", zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ backgroundColor: "#fff", borderRadius: "16px", width: "100%", maxWidth: "340px", padding: "24px", textAlign: "center", boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)", animation: "modalSlideUp 0.3s ease-out" }}>
            <h3 style={{ margin: "0 0 16px 0", fontSize: "18px", color: "#111827", fontWeight: 700 }}>How many people need help?</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {[
                { label: "Just Me", v: 1 },
                { label: "2 People", v: 2 },
                { label: "3+ People", v: 3 }
              ].map(btn => (
                <button
                  key={btn.label}
                  onClick={() => doSend("MANUAL_SOS", btn.v)}
                  style={{
                    padding: "14px",
                    backgroundColor: "#f3f4f6",
                    border: "2px solid #e5e7eb",
                    borderRadius: "8px",
                    color: "#374151",
                    fontSize: "16px",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.2s"
                  }}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setShowPassengerModal(false);
                setSending(false); // Make sure we reset state if they cancel here
              }}
              style={{
                marginTop: "16px",
                padding: "10px",
                backgroundColor: "transparent",
                border: "none",
                color: "#6b7280",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer"
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes sos-ping {
          0%,100% { opacity: 1; transform: scale(1); }
          50%      { opacity: 0.4; transform: scale(0.8); }
        }
        @keyframes modalSlideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
