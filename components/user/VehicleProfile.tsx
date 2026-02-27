interface VehicleProfileProps {
  vehicleNumber: string;
  ownerName: string;
  bloodGroup: string;
  phone?: string;
  medicalConditions?: string[];
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

/** Medical ID card shown on Profile page — updates live as user types. */
export default function VehicleProfile({
  vehicleNumber,
  ownerName,
  bloodGroup,
  phone,
  medicalConditions = [],
  emergencyContactName,
  emergencyContactPhone,
}: VehicleProfileProps) {
  return (
    <div
      style={{
        background: "linear-gradient(135deg, #CC0000, #8B0000)",
        borderRadius: "16px",
        padding: "20px",
        color: "#fff",
        boxShadow: "0 8px 24px rgba(204,0,0,0.3)",
        marginBottom: "24px",
      }}
    >
      {/* Header */}
      <div style={{ fontSize: "9px", opacity: 0.75, letterSpacing: "2px", fontWeight: 600, marginBottom: "8px" }}>
        DISPATCHAI MEDICAL ID — EMERGENCY USE ONLY
      </div>

      {/* Name + Blood Group row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ fontSize: "22px", fontWeight: 700 }}>{ownerName || "Your Name"}</div>
          <div style={{ fontSize: "13px", opacity: 0.85, marginTop: "2px", fontFamily: "monospace" }}>
            {vehicleNumber || "MH**-**-****"}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{
              fontSize: "30px",
              fontWeight: 800,
              backgroundColor: "rgba(255,255,255,0.2)",
              borderRadius: "10px",
              padding: "4px 14px",
            }}
          >
            {bloodGroup || "?"}
          </div>
          <div style={{ fontSize: "9px", opacity: 0.7, marginTop: "4px" }}>Blood Group</div>
        </div>
      </div>

      {/* Divider */}
      <div style={{ borderTop: "1px solid rgba(255,255,255,0.2)", margin: "14px 0 12px" }} />

      {/* Details grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
        {phone && (
          <div>
            <div style={{ fontSize: "9px", opacity: 0.7, fontWeight: 600, letterSpacing: "1px" }}>PHONE</div>
            <div style={{ fontSize: "13px", fontWeight: 600 }}>{phone}</div>
          </div>
        )}
        {emergencyContactPhone && (
          <div>
            <div style={{ fontSize: "9px", opacity: 0.7, fontWeight: 600, letterSpacing: "1px" }}>EMERGENCY</div>
            <div style={{ fontSize: "13px", fontWeight: 600 }}>
              {emergencyContactName ? `${emergencyContactName}: ` : ""}{emergencyContactPhone}
            </div>
          </div>
        )}
        {medicalConditions.length > 0 && (
          <div style={{ gridColumn: "span 2" }}>
            <div style={{ fontSize: "9px", opacity: 0.7, fontWeight: 600, letterSpacing: "1px", marginBottom: "6px" }}>CONDITIONS</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {medicalConditions.map((c) => (
                <span
                  key={c}
                  style={{
                    backgroundColor: "rgba(255,255,255,0.2)",
                    borderRadius: "9999px",
                    padding: "2px 10px",
                    fontSize: "11px",
                    fontWeight: 600,
                  }}
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: "12px", fontSize: "9px", opacity: 0.6, textAlign: "center" }}>
        This card is sent to hospital before you arrive
      </div>
    </div>
  );
}
