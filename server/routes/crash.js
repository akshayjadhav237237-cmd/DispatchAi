import express from "express";
import mongoose from "mongoose";
import { Incident } from "../models/Incident.js";
import { analyzeIncident } from "../services/claudeService.js";
import { calculateETAs, buildDispatchAlerts, simulateUnitProgression } from "../services/dispatchService.js";
import { memoryDb } from "../services/memoryStore.js";

const router = express.Router();

function usingMemory() {
  return mongoose.connection.readyState !== 1;
}

// POST /api/crash-event
router.post("/crash-event", async (req, res, next) => {
  try {
    const io = req.app.get("io");
    const payload = req.body || {};

    // Validation
    if (
      !payload.gps ||
      typeof payload.gps.lat !== "number" ||
      typeof payload.gps.lng !== "number" ||
      typeof payload.gforce !== "number"
    ) {
      return res.status(400).json({
        ok: false,
        error: "gps.lat, gps.lng, and gforce are required fields",
      });
    }

    const vehicleNumber = payload.vehicleNumber || "UNKNOWN";

    const baseData = {
      vehicleNumber,
      gps: {
        lat: payload.gps.lat,
        lng: payload.gps.lng,
        address: payload.gps.address || "",
      },
      gforce: payload.gforce,
      passengers: payload.passengers ?? 1,
      engineTemp: payload.engineTemp ?? null,
      speedAtImpact: payload.speedAtImpact ?? null,
      severity: "HIGH",
      status: "DETECTED",
      hospitalAlerted: false,
      triggerType: payload.triggerType || "AUTO",
      timeline: [
        {
          event: "DETECTED",
          timestamp: new Date(),
          details: "Crash detected — automated trigger",
        },
      ],
    };

    // Step 1: Create incident
    let incident;
    if (usingMemory()) {
      incident = { incidentId: `INC-${Date.now()}`, ...baseData };
      memoryDb.incidents.push(incident);
    } else {
      incident = (await Incident.create(baseData)).toObject();
    }

    // Step 2: AI Triage via Claude
    incident.status = "TRIAGING";
    const triageResult = await analyzeIncident({
      vehicleNumber: incident.vehicleNumber,
      gps: incident.gps,
      gforce: incident.gforce,
      passengers: incident.passengers,
      engineTemp: incident.engineTemp,
      speedAtImpact: incident.speedAtImpact,
    });

    incident.severity = triageResult.severity || "HIGH";
    incident.aiTriage = triageResult.assessment || "";
    incident.aiTriageJson = triageResult;
    incident.hospitalPrep = triageResult.hospitalPrep || "";
    incident.timeline.push({
      event: "TRIAGING",
      timestamp: new Date(),
      details: `AI triage complete. Severity: ${incident.severity}. Confidence: ${triageResult.confidence || "N/A"}%`,
    });

    // Step 3: Calculate ETAs and dispatch units
    const etas = calculateETAs(incident.gps);
    const dispatchedUnits = buildDispatchAlerts(incident, triageResult, etas);

    incident.dispatchedUnits = dispatchedUnits;
    incident.status = "DISPATCHED";
    incident.hospitalAlerted = true;
    incident.timeline.push({
      event: "DISPATCHED",
      timestamp: new Date(),
      details: `${dispatchedUnits.length} unit(s) dispatched. Hospital alerted.`,
    });

    // Step 4: Persist updates if using DB
    if (!usingMemory()) {
      const updated = await Incident.findByIdAndUpdate(
        incident._id,
        {
          severity: incident.severity,
          status: incident.status,
          aiTriage: incident.aiTriage,
          aiTriageJson: incident.aiTriageJson,
          hospitalPrep: incident.hospitalPrep,
          hospitalAlerted: incident.hospitalAlerted,
          dispatchedUnits: incident.dispatchedUnits,
          timeline: incident.timeline,
        },
        { new: true },
      ).lean();
      if (updated) Object.assign(incident, updated);
    }

    // Step 5: Socket.io broadcasts
    io?.to("dispatch_operators").emit("new_incident", incident);
    io?.to("hospital_staff").emit("incident_update", incident);
    io?.to(`vehicle_${vehicleNumber}`).emit("status_update", incident);

    // Step 6: Auto-progress unit status after ETA elapses
    if (io) simulateUnitProgression(io, incident);

    return res.status(201).json({ ok: true, incident });
  } catch (err) {
    next(err);
  }
});

// GET /api/incident/:id
router.get("/incident/:id", async (req, res, next) => {
  try {
    const { id } = req.params;
    let incident;

    if (usingMemory()) {
      incident = memoryDb.incidents.find((i) => i.incidentId === id) || null;
    } else {
      incident = await Incident.findOne({ incidentId: id }).lean();
    }

    if (!incident) {
      return res.status(404).json({ ok: false, error: "Incident not found" });
    }

    return res.json({ ok: true, incident });
  } catch (err) {
    next(err);
  }
});

// GET /api/incidents/active
router.get("/incidents/active", async (_req, res, next) => {
  try {
    let incidents;

    if (usingMemory()) {
      incidents = memoryDb.incidents.filter(
        (i) => i.status && i.status !== "RESOLVED",
      );
    } else {
      incidents = await Incident.find({ status: { $ne: "RESOLVED" } }).lean();
    }

    return res.json({ ok: true, incidents });
  } catch (err) {
    next(err);
  }
});

// GET /api/incidents
router.get("/incidents", async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    let incidents;

    if (usingMemory()) {
      incidents = memoryDb.incidents.slice(0, limit);
    } else {
      incidents = await Incident.find().sort({ createdAt: -1 }).limit(limit).lean();
    }

    return res.json({ ok: true, incidents });
  } catch (err) {
    next(err);
  }
});

// POST /api/incident/:id/resolve
router.post("/incident/:id/resolve", async (req, res, next) => {
  try {
    const { id } = req.params;
    let incident;

    if (usingMemory()) {
      incident = memoryDb.incidents.find((i) => i.incidentId === id) || null;
      if (incident) {
        incident.status = "RESOLVED";
        incident.timeline.push({
          event: "RESOLVED",
          timestamp: new Date(),
          details: req.body?.details || "Incident marked as resolved.",
        });
      }
    } else {
      incident = await Incident.findOneAndUpdate(
        { incidentId: id },
        {
          status: "RESOLVED",
          $push: {
            timeline: {
              event: "RESOLVED",
              timestamp: new Date(),
              details: req.body?.details || "Incident marked as resolved.",
            },
          },
        },
        { new: true },
      ).lean();
    }

    if (!incident) {
      return res.status(404).json({ ok: false, error: "Incident not found" });
    }

    return res.json({ ok: true, incident });
  } catch (err) {
    next(err);
  }
});

// POST /api/incident/:id/status
router.post("/incident/:id/status", async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    let incident;
    const io = req.app.get("io");

    if (usingMemory()) {
      incident = memoryDb.incidents.find((i) => i.incidentId === id) || null;
      if (incident) {
        incident.status = status;
        incident.timeline.push({
          event: status,
          timestamp: new Date(),
          details: `Status updated to ${status}.`,
        });
      }
    } else {
      incident = await Incident.findOneAndUpdate(
        { incidentId: id },
        {
          status: status,
          $push: {
            timeline: {
              event: status,
              timestamp: new Date(),
              details: `Status updated to ${status}.`,
            },
          },
        },
        { new: true },
      ).lean();
    }

    if (!incident) {
      return res.status(404).json({ ok: false, error: "Incident not found" });
    }

    if (io) {
      io.to("dispatch_operators").emit("status_update", incident);
      io.to("hospital_staff").emit("incident_update", incident);
      io.to(`vehicle_${incident.vehicleNumber}`).emit("status_update", incident);
    }

    return res.json({ ok: true, incident });
  } catch (err) {
    next(err);
  }
});

export default router;
