interface MapViewProps {
  lat: number;
  lng: number;
  label?: string;
}

export default function MapView({ lat, lng, label }: MapViewProps) {
  return (
    <div className="panel border border-slate-800/80">
      <div className="panel-header">
        <div className="panel-header-title">Incident / Map Grid</div>
        <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-slate-400">
          {label ?? "Maharashtra • Telemetry Projection"}
        </span>
      </div>
      <div className="mt-4 h-56 bg-gradient-to-br from-slate-950 via-slate-900 to-black">
        <div className="relative h-full w-full overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,229,255,0.23),transparent_55%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(15,23,42,0.8)_1px,transparent_1px),linear-gradient(to_bottom,rgba(15,23,42,0.8)_1px,transparent_1px)] bg-[size:36px_36px]" />
          <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#ff2d2d] bg-[#ff2d2d]/80 shadow-[0_0_20px_rgba(255,45,45,0.9)]" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3">
            <div className="flex items-center justify-between font-mono text-[10px] text-slate-300">
              <span className="uppercase tracking-[0.25em] text-slate-400">
                GPS • Maharashtra
              </span>
              <span>
                {lat.toFixed(4)}, {lng.toFixed(4)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

