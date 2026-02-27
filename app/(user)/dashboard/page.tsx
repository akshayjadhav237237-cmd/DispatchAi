"use client";

import Link from "next/link";
import { useSocket } from "@/hooks/useSocket";
import { useEffect, useState } from "react";

interface Profile {
  vehicleNumber: string;
  ownerName: string;
  bloodGroup: string;
}

function loadProfile(): Profile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("dispatchai_profile");
    return raw ? (JSON.parse(raw) as Profile) : null;
  } catch { return null; }
}

export default function UserDashboardPage() {
  const { isConnected } = useSocket();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [time, setTime] = useState("");

  useEffect(() => {
    setProfile(loadProfile());
    const update = () =>
      setTime(
        new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div
      style={{
        minHeight: "calc(100dvh - 80px)",
        backgroundColor: "#f8f9fa",
        padding: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      {/* Header */}
      <div
        style={{
          background: "linear-gradient(135deg, #CC0000, #900000)",
          borderRadius: "16px",
          padding: "20px",
          color: "#fff",
        }}
      >
        <div style={{ fontSize: "11px", opacity: 0.8, letterSpacing: "2px", fontWeight: 600 }}>
          DISPATCHAI · INDIA 112
        </div>
        <div style={{ fontSize: "22px", fontWeight: 700, marginTop: "6px" }}>
          {profile?.ownerName ? `Namaste, ${profile.ownerName.split(" ")[0]}!` : "Namaste! 🙏"}
        </div>
        <div
          style={{
            fontSize: "13px",
            opacity: 0.85,
            marginTop: "4px",
            fontFamily: "'Tiro Devanagari Hindi', serif",
          }}
        >
          आपकी सुरक्षा हमारी प्राथमिकता है
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "16px" }}>
          <div>
            <div style={{ fontSize: "10px", opacity: 0.7 }}>VEHICLE</div>
            <div style={{ fontSize: "14px", fontWeight: 700, fontFamily: "monospace" }}>
              {profile?.vehicleNumber || "Not registered"}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "10px", opacity: 0.7 }}>TIME</div>
            <div style={{ fontSize: "14px", fontWeight: 700, fontFamily: "monospace" }}>{time}</div>
          </div>
        </div>
      </div>

      {/* Connection Status */}
      <div
        style={{
          backgroundColor: "#fff",
          borderRadius: "12px",
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        }}
      >
        <div
          style={{
            width: "10px", height: "10px", borderRadius: "50%",
            backgroundColor: isConnected ? "#00aa55" : "#CC0000",
          }}
        />
        <span style={{ fontSize: "13px", color: "#374151", fontWeight: 500 }}>
          {isConnected ? "Connected to DispatchAI — Ready" : "Offline — Check internet connection"}
        </span>
      </div>

      {/* Quick Actions */}
      <div>
        <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "10px" }}>
          Quick Actions
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          <Link href="/user/sos" style={{ textDecoration: "none" }}>
            <div
              style={{
                backgroundColor: "#CC0000",
                borderRadius: "14px",
                padding: "20px 16px",
                color: "#fff",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 4px 16px rgba(204,0,0,0.3)",
              }}
            >
              <span style={{ fontSize: "32px" }}>🆘</span>
              <div style={{ fontSize: "14px", fontWeight: 700 }}>SOS</div>
              <div style={{ fontSize: "11px", opacity: 0.85, textAlign: "center" }}>
                दबाएं — Emergency
              </div>
            </div>
          </Link>

          <Link href="/user/status" style={{ textDecoration: "none" }}>
            <div
              style={{
                backgroundColor: "#fff",
                borderRadius: "14px",
                padding: "20px 16px",
                color: "#1a1a1a",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
                border: "1.5px solid #e5e7eb",
              }}
            >
              <span style={{ fontSize: "32px" }}>📍</span>
              <div style={{ fontSize: "14px", fontWeight: 700 }}>Track Status</div>
              <div style={{ fontSize: "11px", color: "#6b7280", textAlign: "center" }}>
                घटना की जानकारी
              </div>
            </div>
          </Link>

          <Link href="/user/profile" style={{ textDecoration: "none" }}>
            <div
              style={{
                backgroundColor: "#fff",
                borderRadius: "14px",
                padding: "20px 16px",
                color: "#1a1a1a",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
                border: "1.5px solid #e5e7eb",
              }}
            >
              <span style={{ fontSize: "32px" }}>👤</span>
              <div style={{ fontSize: "14px", fontWeight: 700 }}>My Profile</div>
              <div style={{ fontSize: "11px", color: "#6b7280", textAlign: "center" }}>
                प्रोफ़ाइल बनाएं
              </div>
            </div>
          </Link>

          <a href="tel:112" style={{ textDecoration: "none" }}>
            <div
              style={{
                backgroundColor: "#fff",
                borderRadius: "14px",
                padding: "20px 16px",
                color: "#CC0000",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "8px",
                boxShadow: "0 2px 12px rgba(0,0,0,0.08)",
                border: "1.5px solid #ffcccc",
              }}
            >
              <span style={{ fontSize: "32px" }}>📞</span>
              <div style={{ fontSize: "14px", fontWeight: 700 }}>Call 112</div>
              <div style={{ fontSize: "11px", color: "#CC0000", textAlign: "center" }}>
                National Emergency
              </div>
            </div>
          </a>
        </div>
      </div>

      {/* How it works */}
      <div
        style={{
          backgroundColor: "#fff",
          borderRadius: "14px",
          padding: "18px 16px",
          boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
        }}
      >
        <div style={{ fontSize: "13px", fontWeight: 700, color: "#374151", marginBottom: "14px" }}>
          How DispatchAI Works
        </div>
        {[
          { icon: "💥", title: "Crash Detected", desc: "Sensor data or manual SOS triggers the system instantly." },
          { icon: "🤖", title: "AI Triage in seconds", desc: "Claude AI analyzes severity and recommends units." },
          { icon: "🚨", title: "Help Dispatched", desc: "Nearest ambulance, police, fire notified automatically." },
          { icon: "🏥", title: "Hospital Ready", desc: "Trauma team alerted before patient arrives." },
        ].map((item) => (
          <div key={item.title} style={{ display: "flex", gap: "12px", marginBottom: "14px" }}>
            <span style={{ fontSize: "22px", flexShrink: 0 }}>{item.icon}</span>
            <div>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#1a1a1a" }}>{item.title}</div>
              <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "2px" }}>{item.desc}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
