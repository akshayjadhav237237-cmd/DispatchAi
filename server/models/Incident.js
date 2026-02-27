import mongoose from "mongoose";

const IncidentSchema = new mongoose.Schema({
  incidentId: {
    type: String,
    unique: true,
    default: () => `INC-${Date.now()}`,
  },
  vehicleNumber: { type: String },
  gps: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: { type: String, default: "" },
  },
  gforce: { type: Number },
  passengers: { type: Number, default: 1 },
  engineTemp: { type: Number },
  speedAtImpact: { type: Number },
  severity: {
    type: String,
    enum: ["LOW", "MODERATE", "HIGH", "CRITICAL"],
    default: "HIGH",
  },
  aiTriage: { type: String },
  aiTriageJson: { type: mongoose.Schema.Types.Mixed },
  dispatchedUnits: [
    {
      type: { type: String },
      eta: { type: String },
      status: {
        type: String,
        enum: ["STANDBY", "DISPATCHED", "EN_ROUTE", "ON_SCENE"],
        default: "DISPATCHED",
      },
      missionBrief: { type: String },
      dispatchedAt: { type: Date, default: Date.now },
    },
  ],
  hospitalAlerted: { type: Boolean, default: false },
  hospitalPrep: { type: String },
  timeline: [
    {
      event: { type: String },
      timestamp: { type: Date, default: Date.now },
      details: { type: String },
    },
  ],
  status: {
    type: String,
    enum: [
      "DETECTED",
      "TRIAGING",
      "DISPATCHED",
      "EN_ROUTE",
      "ON_SCENE",
      "RESOLVED",
    ],
    default: "DETECTED",
  },
  triggerType: {
    type: String,
    enum: ["AUTO", "MANUAL_SOS"],
    default: "AUTO",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const Incident =
  mongoose.models.Incident || mongoose.model("Incident", IncidentSchema);
