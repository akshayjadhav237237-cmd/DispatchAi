"use client";

import { useEffect, useState, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix Leaflet marker icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

const createCustomIcon = (emoji: string, bg: string, border: string, size = 30) => {
    return L.divIcon({
        className: "custom-div-icon",
        html: `<div style="background-color: ${bg}; border: 2.5px solid ${border}; width: ${size}px; height: ${size}px; border-radius: ${size === 30 ? "50%" : "8px"}; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 2px 5px rgba(0,0,0,0.2);">${emoji}</div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        popupAnchor: [0, -size / 2]
    });
};

const createPulseIcon = () => {
    return L.divIcon({
        className: "custom-pulse-icon",
        html: `<div style="position: relative; width: 18px; height: 18px;">
             <div style="position: absolute; width: 100%; height: 100%; background: #ef4444; border: 2px solid #ffffff; border-radius: 50%; z-index: 2;"></div>
             <div style="position: absolute; width: 100%; height: 100%; background: #ef4444; border-radius: 50%; z-index: 1; animation: pulseRing 1.5s infinite ease-out;"></div>
           </div>
           <style>
             @keyframes pulseRing { 0% { transform: scale(1); opacity: 0.8; } 100% { transform: scale(2.5); opacity: 0; } }
           </style>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
        popupAnchor: [0, -9]
    });
};

const TILE_URL = "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png";

interface MainMapProps {
    center: [number, number];
    zoom: number;
    vehicleNumber: string;
    ambEtaText: string;
    ambIsEnRoute: boolean;
    etaSecs: number;
    dispatchedUnits: any[];
}

export function MainMap({ center, zoom, vehicleNumber, ambEtaText, ambIsEnRoute, etaSecs, dispatchedUnits = [] }: MainMapProps) {
    const [offset, setOffset] = useState(0);
    const [dispProgress, setDispProgress] = useState(0);
    const targetP = useRef(0);

    useEffect(() => {
        const total = Math.max(252, etaSecs);
        let p = 1 - (etaSecs / total);
        if (etaSecs === 0) p = 1;
        targetP.current = Math.min(1, Math.max(0, p));
    }, [etaSecs]);

    useEffect(() => {
        let frame: number;
        const loop = () => {
            setDispProgress(curr => {
                const diff = targetP.current - curr;
                if (Math.abs(diff) < 0.001) return targetP.current;
                return curr + diff * 0.05;
            });
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
    }, []);

    useEffect(() => {
        const t = setInterval(() => setOffset(o => o - 1), 40);
        return () => clearInterval(t);
    }, []);

    const routePath: [number, number][] = [
        [19.001, 73.754],
        [19.002, 73.762],
        [19.003, 73.771],
        center
    ];

    const fireRoute: [number, number][] = [
        [19.010, 73.785],
        [19.008, 73.782],
        center
    ];

    const polRoute: [number, number][] = [
        [18.995, 73.780],
        [18.998, 73.778],
        center
    ];

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const getPosOnRoute = (route: [number, number][], p: number): [number, number] => {
        if (p <= 0) return route[0];
        if (p >= 1) return route[route.length - 1];
        const segments = route.length - 1;
        const scaledP = p * segments;
        const segmentIndex = Math.floor(scaledP);
        const t = scaledP - segmentIndex;
        return [
            lerp(route[segmentIndex][0], route[segmentIndex + 1][0], t),
            lerp(route[segmentIndex][1], route[segmentIndex + 1][1], t)
        ];
    };

    const hasFire = dispatchedUnits.some(u => u.type === 'FIRE');
    const hasPolice = dispatchedUnits.some(u => u.type === 'POLICE');

    const currentAmbPos = getPosOnRoute(routePath, dispProgress);
    const currentFirePos = getPosOnRoute(fireRoute, Math.min(1, dispProgress * 1.15));
    const currentPolPos = getPosOnRoute(polRoute, Math.min(1, dispProgress * 1.1));

    return (
        <div style={{ width: "100%", height: "100%", position: "relative" }}>
            {/* Map Overlays */}
            <div style={{ position: "absolute", top: 12, left: 12, zIndex: 500, pointerEvents: "none", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ background: "#ffffff", padding: "6px 12px", borderRadius: "16px", fontSize: "12px", fontWeight: 700, color: "#0d1117", boxShadow: "0 2px 6px rgba(13,17,27,.1)" }}>
                    📍 Live Location — Neral, Maharashtra
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                    <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "4px 10px", borderRadius: "16px", fontSize: "11px", fontWeight: 700, color: "#16a34a", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 2px 6px rgba(13,17,27,.06)" }}>
                        <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#16a34a" }} /> GPS Lock
                    </div>
                    {ambIsEnRoute && (
                        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", padding: "4px 10px", borderRadius: "16px", fontSize: "11px", fontWeight: 700, color: "#ef4444", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 2px 6px rgba(13,17,27,.06)" }}>
                            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#ef4444", animation: "pulseDot 1.2s infinite" }} /> Ambulance En Route
                        </div>
                    )}
                </div>
            </div>

            <MapContainer center={center} zoom={zoom} zoomControl={false} style={{ width: "100%", height: "100%", background: "#e5e9f2" }}>
                <TileLayer url={TILE_URL} />

                {/* Incident Marker */}
                <Marker position={center} icon={createPulseIcon()}>
                    <Popup className="custom-popup">
                        <div style={{ fontWeight: 600, color: "#0d1117", marginBottom: 2 }}>Your Vehicle — {vehicleNumber}</div>
                        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "11px", color: "#4a5568" }}>{center[0].toFixed(4)}°N, {center[1].toFixed(4)}°E</div>
                    </Popup>
                </Marker>

                {/* Ambulance Marker */}
                {ambIsEnRoute && (
                    <>
                        <Marker position={currentAmbPos} icon={createCustomIcon('🚑', '#ffffff', '#16a34a')}>
                            <Popup className="custom-popup">
                                <div style={{ fontWeight: 600, color: "#0d1117", marginBottom: 2 }}>AMB-014 · En Route</div>
                                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "11px", color: "#ef4444", fontWeight: 700 }}>{ambEtaText}</div>
                            </Popup>
                        </Marker>

                        <Polyline positions={routePath} pathOptions={{ color: '#16a34a', weight: 4, dashArray: "10, 7", dashOffset: `${offset}` }} />
                    </>
                )}

                {/* Fire Marker */}
                {(hasFire && ambIsEnRoute) && (
                    <>
                        <Marker position={currentFirePos} icon={createCustomIcon('🚒', '#ffffff', '#ef4444')}>
                            <Popup className="custom-popup">
                                <div style={{ fontWeight: 600, color: "#0d1117", marginBottom: 2 }}>Fire Rescue Engine 9</div>
                            </Popup>
                        </Marker>
                        <Polyline positions={fireRoute} pathOptions={{ color: '#ef4444', weight: 3, dashArray: "8, 6", opacity: 0.5, dashOffset: `${offset}` }} />
                    </>
                )}

                {/* Police Marker */}
                {(hasPolice && ambIsEnRoute) && (
                    <>
                        <Marker position={currentPolPos} icon={createCustomIcon('🚓', '#ffffff', '#2563eb')}>
                            <Popup className="custom-popup">
                                <div style={{ fontWeight: 600, color: "#0d1117", marginBottom: 2 }}>Highway Patrol</div>
                            </Popup>
                        </Marker>
                        <Polyline positions={polRoute} pathOptions={{ color: '#2563eb', weight: 3, dashArray: "8, 6", opacity: 0.5, dashOffset: `${offset}` }} />
                    </>
                )}

                {/* Hospital Marker */}
                <Marker position={[19.015, 73.790]} icon={createCustomIcon('🏥', '#ffffff', '#16a34a', 32)}>
                    <Popup className="custom-popup">
                        <div style={{ fontWeight: 600, color: "#0d1117", marginBottom: 2 }}>Kasara District Hospital</div>
                        <div style={{ fontSize: "11px", color: "#16a34a", fontWeight: 600 }}>Trauma bay ready</div>
                    </Popup>
                </Marker>
            </MapContainer>
        </div>
    );
}

export function MiniMap({ center, zoom }: { center: [number, number], zoom: number }) {
    return (
        <div style={{ width: "100%", height: "100%", pointerEvents: "none" }}>
            <MapContainer center={center} zoom={zoom} zoomControl={false} dragging={false} scrollWheelZoom={false} doubleClickZoom={false} style={{ width: "100%", height: "100%", background: "#e5e9f2" }}>
                <TileLayer url={TILE_URL} />
                <Marker position={center} icon={createPulseIcon()} />
            </MapContainer>
        </div>
    );
}
