"use client";

import { useEffect, useRef } from "react";

interface DispatchedUnit {
    type: string;
    eta: string;
    status: string;
}

interface LeafletMapProps {
    incident: {
        incidentId: string;
        gps: { lat: number; lng: number };
        dispatchedUnits: DispatchedUnit[];
    } | null;
    height?: number | string;
}

const UNIT_ICON: Record<string, string> = {
    AMBULANCE: "🚑",
    POLICE: "🚓",
    FIRE: "🚒",
    AIR_AMBULANCE: "🚁",
};

const UNIT_COLOR: Record<string, string> = {
    AMBULANCE: "#ffaa00",
    POLICE: "#00aaff",
    FIRE: "#ff2d2d",
    AIR_AMBULANCE: "#00e5ff",
};

/** Interpolate unit markers toward incident every 3 seconds */
function lerp(a: number, b: number, t: number) {
    return a + (b - a) * t;
}

export default function LeafletMap({ incident, height = 400 }: LeafletMapProps) {
    const mapRef = useRef<HTMLDivElement>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mapObjRef = useRef<any>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const incidentMarkerRef = useRef<any>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const unitMarkersRef = useRef<any[]>([]);
    const unitPosRef = useRef<{ lat: number; lng: number; targetLat: number; targetLng: number }[]>([]);
    const animTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // ── Bootstrap Leaflet (SSR-safe) ───────────────────────────────────────────
    useEffect(() => {
        if (!mapRef.current) return;

        // Prevent "Map container is already initialized" error in React Strict Mode
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const container = mapRef.current as any;
        if (container._leaflet_id) return;

        let L: typeof import("leaflet");

        import("leaflet").then((mod) => {
            if (mapObjRef.current || container._leaflet_id) return; // double check after dynamic import
            L = mod.default || mod;

            // Fix default icon broken by webpack
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            delete (L.Icon.Default.prototype as any)._getIconUrl;
            L.Icon.Default.mergeOptions({
                iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
                iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
                shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
            });

            const lat = incident?.gps.lat ?? 19.0;
            const lng = incident?.gps.lng ?? 73.8;

            const map = L.map(container, {
                center: [lat, lng],
                zoom: 13,
                zoomControl: true,
                attributionControl: false,
            });

            mapObjRef.current = map;

            // Dark tile layer — CartoDB dark (free, no API key needed)
            L.tileLayer(
                "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
                {
                    maxZoom: 20,
                    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
                    subdomains: "abcd",
                }
            ).addTo(map);

            // Pulsing incident marker via DivIcon
            if (incident) {
                addIncidentMarker(L, map, lat, lng);
                addUnitMarkers(L, map, incident, lat, lng);
            }
        });

        return () => {
            if (animTimerRef.current) clearInterval(animTimerRef.current);
            if (mapObjRef.current) {
                mapObjRef.current.remove();
                mapObjRef.current = null;
                incidentMarkerRef.current = null;
                unitMarkersRef.current = [];
                unitPosRef.current = [];
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Mount only — incidentId changes handled separately

    // ── Update markers when incident changes ───────────────────────────────────
    useEffect(() => {
        if (!mapObjRef.current || !incident) return;
        import("leaflet").then((mod) => {
            const L = mod.default || mod;
            const map = mapObjRef.current;
            const lat = incident.gps.lat;
            const lng = incident.gps.lng;

            map.setView([lat, lng], 13, { animate: true });

            // Remove old markers
            incidentMarkerRef.current?.remove();
            unitMarkersRef.current.forEach((m) => m.remove());
            unitMarkersRef.current = [];
            unitPosRef.current = [];
            if (animTimerRef.current) clearInterval(animTimerRef.current);

            addIncidentMarker(L, map, lat, lng);
            addUnitMarkers(L, map, incident, lat, lng);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [incident?.incidentId]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function addIncidentMarker(L: any, map: any, lat: number, lng: number) {
        const icon = L.divIcon({
            className: "",
            html: `<div style="
        width:18px;height:18px;border-radius:50%;
        background:#ff2d2d;
        box-shadow:0 0 0 0 rgba(255,45,45,0.6);
        animation:leafPulse 1.5s ease-out infinite;
      "></div>`,
            iconSize: [18, 18],
            iconAnchor: [9, 9],
        });
        incidentMarkerRef.current = L.marker([lat, lng], { icon })
            .addTo(map)
            .bindTooltip("🚨 Incident", { permanent: false });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function addUnitMarkers(L: any, map: any, inc: LeafletMapProps["incident"], incLat: number, incLng: number) {
        if (!inc) return;
        inc.dispatchedUnits.forEach((u, i) => {
            // Start units offset from incident
            const angle = (i / inc.dispatchedUnits.length) * 2 * Math.PI;
            const offsetDeg = 0.04;
            const startLat = incLat + Math.sin(angle) * offsetDeg;
            const startLng = incLng + Math.cos(angle) * offsetDeg;

            const color = UNIT_COLOR[u.type] || "#fff";
            const emoji = UNIT_ICON[u.type] || "🚒";

            const icon = L.divIcon({
                className: "",
                html: `<div style="
          width:34px;height:34px;border-radius:50%;
          background:${color}22;
          border:2px solid ${color};
          display:flex;align-items:center;justify-content:center;
          font-size:18px;
          box-shadow:0 2px 8px ${color}55;
        ">${emoji}</div>`,
                iconSize: [34, 34],
                iconAnchor: [17, 17],
            });

            const marker = L.marker([startLat, startLng], { icon })
                .addTo(map)
                .bindTooltip(`${emoji} ${u.type} — ETA: ${u.eta}`, { permanent: false });

            unitMarkersRef.current.push(marker);
            unitPosRef.current.push({ lat: startLat, lng: startLng, targetLat: incLat, targetLng: incLng });
        });

        // Animate units toward incident every 3 seconds
        animTimerRef.current = setInterval(() => {
            unitPosRef.current.forEach((pos, i) => {
                pos.lat = lerp(pos.lat, pos.targetLat, 0.15);
                pos.lng = lerp(pos.lng, pos.targetLng, 0.15);
                unitMarkersRef.current[i]?.setLatLng([pos.lat, pos.lng]);
            });
        }, 3000);
    }

    return (
        <>
            <style>{`
        @keyframes leafPulse {
          0% { box-shadow: 0 0 0 0 rgba(255,45,45,0.7); transform: scale(1); }
          70% { box-shadow: 0 0 0 14px rgba(255,45,45,0); transform: scale(1.25); }
          100% { box-shadow: 0 0 0 0 rgba(255,45,45,0); transform: scale(1); }
        }
        .leaflet-container { background: #060a0f !important; }
        .leaflet-control-zoom a {
          background: #0b1118 !important;
          color: #e5e7eb !important;
          border-color: #111827 !important;
        }
        .leaflet-control-zoom a:hover { background: #1e293b !important; }
        .leaflet-tooltip {
          background: #0b1118 !important;
          border-color: #111827 !important;
          color: #e5e7eb !important;
          font-family: 'Share Tech Mono', monospace;
          font-size: 11px;
        }
      `}</style>
            {/* Leaflet CSS */}
            <link
                rel="stylesheet"
                href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
            />
            <div
                ref={mapRef}
                style={{
                    height: typeof height === 'number' ? `${height}px` : height,
                    width: "100%",
                    backgroundColor: "#060a0f",
                    border: "1px solid var(--border)",
                }}
            />
        </>
    );
}
