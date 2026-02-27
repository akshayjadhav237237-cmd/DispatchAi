"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Routes that belong to the user mobile app — hide the dispatch navbar on these
const USER_ROUTES = ["/sos", "/profile", "/status", "/dashboard"];

function isUserRoute(pathname: string): boolean {
  return USER_ROUTES.some(
    (r) => pathname === r || pathname.startsWith(r + "/"),
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [time, setTime] = useState<string>("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const updateTime = () => {
      setTime(
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: false,
        }),
      );
    };
    updateTime(); // initial set on mount
    const id = setInterval(updateTime, 1000);
    return () => clearInterval(id);
  }, []);

  // Don't show the dark dispatch navbar on user mobile pages
  if (isUserRoute(pathname)) return null;

  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-[color:var(--bg-panel)] h-[48px] overflow-hidden">
      {/* Subtle bottom border line */}
      <div className="absolute inset-x-0 bottom-0 h-[1px] bg-cyan-400/15" />

      {/* Very subtle sweeping scan line, animated */}
      <div
        className="absolute inset-x-0 h-4 bg-gradient-to-b from-transparent via-cyan-400/5 to-transparent blur-sm pointer-events-none"
        style={{ animation: 'scan-line 4s linear infinite' }}
      />

      <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between px-4 sm:px-6">

        {/* Left: Tactical Logo with Pulsing Dot */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center gap-2">
            <svg width="12" height="12" viewBox="0 0 12 12" className="mr-1">
              <circle cx="6" cy="6" r="4" fill="var(--color-red)" style={{ animation: 'pulse-red 2s infinite' }} />
            </svg>
            <span className="font-header text-[16px] tracking-[0.2em] text-[#e5e7eb]">
              DISPATCH<span className="text-[color:var(--color-red)]">•</span>AI
            </span>
          </div>
        </div>

        {/* Center: Live Incident Counter */}
        {mounted && (
          <div className="hidden lg:flex items-center gap-3 font-mono text-sm">
            <span className="text-[color:var(--text-dim)] uppercase tracking-wider text-[11px]">Active Incidents:</span>
            <span className="text-[color:var(--color-amber)] font-bold">14</span>
          </div>
        )}

        {/* Right: Clock + Status */}
        <div className="flex items-center gap-6 font-mono text-[12px] text-slate-300">
          <div className="hidden text-slate-300 sm:block tracking-widest tabular-nums">
            {mounted ? time : "00:00:00"}
          </div>

          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: 'var(--color-green)',
                boxShadow: 'var(--color-green-glow)',
              }}
            />
            <span className="text-[10px] uppercase tracking-[0.2em]" style={{ color: 'var(--color-green)' }}>
              CONNECTED
            </span>
          </div>

          <div className="text-[9px] text-[color:var(--text-dim)] tracking-widest px-2 border-l border-[color:var(--border-subtle)]">
            v2.0
          </div>
        </div>
      </div>
    </header>
  );
}
