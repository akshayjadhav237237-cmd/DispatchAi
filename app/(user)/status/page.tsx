"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import StatusTracker from "@/components/user/StatusTracker";
import { useSocket } from "@/hooks/useSocket";
import { useIncident, type LiveIncident, type DispatchedUnit } from "@/hooks/useIncident";

const UNIT_ICONS: Record<string, string> = {
  AMBULANCE: "🚑",
  POLICE: "🚓",
  FIRE: "🚒",
  AIR_AMBULANCE: "🚁",
};

const UNIT_COLORS: Record<string, string> = {
  AMBULANCE: "#ffaa00",
  POLICE: "#00aaff",
  FIRE: "#ff2d2d",
  AIR_AMBULANCE: "#00e5ff",
};

const SEV_COLORS: Record<string, string> = {
  LOW: "#00aa55", MODERATE: "#ffaa00", HIGH: "#ff7a1a", CRITICAL: "#CC0000",
};

interface StoredProfile {
  vehicleNumber?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

function loadProfile(): StoredProfile {
  if (typeof window === "undefined") return {};
  try { return JSON.parse(localStorage.getItem("dispatchai_profile") || "{}"); } catch { return {}; }
}

function loadLastIncident(): LiveIncident | null {
  if (typeof window === "undefined") return null;
  try { return JSON.parse(sessionStorage.getItem("dispatchai_active_incident") || "null"); } catch { return null; }
}

// Phone-sensor page stores just the incidentId in localStorage after POST
function loadQueuedIncidentId(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem("dispatchai_active_incident_id"); } catch { return null; }
}

function fakeDemoIncident(): LiveIncident {
  const now = new Date().toISOString();
  return {
    incidentId: "INC-DEMO",
    vehicleNumber: loadProfile().vehicleNumber || "UNKNOWN",
    gps: { lat: 19.0048, lng: 73.7793 },
    gforce: 14.7, passengers: 2,
    severity: "HIGH",
    aiTriage: "Demo mode — trigger a real SOS to see live data.",
    dispatchedUnits: [
      { type: "AMBULANCE", eta: "4 min 12s", status: "EN_ROUTE", missionBrief: "ALS response. Airway management.", priority: 1, dispatchedAt: now },
      { type: "POLICE", eta: "3 min 05s", status: "DISPATCHED", missionBrief: "Traffic control and scene security.", priority: 2, dispatchedAt: now },
    ],
    hospitalAlerted: true, hospitalPrep: "Trauma team on standby.", timeline: [],
    status: "EN_ROUTE", triggerType: "MANUAL_SOS", createdAt: now,
  };
}

function EtaCard({ unit, display }: { unit: DispatchedUnit; display: string }) {
  const color = UNIT_COLORS[unit.type] ?? "#CC0000";
  const isOnScene = unit.status === "ON_SCENE" || display === "ARRIVING";
  const isResolved = unit.status === "RESOLVED";
  const etaDisplay = isOnScene ? "ARRIVED ✓" : isResolved ? "RESOLVED ✓" : display;
  const etaColor = isOnScene || isResolved ? "#00aa55" : "#CC0000";
  return (
    <div style={{ backgroundColor: "#fff", borderRadius: "14px", padding: "16px", boxShadow: "0 2px 12px rgba(0,0,0,0.08)", borderLeft: `4px solid ${isOnScene || isResolved ? "#00aa55" : color}`, opacity: isResolved ? 0.7 : 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ fontSize: "28px" }}>{UNIT_ICONS[unit.type] ?? "🚒"}</span>
          <div>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#1a1a1a" }}>{unit.type.replace("_", " ")}</div>
            <div style={{ fontSize: "11px", color: isOnScene ? "#00aa55" : isResolved ? "#6b7280" : "#6b7280" }}>{unit.status.replace("_", " ")}</div>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "18px", fontWeight: 800, fontFamily: "monospace", color: etaColor }}>{etaDisplay}</div>
          <div style={{ fontSize: "10px", color: "#9ca3af" }}>ETA</div>
        </div>
      </div>
      <div style={{ marginTop: "10px", fontSize: "12px", color: "#6b7280", lineHeight: 1.5, borderTop: "1px solid #f3f4f6", paddingTop: "10px" }}>
        {unit.missionBrief?.slice(0, 120)}{(unit.missionBrief?.length || 0) > 120 ? "…" : ""}
      </div>
    </div>
  );
}

export default function StatusPage() {
  const profile = loadProfile();
  const { isConnected } = useSocket();
  const { incident: liveInc, etaCountdowns, setIncident } = useIncident(profile.vehicleNumber);
  const [incident, setLocal] = useState<LiveIncident | null>(null);
  const [isDemo, setIsDemo] = useState(false);

  const [fetchingById, setFetchingById] = useState(false);

  useEffect(() => {
    if (liveInc) { setLocal(liveInc); setIsDemo(false); return; }
    const saved = loadLastIncident();
    if (saved) { setLocal(saved); setIncident(saved); setIsDemo(false); return; }

    // Phone-sensor flow: only incident ID was stored — fetch full incident
    const queuedId = loadQueuedIncidentId();
    if (queuedId && !fetchingById) {
      setFetchingById(true);
      const API = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";
      fetch(`${API}/api/incident/${queuedId}`)
        .then(r => r.json())
        .then(d => {
          if (d.ok && d.incident) {
            setLocal(d.incident as LiveIncident);
            setIncident(d.incident as LiveIncident);
            setIsDemo(false);
            try { sessionStorage.setItem("dispatchai_active_incident", JSON.stringify(d.incident)); } catch { /* ignore */ }
            try { localStorage.removeItem("dispatchai_active_incident_id"); } catch { /* ignore */ }
          } else {
            setLocal(fakeDemoIncident()); setIsDemo(true);
          }
        })
        .catch(() => { setLocal(fakeDemoIncident()); setIsDemo(true); })
        .finally(() => setFetchingById(false));
      return;
    }

    setLocal(fakeDemoIncident()); setIsDemo(true);
  }, [liveInc, setIncident, fetchingById]);

  useEffect(() => {
    if (liveInc) { try { sessionStorage.setItem("dispatchai_active_incident", JSON.stringify(liveInc)); } catch { /* ignore */ } }
  }, [liveInc]);

  if (!incident) return null;

  const sevColor = SEV_COLORS[incident.severity] ?? "#CC0000";
  const displayEtas = liveInc ? etaCountdowns : {};

  const whatsappMsg = encodeURIComponent(
    `🚨 Emergency! I triggered SOS via DispatchAI.\nIncident ID: ${incident.incidentId}\nLocation: https://maps.google.com/?q=${incident.gps.lat},${incident.gps.lng}\nHelp is on the way.`
  );

  return (
    <div style={{ minHeight: "calc(100dvh - 80px)", backgroundColor: "#f8f9fa", padding: "16px 16px 100px", display: "flex", flexDirection: "column", gap: "16px" }}>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "#1a1a1a" }}>Incident Status</h1>
          <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#6b7280", fontFamily: "'Tiro Devanagari Hindi', serif" }}>घटना की जानकारी</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <div style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: isConnected ? "#00aa55" : "#CC0000" }} />
          <span style={{ fontSize: "11px", fontWeight: 700, color: isConnected ? "#00aa55" : "#CC0000" }}>
            {isConnected ? "LIVE" : "OFFLINE"}
          </span>
        </div>
      </div>

      {/* Demo notice */}
      {isDemo && (
        <div style={{ backgroundColor: "#fff7ed", border: "1.5px solid #ffaa00", borderRadius: "10px", padding: "10px 14px", fontSize: "12px", color: "#92400e" }}>
          ⚠️ Demo mode — <Link href="/sos" style={{ color: "#CC0000", fontWeight: 600 }}>trigger a real SOS</Link> to see live tracking.
        </div>
      )}

      {/* Incident ID + Severity */}
      <div style={{ backgroundColor: "#fff", borderRadius: "14px", padding: "16px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontSize: "10px", color: "#9ca3af", fontWeight: 600, letterSpacing: "1px" }}>INCIDENT ID</div>
            <div
              style={{ fontSize: "18px", fontWeight: 800, fontFamily: "monospace", color: "#1a1a1a", marginTop: "4px", cursor: "pointer" }}
              onClick={() => { navigator.clipboard?.writeText(incident.incidentId); toast.success("Copied!"); }}
              title="Tap to copy"
            >
              {incident.incidentId} 📋
            </div>
            <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "4px" }}>
              {incident.vehicleNumber} · {new Date(incident.createdAt).toLocaleTimeString("en-IN")}
            </div>
          </div>
          <div style={{ backgroundColor: `${sevColor}22`, border: `1.5px solid ${sevColor}`, color: sevColor, borderRadius: "8px", padding: "6px 12px", fontSize: "12px", fontWeight: 700, letterSpacing: "1px" }}>
            {incident.severity}
          </div>
        </div>
        {incident.aiTriage && (
          <div style={{ marginTop: "12px", padding: "10px", backgroundColor: "#f9fafb", borderRadius: "8px", fontSize: "12px", color: "#374151", lineHeight: 1.6 }}>
            🤖 {incident.aiTriage}
          </div>
        )}
      </div>

      {/* Status Stepper */}
      <div style={{ backgroundColor: "#fff", borderRadius: "14px", padding: "18px 16px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "16px" }}>📍 Response Status</div>
        <StatusTracker currentStatus={incident.status} />
      </div>

      {/* Responding Units */}
      {incident.dispatchedUnits.length > 0 && (
        <div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "10px" }}>
            🚨 Units Responding ({incident.dispatchedUnits.length})
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {incident.dispatchedUnits.map((u) => (
              <EtaCard key={u.type} unit={u} display={displayEtas[u.type] ?? u.eta ?? "—"} />
            ))}
          </div>
        </div>
      )}

      {/* Hospital Prep */}
      {incident.hospitalPrep && (
        <div style={{ backgroundColor: "#fff", borderRadius: "14px", padding: "16px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)", borderLeft: "4px solid #00aaff" }}>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "8px" }}>🏥 Hospital Preparation</div>
          <div style={{ fontSize: "13px", color: "#374151", lineHeight: 1.6 }}>{incident.hospitalPrep}</div>
        </div>
      )}

      {/* Family Notified */}
      <div style={{ backgroundColor: "#fff", borderRadius: "14px", padding: "16px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "8px" }}>📲 Family Notification</div>
        <div style={{ fontSize: "13px", color: "#374151", marginBottom: "12px" }}>
          {profile.emergencyContactName
            ? `${profile.emergencyContactName} has been notified via SMS`
            : "Emergency contact notified via SMS"}
          {profile.emergencyContactPhone && (
            <span style={{ color: "#6b7280" }}> ({profile.emergencyContactPhone})</span>
          )}
        </div>
        <a
          href={`whatsapp://send?text=${whatsappMsg}`}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", backgroundColor: "#25D366", color: "#fff", borderRadius: "10px", padding: "12px", textDecoration: "none", fontSize: "14px", fontWeight: 700, minHeight: "56px" }}
        >
          💬 Send Location to Family via WhatsApp
        </a>
      </div>

      {/* Map */}
      <div style={{ backgroundColor: "#fff", borderRadius: "14px", overflow: "hidden", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
        <div style={{ padding: "14px 16px 8px", fontSize: "13px", fontWeight: 700, color: "#374151" }}>🗺️ Incident Location</div>
        <iframe
          src={`https://maps.google.com/maps?q=${incident.gps.lat},${incident.gps.lng}&z=15&output=embed`}
          width="100%"
          height="200"
          style={{ border: "none", display: "block" }}
          loading="lazy"
          title="Incident location map"
        />
      </div>

      {/* Call 112 */}
      <a href="tel:112" style={{ textDecoration: "none" }}>
        <div style={{ backgroundColor: "#CC0000", borderRadius: "12px", padding: "14px", textAlign: "center", color: "#fff", fontWeight: 700, fontSize: "15px", minHeight: "56px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          📞 Call 112 — National Emergency
        </div>
      </a>
    </div>
  );
}
