# DispatchAI

**Zero Latency Emergency Response System for India — Emergency Number: 112**

## What is DispatchAI?

DispatchAI is a real-time emergency response platform that cuts the gap between crash detection and help arriving from 4 minutes to under 2 seconds. When a vehicle collision is detected — via embedded sensors (accelerometer, OBD-II, thermal camera) or a mobile phone — the system instantly transmits telemetry to a cloud server, runs AI-powered triage using Anthropic's Claude, and broadcasts assignments to dispatch operators and hospitals simultaneously over WebSockets.

The platform is built for India's road infrastructure and emergency system (112). It includes bilingual Hindi + English interfaces, vehicle numbers in MH12-AB-1234 format, GPS defaults in Maharashtra, and a hospital dashboard tuned for trauma centers in Indian cities. Every screen works together as a unified incident graph — citizen app, 112 control room, ambulance dispatch, and hospital ER all connected in a single low-latency mesh.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 (App Router), Tailwind CSS, shadcn/ui |
| Real-time | Socket.IO (WebSocket + polling fallback) |
| Backend | Node.js, Express |
| Database | MongoDB + In-Memory Fallback |
| AI Triage | Anthropic Claude (claude-sonnet-4-5) |
| Maps | Leaflet / react-leaflet |
| Sensors | Raspberry Pi 4B, MPU-6050, OBD-II ELM327, GPS u-blox, MQ-2 |

---

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Copy the example file and fill in your credentials:

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
ANTHROPIC_API_KEY=sk-ant-...          # Required: Get from console.anthropic.com
MONGODB_URI=mongodb://127.0.0.1:27017/dispatchai  # Optional: falls back to in-memory
NEXT_PUBLIC_SOCKET_URL=http://localhost:4000       # Backend server URL
NEXT_PUBLIC_MAPBOX_TOKEN=                          # Optional: Leaflet works without it
NEXT_PUBLIC_APP_URL=http://localhost:3000
CORS_ORIGIN=*
```

> **Note:** If accessing the user app on a mobile phone over LAN, set `NEXT_PUBLIC_SOCKET_URL` to your local IP (e.g., `http://192.168.1.X:4000`) and `CORS_ORIGIN=*`.

### 3. Start the Backend Server (Port 4000)

```bash
node server/index.js
```

You should see:
```
[server] DispatchAI server listening on :4000
[server] MongoDB connected.   ← or fallback warning if no Mongo
```

### 4. Start the Next.js Frontend (Port 3000)

```bash
npm run dev
```

---

## Demo Guide (Step-by-Step)

Open **four browser windows/tabs** for the best experience:

| # | URL | Who it's for |
|---|-----|-------------|
| 1 | `http://localhost:3000/` | Landing page |
| 2 | `http://localhost:3000/dispatch/dashboard` | 112 Operator |
| 3 | `http://localhost:3000/hospital/dashboard` | Hospital ER Staff |
| 4 | `http://localhost:3000/simulator` | Hardware Simulator |

### Triggering the Demo

**Option A — Demo Pill (Automated):**
1. On any page, click the **▶ DEMO MODE** pill button at bottom-right
2. Watch the step tooltip appear and advance automatically over 22 seconds
3. A crash event POSTs to the server at step 3 (~7s)
4. Dispatch dashboard flashes red and shows AI triage
5. Hospital dashboard receives alert and activates prep checklist

**Option B — Manual Simulator:**
1. Go to `/simulator`
2. Watch live sensor data stream (thermal, accelerometer, OBD-II, GPS, MQ-2)
3. Click **SEVERE CRASH** in the control panel
4. Watch sensors spike and transmission log light up

**Option C — Mobile SOS:**
1. Open `http://<your-local-IP>:3000/sos` on a phone
2. Press the large red **SOS** button
3. Watch dispatch dashboard receive the alert in real-time

---

## Hardware Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    DISPATCHAI HARDWARE STACK                    │
├──────────────┬──────────────┬───────────────┬──────────────────┤
│  RASPBERRY   │   SENSORS    │   COMM LAYER  │   CLOUD LAYER    │
│   PI 4B      │              │               │                  │
│  ┌────────┐  │  ● Thermal   │  WiFi/4G LTE  │  ┌────────────┐  │
│  │  CPU   │  │    Camera    │  ─────────►   │  │   Node.js  │  │
│  │ 1.8GHz │  │  ● MPU-6050  │  POST /api/   │  │  + Skt.IO  │  │
│  └────────┘  │    Accel.    │  crash-event  │  └─────┬──────┘  │
│  ┌────────┐  │  ● OBD-II    │               │        │ Claude  │
│  │  4GB   │  │    ELM327    │               │        ▼         │
│  │  RAM   │  │  ● GPS u-blox│               │  Broadcast to:   │
│  └────────┘  │  ● MQ-2 Gas  │               │  ● 112 Dispatch  │
│  Touch HMI   │    Sensor    │               │  ● Hospital      │
│              │              │               │  ● User App      │
└──────────────┴──────────────┴───────────────┴──────────────────┘
```

---

## Team Credits

| Role | Technology |
|------|-----------|
| AI Triage Engine | Claude (Anthropic) |
| Real-time Mesh | Socket.IO |
| Frontend Framework | Next.js 14 (App Router) |
| Mapping | Leaflet.js |
| Hardware Platform | Raspberry Pi 4B |
| Database | MongoDB |

**Hackathon 2026 — Maharashtra Grid**
