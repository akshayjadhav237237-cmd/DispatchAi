export const COLORS = {
  bg: "#060a0f",
  panel: "#0b1118",
  panel2: "#05070b",
  border: "#111827",
  red: "#ff2d2d",
  redDim: "#7f1717",
  amber: "#ffaa00",
  green: "#00ff88",
  greenDim: "#0f766e",
  blue: "#00aaff",
  blueDim: "#1d4ed8",
  cyan: "#00e5ff",
  text: "#e5e7eb",
  textDim: "#9ca3af",
};

export type EmergencyUnitType =
  | "AMBULANCE"
  | "POLICE"
  | "FIRE"
  | "AIR_AMBULANCE"
  | "HOSPITAL";

export const UNIT_TYPES: EmergencyUnitType[] = [
  "AMBULANCE",
  "POLICE",
  "FIRE",
  "AIR_AMBULANCE",
  "HOSPITAL",
];

export type SeverityLevel = "LOW" | "MODERATE" | "HIGH" | "CRITICAL";

export const SEVERITY_LEVELS: Record<
  SeverityLevel,
  { label: string; color: string }
> = {
  LOW: { label: "Low", color: "#00ff88" },
  MODERATE: { label: "Moderate", color: "#ffaa00" },
  HIGH: { label: "High", color: "#ff7a1a" },
  CRITICAL: { label: "Critical", color: "#ff2d2d" },
};

export const MAHARASHTRA_COORDS = {
  lat: 19.0048,
  lng: 73.7793,
};

// Backwards-compatible alias used by existing components
export const DEFAULT_MH_COORDS = MAHARASHTRA_COORDS;

export const MAHARASHTRA_DISTRICTS = [
  "Mumbai",
  "Pune",
  "Thane",
  "Nashik",
  "Nagpur",
  "Aurangabad",
  "Solapur",
  "Kolhapur",
  "Satara",
  "Raigad",
  "Sangli",
  "Ahmednagar",
];

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

export const EMERGENCY_NUMBER = "112";

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

