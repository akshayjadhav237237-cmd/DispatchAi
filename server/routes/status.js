import express from "express";
import mongoose from "mongoose";
import { Incident } from "../models/Incident.js";
import { Vehicle } from "../models/Vehicle.js";
import { memoryDb } from "../services/memoryStore.js";

const router = express.Router();

function usingMemory() {
  return mongoose.connection.readyState !== 1;
}

// GET /api/status/:vehicleNumber — active incident for vehicle
router.get("/status/:vehicleNumber", async (req, res, next) => {
  try {
    const { vehicleNumber } = req.params;
    let incident;

    if (usingMemory()) {
      incident =
        memoryDb.incidents.find(
          (i) =>
            i.vehicleNumber === vehicleNumber &&
            i.status &&
            i.status !== "RESOLVED",
        ) || null;
    } else {
      incident = await Incident.findOne({
        vehicleNumber,
        status: { $ne: "RESOLVED" },
      }).lean();
    }

    return res.json({ ok: true, incident });
  } catch (err) {
    next(err);
  }
});

// GET /api/incident/:incidentId — fetch one incident by ID
router.get("/incident/:incidentId", async (req, res, next) => {
  try {
    const { incidentId } = req.params;
    let incident;

    if (usingMemory()) {
      incident = memoryDb.incidents.find(
        (i) => i.incidentId === incidentId || i._id === incidentId
      ) || null;
    } else {
      incident = await Incident.findOne({
        $or: [{ incidentId }, { _id: incidentId }],
      }).lean();
    }

    if (!incident) return res.status(404).json({ ok: false, error: "Incident not found" });
    return res.json({ ok: true, incident });
  } catch (err) {
    next(err);
  }
});



// POST /api/vehicle/register — register / update vehicle profile
router.post("/vehicle/register", async (req, res, next) => {
  try {
    const data = req.body || {};
    if (!data.vehicleNumber || !data.ownerName) {
      return res.status(400).json({
        ok: false,
        error: "vehicleNumber and ownerName are required",
      });
    }

    let vehicle;

    if (usingMemory()) {
      const existingIndex = memoryDb.vehicles.findIndex(
        (v) => v.vehicleNumber === data.vehicleNumber,
      );
      if (existingIndex >= 0) {
        memoryDb.vehicles[existingIndex] = {
          ...memoryDb.vehicles[existingIndex],
          ...data,
        };
        vehicle = memoryDb.vehicles[existingIndex];
      } else {
        vehicle = {
          ...data,
          state: data.state || "Maharashtra",
          isRegistered: true,
        };
        memoryDb.vehicles.push(vehicle);
      }
    } else {
      vehicle = await Vehicle.findOneAndUpdate(
        { vehicleNumber: data.vehicleNumber },
        {
          ownerName: data.ownerName,
          phone: data.phone,
          bloodGroup: data.bloodGroup,
          medicalConditions: data.medicalConditions || [],
          emergencyContact: data.emergencyContact,
          district: data.district,
          state: data.state || "Maharashtra",
          isRegistered: data.isRegistered ?? true,
        },
        { upsert: true, new: true },
      ).lean();
    }

    return res.json({ ok: true, vehicle });
  } catch (err) {
    next(err);
  }
});

// GET /api/vehicle/:vehicleNumber — get vehicle profile
router.get("/vehicle/:vehicleNumber", async (req, res, next) => {
  try {
    const { vehicleNumber } = req.params;
    let vehicle;

    if (usingMemory()) {
      vehicle =
        memoryDb.vehicles.find((v) => v.vehicleNumber === vehicleNumber) ||
        null;
    } else {
      vehicle = await Vehicle.findOne({ vehicleNumber }).lean();
    }

    if (!vehicle) {
      return res
        .status(404)
        .json({ ok: false, error: "Vehicle not found" });
    }

    return res.json({ ok: true, vehicle });
  } catch (err) {
    next(err);
  }
});

// GET /api/vehicles
router.get("/vehicles", async (req, res, next) => {
  try {
    let vehicles;

    if (usingMemory()) {
      vehicles = memoryDb.vehicles;
    } else {
      vehicles = await Vehicle.find().lean();
    }

    return res.json({ ok: true, vehicles });
  } catch (err) {
    next(err);
  }
});

export default router;

