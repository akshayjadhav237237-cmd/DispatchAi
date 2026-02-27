"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const PHASES = [
  { id: "user", label: "User Grid", match: "/user" },
  { id: "dispatch", label: "Dispatch Control", match: "/dispatch" },
  { id: "hospital", label: "Hospital Intake", match: "/hospital" },
];

function getActivePhase(pathname: string): string | null {
  if (pathname === "/" || pathname === "/dashboard") return "user";
  const phase = PHASES.find((p) => pathname.startsWith(p.match));
  return phase?.id ?? null;
}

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
        }),
      );
    };
    updateTime(); // initial set on mount
    const id = setInterval(updateTime, 1000);
    return () => clearInterval(id);
  }, []);

  // Don't show the dark dispatch navbar on user mobile pages
  if (isUserRoute(pathname)) return null;

  const activePhase = getActivePhase(pathname);

  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[color:var(--border)] bg-[color:var(--panel2)]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-10">
        {/* Left: Logo */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[color:var(--red)] shadow-[0_0_18px_rgba(255,45,45,0.9)]" />
            <span className="font-header text-xs uppercase tracking-[0.4em] text-[color:var(--text)]">
              DISPATCH
              <span className="text-[color:var(--red)]">•</span>
              AI
            </span>
          </div>
        </div>

        {/* Center: Phases */}
        <nav className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.25em] text-slate-400 sm:flex">
          {PHASES.map((phase) => {
            const isActive = activePhase === phase.id;
            return (
              <div
                key={phase.id}
                className={`flex items-center gap-2 border px-3 py-1 transition ${isActive
                  ? "border-cyan-400/80 bg-cyan-400/10 text-cyan-200"
                  : "border-slate-800 bg-slate-950/60 hover:border-slate-600"
                  }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-cyan-400" : "bg-slate-600"
                    }`}
                />
                <span>{phase.label}</span>
              </div>
            );
          })}
        </nav>

        {/* Right: Clock + Status */}
        <div className="flex items-center gap-3 font-mono text-[11px] text-slate-300">
          <div className="hidden text-xs text-slate-400 sm:block">
            IST • {mounted ? time : ""}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="status-dot" />
            <span className="text-[10px] uppercase tracking-[0.25em] text-slate-400">
              Grid Stable
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
