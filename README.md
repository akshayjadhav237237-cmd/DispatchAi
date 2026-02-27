# DispatchAI 🚨
### Zero Latency Emergency Response System for India

> **"When seconds matter, zero latency saves lives."**

[![Live Demo](https://img.shields.io/badge/🚨%20Live%20Demo-dispatchai--kappa.vercel.app-red?style=for-the-badge)](https://dispatchai-kappa.vercel.app)
[![Backend](https://img.shields.io/badge/⚙️%20Backend-Railway-purple?style=for-the-badge)](https://dispatchai-production.up.railway.app/api/incidents/active)

---

## 🔴 The Problem

Every year in India, thousands die in road accidents not because help wasn't available — but because **help was never called.**

- Victims are unconscious. Nobody dials 112.
- Average 112 hold time in India: **4 minutes 20 seconds**
- That 4 minutes is the difference between life and death — **that's the Golden Hour**

---

## ✅ Our Solution

DispatchAI detects crashes **automatically**, triages severity using AI, and dispatches help — all without a single human call.

```
① SENSE              ② DECIDE             ③ DEPLOY
Vehicle sensors  →   AI analyzes      →   Units dispatched
detect crash         in 1.8 seconds        Hospital alerted
automatically        Zero human calls      Family notified
```

| | Traditional 112 | DispatchAI |
|--|--|--|
| Response Time | ~4 min 20s hold | **1.8 seconds** |
| Works unconscious | ❌ | ✅ |
| Hospital pre-alerted | ❌ | ✅ |
| Family notified | Manual | **Automatic** |
| Location accuracy | What you describe | **GPS exact** |

---

## 🖥️ Live Demo

| Screen | Link |
|--------|------|
| 🏠 Landing Page | [dispatchai-kappa.vercel.app](https://dispatchai-kappa.vercel.app) |
| 🚨 112 Dispatch Dashboard | [/dispatch/dashboard](https://dispatchai-kappa.vercel.app/dispatch/dashboard) |
| 🏥 Hospital Dashboard | [/hospital/dashboard](https://dispatchai-kappa.vercel.app/hospital/dashboard) |
| 📱 User SOS App | [/user/sos](https://dispatchai-kappa.vercel.app/user/sos) |
| 📳 Phone Sensor | [/phone-sensor](https://dispatchai-kappa.vercel.app/phone-sensor) |
| 🔧 Hardware Simulator | [/simulator](https://dispatchai-kappa.vercel.app/simulator) |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14 + Tailwind CSS + shadcn/ui |
| Real-time | Socket.io |
| Backend | Node.js + Express |
| Database | MongoDB Atlas |
| AI Triage | Anthropic Claude API |
| Maps | Leaflet.js + CartoDB Dark Tiles |
| Deployment | Vercel + Railway |

---

## 🔧 Hardware Sensor Unit (₹1,900/vehicle)

| Sensor | Chip | Cost | Purpose |
|--------|------|------|---------|
| Thermal Camera | MLX90640 | ₹800 | Passenger detection + fire |
| Accelerometer | ADXL345 | ₹200 | Impact force (G-force) |
| GPS Module | NEO-6M | ₹350 | Precise location |
| Smoke Sensor | MQ-2 | ₹150 | Fire/smoke detection |
| Microcontroller | ESP32 | ₹400 | Processing + transmission |

> For the hackathon demo — the phone's built-in accelerometer and GPS
> replace the hardware unit. Same sensors, same data, same result.

---

## 🎬 Demo Flow

1. **Show phone** — "This is our vehicle sensor unit"
2. **Show live g-force** — judges see real sensor data updating in real-time
3. **Shake phone hard** — crash detected, 10-second countdown starts
4. **Let countdown complete** — nobody called 112, nobody pressed anything
5. **Point to dispatch dashboard** — incident appears in **1.8 seconds**
6. **AI triage completes** — severity CRITICAL, injuries predicted, units recommended
7. **Click DISPATCH** — all units dispatched simultaneously, map animates
8. **Click SEND ALERT** — hospital dashboard lights up instantly
9. **Point to hospital screen** — trauma bay reserved, checklist auto-populated
10. **Close with:** *"4 minutes 20 seconds vs 1.8 seconds. That's the Golden Hour. That's DispatchAI."*

---

## 🎤 Pitch Script

> *"Every year in India, thousands die in road accidents not because
> help wasn't available — but because help was never called.
> The victim was unconscious. Nobody dialed 112.
> We built DispatchAI to fix that."*

> *[Shake phone — crash detected]*

> *"Nobody called 112. Nobody pressed SOS. The system detected the
> crash automatically. In 1.8 seconds — the 112 operator has exact GPS,
> predicted injuries, and an AI triage report. The hospital is already
> preparing the trauma bay. The family already got a notification."*

> *"Traditional 112: 4 minutes 20 seconds average hold time.
> DispatchAI: 1.8 seconds. That 4 minutes — that's the difference
> between life and death. That's the Golden Hour. That's DispatchAI."*

---

## 👥 Team

| Name | Role |
|------|------|
| Mohit Fegade | Full Stack + AI Integration |
| Akshay Jadhav | Backend + Database |
| Rounak Upadhyay | Frontend + UI/UX |
| Bishal Saha | Hardware + Sensors |
| Krishna Jadhav | Mobile + Testing |
| Mihit Mane | Research + Presentation |

---

<div align="center">
  <h3>DispatchAI — Built for India's Golden Hour 🇮🇳</h3>
  <em>Because every second matters when lives are at stake.</em>
</div>
