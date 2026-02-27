export interface DemoStep {
    delay: number;        // milliseconds from sequence start
    action: string;       // internal action identifier
    description: string;  // shown in floating tooltip
}

export const DEMO_SEQUENCE: DemoStep[] = [
    {
        delay: 0,
        action: "open_simulator",
        description: "Step 1/8 — Simulator page sensors are live. Thermal, accelerometer, OBD-II, GPS, MQ-2 streaming.",
    },
    {
        delay: 5000,
        action: "trigger_crash",
        description: "Step 2/8 — Triggering SEVERE CRASH scenario. G-force spike: 15.4g. All sensors spiking.",
    },
    {
        delay: 7000,
        action: "sensors_spike",
        description: "Step 3/8 — Sensors spiked. Crash payload transmitted to DispatchAI server via POST /api/crash-event.",
    },
    {
        delay: 9000,
        action: "dispatch_receives",
        description: "Step 4/8 — Dispatch dashboard received new_incident event. Alert flashing. Claude AI triage initiated.",
    },
    {
        delay: 12000,
        action: "triage_complete",
        description: "Step 5/8 — Claude triage complete: CRITICAL severity. Injuries predicted. Hospital prep generated.",
    },
    {
        delay: 15000,
        action: "units_dispatched",
        description: "Step 6/8 — Units auto-dispatched: Ambulance ETA 4 min, Police ETA 3 min. Map animating.",
    },
    {
        delay: 18000,
        action: "hospital_alert",
        description: "Step 7/8 — Hospital dashboard received hospital_alert. Trauma checklist activated.",
    },
    {
        delay: 22000,
        action: "user_status",
        description: "Step 8/8 — User status screen shows: 'Help is coming — 4 min'. All systems operational.",
    },
];

export const DEMO_VEHICLES = ["MH12-AB-1234", "MH14-CD-5678", "DL01-XA-9999", "KA05-XY-7777"];

export const DEMO_LOCATIONS = [
    { lat: 19.0048, lng: 73.7793, address: "Mumbai Pune Expressway (Km 42)" },
    { lat: 19.1234, lng: 73.0123, address: "Navi Mumbai Highway Intersection" },
    { lat: 18.5204, lng: 73.8567, address: "Pune Station Road" },
];

/**
 * Triggers a standard demo POST to the server to simulate a zero-latency crash
 */
export async function triggerGlobalDemo(apiUrl: string = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000") {
    const loc = DEMO_LOCATIONS[Math.floor(Math.random() * DEMO_LOCATIONS.length)];
    const vn = DEMO_VEHICLES[Math.floor(Math.random() * DEMO_VEHICLES.length)];

    const payload = {
        vehicleNumber: vn,
        gps: { lat: loc.lat, lng: loc.lng, address: loc.address },
        gforce: parseFloat((8.5 + Math.random() * 7.7).toFixed(1)),
        passengers: Math.ceil(Math.random() * 4),
        engineTemp: Math.floor(200 + Math.random() * 220),
        triggerType: "AUTO",
    };

    const res = await fetch(`${apiUrl}/api/crash-event`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    if (!res.ok) {
        throw new Error(`Demo trigger failed with status ${res.status}`);
    }

    return res.json();
}
