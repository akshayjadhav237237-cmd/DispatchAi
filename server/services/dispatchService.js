const EARTH_RADIUS_KM = 6371;

// Mock helipad coords for Pune
const PUNE_HELIPAD = { lat: 18.5204, lng: 73.8567 };

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineDistanceKm(a, b) {
  if (!a || !b || typeof a.lat !== "number" || typeof b.lat !== "number") {
    return 0;
  }
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function formatEta(minutes) {
  const m = Math.floor(minutes);
  const s = randomInt(0, 59);
  return `${m} min ${String(s).padStart(2, "0")}s`;
}

/**
 * calculateETAs({ lat, lng }) → { AMBULANCE, POLICE, FIRE, AIR_AMBULANCE }
 * ETAs are randomized within realistic ranges.
 */
export function calculateETAs(gps) {
  const origin =
    gps && typeof gps.lat === "number" ? gps : PUNE_HELIPAD;

  const distanceKm = haversineDistanceKm(origin, PUNE_HELIPAD);

  const etas = {
    AMBULANCE: formatEta(randomInt(3, 6)),
    POLICE: formatEta(randomInt(2, 4)),
    FIRE: formatEta(randomInt(4, 8)),
    AIR_AMBULANCE: distanceKm <= 15 ? formatEta(randomInt(6, 11)) : null,
  };

  return etas;
}

/**
 * buildDispatchAlerts(incident, triageResult, etas)
 * Returns array of unit dispatch objects.
 */
export function buildDispatchAlerts(incident, triageResult, etas) {
  const recommended =
    Array.isArray(triageResult?.recommendedUnits) &&
      triageResult.recommendedUnits.length > 0
      ? triageResult.recommendedUnits
      : ["AMBULANCE", "POLICE"];

  const resolvedEtas = etas || calculateETAs(incident?.gps);

  return recommended.map((unitType) => {
    let missionBrief;

    switch (unitType) {
      case "AMBULANCE":
        missionBrief =
          `ALS response required. ${triageResult?.assessment || "High-energy collision."} ` +
          (triageResult?.extractionNeeded
            ? "Vehicle extrication likely needed — coordinate with Fire unit. "
            : "") +
          "Initiate trauma protocol. Prepare IV access, airway management, spinal immobilisation en route.";
        break;

      case "FIRE":
        missionBrief =
          (triageResult?.extractionNeeded
            ? "Hydraulic rescue tools required — vehicle extrication confirmed. "
            : "Standby for vehicle stabilisation and extrication support. ") +
          (triageResult?.fireRisk
            ? "Active fire/fuel leak risk detected. Deploy foam. "
            : "Monitor for fuel leaks and thermal hazards. ") +
          "Coordinate LZ if air ambulance is inbound.";
        break;

      case "POLICE":
        missionBrief =
          "Traffic control and scene security. Establish 500m perimeter. " +
          "Initiate Accidental Death Report (ADR) under IPC. " +
          "Coordinate with 112 control room for additional resources if needed.";
        break;

      case "AIR_AMBULANCE":
        missionBrief =
          `Air transport to Level-1 trauma centre. ${triageResult?.airAmbulanceReason || "Critical injuries requiring immediate surgical intervention."} ` +
          "Coordinate LZ with ground Fire unit. Flight medic to initiate HEMS protocol on boarding.";
        break;

      default:
        missionBrief = `Respond to crash scene. Severity: ${triageResult?.severity || "HIGH"}.`;
    }

    const priority =
      unitType === "AMBULANCE" || unitType === "AIR_AMBULANCE" ? 1 : 2;

    return {
      type: unitType,
      eta: resolvedEtas[unitType] ?? "Unknown",
      status: "DISPATCHED",
      missionBrief,
      priority,
      dispatchedAt: new Date(),
    };
  });
}

/**
 * Parse an ETA string to milliseconds.
 * Handles: "4 min 12s" | "4m 12s" | "4:12" | "252" | null
 */
export function parseEtaToMs(etaString) {
  if (!etaString) return 300000; // 5 min default

  const minSecMatch = etaString.match(/(\d+)\s*min\s*(\d+)s/);
  if (minSecMatch) return (parseInt(minSecMatch[1]) * 60 + parseInt(minSecMatch[2])) * 1000;

  const mMatch = etaString.match(/(\d+)m\s*(\d+)s/);
  if (mMatch) return (parseInt(mMatch[1]) * 60 + parseInt(mMatch[2])) * 1000;

  const colonMatch = etaString.match(/(\d+):(\d+)/);
  if (colonMatch) return (parseInt(colonMatch[1]) * 60 + parseInt(colonMatch[2])) * 1000;

  const numMatch = etaString.match(/^(\d+)$/);
  if (numMatch) return parseInt(numMatch[1]) * 1000;

  return 300000;
}

/**
 * Auto-progress unit statuses → ON_SCENE after ETA, then RESOLVED after +10 min.
 * Emits socket events to keep all dashboards in sync.
 */
export function simulateUnitProgression(io, incident) {
  const units = incident.dispatchedUnits || [];

  units.forEach((unit) => {
    const etaMs = parseEtaToMs(unit.eta);
    if (!etaMs || etaMs <= 0) return;

    // After ETA: mark unit ON_SCENE and update incident
    setTimeout(async () => {
      try {
        // Update in-memory store if DB not available
        const { memoryDb } = await import("../services/memoryStore.js");
        const memInc = memoryDb.incidents.find(i => i.incidentId === incident.incidentId);
        if (memInc) {
          const u = memInc.dispatchedUnits?.find(u => u.type === unit.type);
          if (u) u.status = "ON_SCENE";
          memInc.status = "ON_SCENE";
          memInc.timeline = memInc.timeline || [];
          memInc.timeline.push({ event: "ON_SCENE", timestamp: new Date(), details: `${unit.type} arrived on scene.` });
          if (io) {
            io.to("dispatch_operators").emit("status_update", memInc);
            io.to("hospital_staff").emit("incident_update", memInc);
            io.to(`vehicle_${memInc.vehicleNumber}`).emit("status_update", memInc);
            io.to("dispatch_operators").emit("unit_status_update", { unitId: unit.id || "AMB-014", status: "ON_SCENE", incidentId: incident.incidentId });
          }
          return;
        }

        // DB path
        const { Incident } = await import("../models/Incident.js");
        const updated = await Incident.findOneAndUpdate(
          { incidentId: incident.incidentId, "dispatchedUnits.type": unit.type },
          {
            $set: { "dispatchedUnits.$.status": "ON_SCENE", status: "ON_SCENE" },
            $push: { timeline: { event: "ON_SCENE", timestamp: new Date(), details: `${unit.type} arrived on scene.` } },
          },
          { new: true }
        ).lean();
        if (updated && io) {
          io.to("dispatch_operators").emit("status_update", updated);
          io.to("hospital_staff").emit("incident_update", updated);
          io.to(`vehicle_${updated.vehicleNumber}`).emit("status_update", updated);
          io.to("dispatch_operators").emit("unit_status_update", { unitId: unit.id || "AMB-014", status: "ON_SCENE", incidentId: incident.incidentId });
        }
      } catch (e) { console.error("Unit ON_SCENE progression error:", e.message); }
    }, etaMs);

    // After ETA + 10 minutes: resolve the incident
    setTimeout(async () => {
      try {
        const { memoryDb } = await import("../services/memoryStore.js");
        const memInc = memoryDb.incidents.find(i => i.incidentId === incident.incidentId);
        if (memInc) {
          memInc.status = "RESOLVED";
          memInc.timeline = memInc.timeline || [];
          memInc.timeline.push({ event: "RESOLVED", timestamp: new Date(), details: "Auto-resolved after scene clearance." });
          if (io) {
            io.to("dispatch_operators").emit("status_update", memInc);
            io.to("hospital_staff").emit("incident_update", memInc);
            io.to(`vehicle_${memInc.vehicleNumber}`).emit("status_update", memInc);
          }
          return;
        }

        const { Incident } = await import("../models/Incident.js");
        const updated = await Incident.findOneAndUpdate(
          { incidentId: incident.incidentId },
          {
            $set: { status: "RESOLVED" },
            $push: { timeline: { event: "RESOLVED", timestamp: new Date(), details: "Auto-resolved after scene clearance." } },
          },
          { new: true }
        ).lean();
        if (updated && io) {
          io.to("dispatch_operators").emit("status_update", updated);
          io.to("hospital_staff").emit("incident_update", updated);
        }
      } catch (e) { console.error("Incident RESOLVED progression error:", e.message); }
    }, etaMs + 600000); // ETA + 10 minutes
  });
}
