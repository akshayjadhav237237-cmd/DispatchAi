"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSocket } from "./useSocket";

export interface DispatchedUnit {
  type: string;
  eta: string;      // "4 min 12s"
  status: string;
  missionBrief: string;
  priority: number;
  dispatchedAt: string;
}

export interface TimelineEntry {
  event: string;
  timestamp: string;
  details: string;
}

export interface LiveIncident {
  incidentId: string;
  vehicleNumber: string;
  gps: { lat: number; lng: number; address?: string };
  gforce: number;
  passengers: number;
  severity: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
  aiTriage: string;
  aiTriageJson?: Record<string, unknown>;
  dispatchedUnits: DispatchedUnit[];
  hospitalAlerted: boolean;
  hospitalPrep: string;
  timeline: TimelineEntry[];
  status: string;
  triggerType: string;
  createdAt: string;
}

/** Parse "4 min 12s" → total seconds */
function etaToSeconds(eta: string): number {
  if (!eta) return 0;
  const m = eta.match(/(\d+)\s*min/);
  const s = eta.match(/(\d+)\s*s(?:ec)?/);
  return (m ? parseInt(m[1], 10) * 60 : 0) + (s ? parseInt(s[1], 10) : 0);
}

function fmtSecs(s: number): string {
  if (s <= 0) return "ARRIVING";
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${String(sec).padStart(2, "0")}s` : `${sec}s`;
}

export type EtaCountdowns = Record<string, string>;   // unitType → display string

export interface UseIncidentReturn {
  incident: LiveIncident | null;
  loading: boolean;
  error: string | null;
  isLive: boolean;
  etaCountdowns: EtaCountdowns;
  setIncident: (i: LiveIncident | null) => void;
}

export function useIncident(vehicleNumber?: string): UseIncidentReturn {
  const { socket, isConnected } = useSocket();
  const [incident, setIncidentState] = useState<LiveIncident | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [etaCountdowns, setEtaCountdowns] = useState<EtaCountdowns>({});
  const secsRef = useRef<Record<string, number>>({});

  const setIncident = useCallback((i: LiveIncident | null) => {
    setIncidentState(i);
    if (!i) { secsRef.current = {}; setEtaCountdowns({}); return; }

    // Initialise countdown seconds from dispatchedAt + eta
    const now = Date.now();
    const next: Record<string, number> = {};
    (i.dispatchedUnits || []).forEach((u) => {
      const dispMs = u.dispatchedAt ? new Date(u.dispatchedAt).getTime() : now;
      const total = etaToSeconds(u.eta);
      const elapsed = Math.floor((now - dispMs) / 1000);
      next[u.type] = Math.max(0, total - elapsed);
    });
    secsRef.current = next;
    const display: EtaCountdowns = {};
    Object.entries(next).forEach(([k, v]) => { display[k] = fmtSecs(v); });
    setEtaCountdowns(display);
  }, []);

  // Fetch initial active incident for this vehicle
  useEffect(() => {
    if (!vehicleNumber) return;
    setLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000"}/api/status/${vehicleNumber}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.incident) setIncident(d.incident as LiveIncident);
      })
      .catch(() => setError("Could not load incident"))
      .finally(() => setLoading(false));
  }, [vehicleNumber, setIncident]);

  // Socket subscriptions
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleStatus = (data: LiveIncident) => {
      if (!vehicleNumber || data.vehicleNumber === vehicleNumber) setIncident(data);
    };
    const handleNew = (data: LiveIncident) => {
      if (!vehicleNumber || data.vehicleNumber === vehicleNumber) setIncident(data);
    };

    socket.on("status_update", handleStatus);
    socket.on("new_incident", handleNew);
    socket.on("unit_dispatched", handleStatus);
    socket.on("incident_resolved", handleStatus);
    if (vehicleNumber) socket.emit("join_room", `vehicle_${vehicleNumber}`);
    socket.emit("join_room", "dispatch_operators"); // for early demo visibility

    return () => {
      socket.off("status_update", handleStatus);
      socket.off("new_incident", handleNew);
      socket.off("unit_dispatched", handleStatus);
      socket.off("incident_resolved", handleStatus);
    };
  }, [socket, isConnected, vehicleNumber, setIncident]);

  // Live countdown tick
  useEffect(() => {
    if (!incident) return;
    const t = setInterval(() => {
      let changed = false;
      const display: EtaCountdowns = {};
      Object.entries(secsRef.current).forEach(([type, secs]) => {
        const n = Math.max(0, secs - 1);
        if (n !== secs) changed = true;
        secsRef.current[type] = n;
        display[type] = fmtSecs(n);
      });
      if (changed) setEtaCountdowns({ ...display });
    }, 1000);
    return () => clearInterval(t);
  }, [incident]);

  return { incident, loading, error, isLive: isConnected, etaCountdowns, setIncident };
}
