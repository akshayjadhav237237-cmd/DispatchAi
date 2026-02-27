import mongoose from "mongoose";

const VehicleSchema = new mongoose.Schema({
  vehicleNumber: { type: String, unique: true, required: true },
  ownerName: { type: String },
  phone: { type: String },
  bloodGroup: {
    type: String,
    enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  },
  medicalConditions: [{ type: String }],
  emergencyContact: {
    name: { type: String },
    phone: { type: String },
  },
  district: { type: String },
  state: { type: String, default: "Maharashtra" },
  isRegistered: { type: Boolean, default: true },
  registeredAt: { type: Date, default: Date.now },
});

export const Vehicle =
  mongoose.models.Vehicle || mongoose.model("Vehicle", VehicleSchema);
