"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import VehicleProfile from "@/components/user/VehicleProfile";
import { MAHARASHTRA_DISTRICTS, BLOOD_GROUPS } from "@/lib/constants";

const STORAGE_KEY = "dispatchai_profile";
const API = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";

const MEDICAL_OPTIONS = ["Diabetes", "Heart Condition", "High BP", "Allergies", "Asthma", "None"];
const VEHICLE_RE = /^[A-Z]{2}[0-9]{2}[A-Z]{1,3}[0-9]{4}$/;

interface Profile {
  vehicleNumber: string;
  ownerName: string;
  phone: string;
  bloodGroup: string;
  medicalConditions: string[];
  emergencyContactName: string;
  emergencyContactPhone: string;
  district: string;
  passengers: number;
}

const BLANK: Profile = {
  vehicleNumber: "", ownerName: "", phone: "", bloodGroup: "",
  medicalConditions: [], emergencyContactName: "", emergencyContactPhone: "",
  district: "Pune", passengers: 1,
};

function load(): Profile {
  if (typeof window === "undefined") return BLANK;
  try {
    const r = localStorage.getItem(STORAGE_KEY);
    return r ? { ...BLANK, ...JSON.parse(r) } : BLANK;
  } catch { return BLANK; }
}

const L: React.CSSProperties = { fontSize: "12px", fontWeight: 600, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px", display: "block" };
const F: React.CSSProperties = { width: "100%", padding: "14px", border: "1.5px solid #e5e7eb", borderRadius: "10px", fontSize: "16px", backgroundColor: "#fff", color: "#1a1a1a", fontFamily: "Poppins, sans-serif", outline: "none", boxSizing: "border-box", minHeight: "56px" };

export default function ProfilePage() {
  const [p, setP] = useState<Profile>(BLANK);
  const [vehicleErr, setVehicleErr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => { setP(load()); }, []);

  function set<K extends keyof Profile>(k: K, v: Profile[K]) {
    setP((prev) => ({ ...prev, [k]: v }));
  }

  function handleVehicle(raw: string) {
    const v = raw.toUpperCase().replace(/\s/g, "");
    set("vehicleNumber", v);
    setVehicleErr(v && !VEHICLE_RE.test(v) ? "Format: MH12AB1234" : "");
  }

  function toggleCond(c: string) {
    setP((prev) => {
      if (c === "None") return { ...prev, medicalConditions: prev.medicalConditions.includes("None") ? [] : ["None"] };
      const next = prev.medicalConditions.includes(c)
        ? prev.medicalConditions.filter((x) => x !== c)
        : [...prev.medicalConditions.filter((x) => x !== "None"), c];
      return { ...prev, medicalConditions: next };
    });
  }

  async function save() {
    if (!VEHICLE_RE.test(p.vehicleNumber)) { toast.error("Fix vehicle number format"); return; }
    if (!p.ownerName.trim()) { toast.error("Owner name required"); return; }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    setSaving(true);
    try {
      const res = await fetch(`${API}/api/vehicle/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleNumber: p.vehicleNumber,
          ownerName: p.ownerName,
          phone: p.phone,
          bloodGroup: p.bloodGroup || undefined,
          medicalConditions: p.medicalConditions,
          emergencyContact: { name: p.emergencyContactName, phone: p.emergencyContactPhone },
          district: p.district,
          state: "Maharashtra",
        }),
      });
      const d = await res.json();
      if (d.ok) toast.success("Profile saved. You're protected.");
      else throw new Error(d.error);
    } catch {
      toast.error("Saved locally. Server sync failed.");
    } finally { setSaving(false); }
  }

  return (
    <div style={{ minHeight: "calc(100dvh - 80px)", backgroundColor: "#f8f9fa", padding: "16px" }}>
      <h1 style={{ margin: "0 0 4px", fontSize: "22px", fontWeight: 700, color: "#1a1a1a" }}>My Profile</h1>
      <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#6b7280", fontFamily: "'Tiro Devanagari Hindi', serif" }}>आपकी जानकारी — आपातकाल में उपयोग होती है</p>

      {/* Live Medical ID Card */}
      <VehicleProfile
        vehicleNumber={p.vehicleNumber}
        ownerName={p.ownerName}
        bloodGroup={p.bloodGroup}
        phone={p.phone}
        medicalConditions={p.medicalConditions}
        emergencyContactName={p.emergencyContactName}
        emergencyContactPhone={p.emergencyContactPhone}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

        {/* Vehicle Number */}
        <div>
          <label style={L}>Vehicle Number *</label>
          <input style={{ ...F, borderColor: vehicleErr ? "#CC0000" : "#e5e7eb" }} placeholder="MH12-AB-1234" value={p.vehicleNumber} onChange={(e) => handleVehicle(e.target.value)} />
          {vehicleErr && <div style={{ fontSize: "12px", color: "#CC0000", marginTop: "4px" }}>{vehicleErr}</div>}
        </div>

        {/* Owner Name */}
        <div>
          <label style={L}>Owner Name *</label>
          <input style={F} placeholder="Rahul Sharma" value={p.ownerName} onChange={(e) => set("ownerName", e.target.value)} />
        </div>

        {/* Phone */}
        <div>
          <label style={L}>Phone Number</label>
          <input style={F} placeholder="+91 98765 43210" type="tel" value={p.phone} onChange={(e) => set("phone", e.target.value)} />
        </div>

        {/* Blood Group + Passengers */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <div>
            <label style={L}>Blood Group</label>
            <select style={{ ...F, cursor: "pointer" }} value={p.bloodGroup} onChange={(e) => set("bloodGroup", e.target.value)}>
              <option value="">Select</option>
              {BLOOD_GROUPS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label style={L}>Passengers</label>
            <select style={{ ...F, cursor: "pointer" }} value={p.passengers} onChange={(e) => set("passengers", parseInt(e.target.value, 10))}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        {/* Medical Conditions */}
        <div>
          <label style={L}>Medical Conditions</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {MEDICAL_OPTIONS.map((c) => {
              const on = p.medicalConditions.includes(c);
              return (
                <button key={c} onClick={() => toggleCond(c)} style={{ padding: "10px 14px", borderRadius: "9999px", border: `1.5px solid ${on ? "#CC0000" : "#e5e7eb"}`, backgroundColor: on ? "#fff0f0" : "#fff", color: on ? "#CC0000" : "#374151", fontSize: "14px", fontWeight: on ? 600 : 400, cursor: "pointer", fontFamily: "Poppins, sans-serif", minHeight: "44px" }}>
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Emergency Contact */}
        <div>
          <label style={L}>Emergency Contact Name</label>
          <input style={F} placeholder="Sunita Sharma" value={p.emergencyContactName} onChange={(e) => set("emergencyContactName", e.target.value)} />
        </div>
        <div>
          <label style={L}>Emergency Contact Phone</label>
          <input style={F} placeholder="+91 98765 43210" type="tel" value={p.emergencyContactPhone} onChange={(e) => set("emergencyContactPhone", e.target.value)} />
        </div>

        {/* District */}
        <div>
          <label style={L}>District</label>
          <select style={{ ...F, cursor: "pointer" }} value={p.district} onChange={(e) => set("district", e.target.value)}>
            {MAHARASHTRA_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
            <option value="Talegaon">Talegaon</option>
          </select>
        </div>

        {/* Save */}
        <button onClick={save} disabled={saving} style={{ width: "100%", padding: "16px", backgroundColor: saving ? "#9ca3af" : "#CC0000", color: "#fff", border: "none", borderRadius: "12px", fontSize: "16px", fontWeight: 700, cursor: saving ? "default" : "pointer", fontFamily: "Poppins, sans-serif", minHeight: "56px", boxShadow: saving ? "none" : "0 4px 16px rgba(204,0,0,0.3)" }}>
          {saving ? "Saving…" : "Save Profile / सहेजें"}
        </button>

        <p style={{ textAlign: "center", fontSize: "11px", color: "#9ca3af", margin: 0 }}>
          Data shared with emergency services only during an active SOS.
        </p>
      </div>
    </div>
  );
}
