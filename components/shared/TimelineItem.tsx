interface TimelineItemProps {
  label: string;
  timestamp: string;
  active?: boolean;
}

export default function TimelineItem({
  label,
  timestamp,
  active = false,
}: TimelineItemProps) {
  return (
    <div className="flex items-center gap-3 font-mono text-[11px] text-slate-300">
      <div
        className={`relative flex h-6 w-6 items-center justify-center border text-[10px] ${
          active
            ? "border-cyan-400 bg-cyan-500/10 text-cyan-300"
            : "border-slate-700 bg-slate-900 text-slate-400"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
      </div>
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="uppercase tracking-[0.24em] text-slate-400">
          {label}
        </span>
        <span className="text-[10px] text-slate-500">{timestamp}</span>
      </div>
    </div>
  );
}

