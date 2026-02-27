import { ReactNode } from "react";

interface SensorCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  accent?: "red" | "amber" | "green" | "cyan" | "blue";
}

const ACCENT_CLASSES: Record<NonNullable<SensorCardProps["accent"]>, string> = {
  red: "border-[#ff2d2d]/60 text-[#ffb3b3]",
  amber: "border-[#ffaa00]/60 text-[#ffecb3]",
  green: "border-[#00ff88]/60 text-[#b2ffe0]",
  cyan: "border-[#00e5ff]/60 text-[#b3f5ff]",
  blue: "border-[#00aaff]/60 text-[#b3e5ff]",
};

export default function SensorCard({
  label,
  value,
  unit,
  accent = "cyan",
}: SensorCardProps) {
  return (
    <div className="sensor-value">
      <div className="label">{label}</div>
      <div
        className={`value flex items-baseline gap-1 font-mono text-sm ${
          ACCENT_CLASSES[accent]
        }`}
      >
        <span>{value}</span>
        {unit ? (
          <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
            {unit}
          </span>
        ) : null}
      </div>
    </div>
  );
}

