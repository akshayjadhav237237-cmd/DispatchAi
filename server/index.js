import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "http";
import { Server as SocketServer } from "socket.io";
import mongoose from "mongoose";
import crashRoutes from "./routes/crash.js";
import statusRoutes from "./routes/status.js";

const app = express();
const server = http.createServer(app);

const corsOrigin = process.env.CORS_ORIGIN || "*";

const io = new SocketServer(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

app.set("io", io);

app.use(
  cors({
    origin: corsOrigin,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true
  }),
);
app.use(express.json());

// Health endpoint
app.get("/health", (req, res) => {
  res.json({ db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// MongoDB
const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  // eslint-disable-next-line no-console
  console.warn("[server] MONGODB_URI not set — running in in-memory fallback mode.");
} else {
  mongoose
    .connect(mongoUri)
    .then(() => {
      // eslint-disable-next-line no-console
      console.log("[server] MongoDB connected.");
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error("[server] MongoDB connection error — falling back to in-memory store:", err.message);
    });
}

// Socket.io connection handler
let connectedClients = 0;

io.on("connection", (socket) => {
  connectedClients += 1;
  // eslint-disable-next-line no-console
  console.log(`[socket] Client connected: ${socket.id} (total=${connectedClients})`);

  socket.on("join_room", (room) => {
    if (typeof room === "string" && room.length > 0) {
      socket.join(room);
      // eslint-disable-next-line no-console
      console.log(`[socket] ${socket.id} joined room: ${room}`);
    }
  });

  socket.on("manual_sos", (data) => {
    // Forward manual SOS to dispatch operators immediately
    io.to("dispatch_operators").emit("new_incident", data);
  });

  socket.on("dispatch_unit", (data) => {
    // unit_dispatched -> all rooms for incident
    if (data.incidentId) {
      io.to(`vehicle_${data.vehicleNumber || data.incidentId}`).emit("unit_dispatched", data);
      io.to("dispatch_operators").emit("unit_dispatched", data);
      io.to("hospital_staff").emit("unit_dispatched", data);
      io.to("dispatch_operators").emit("unit_status_update", { unitId: data.unitId || "AMB-014", status: "EN_ROUTE", incidentId: data.incidentId });
    }
  });

  socket.on("send_hospital_alert", (data) => {
    io.to("hospital_staff").emit("hospital_alert", data);
  });

  socket.on("resolve_incident", (data) => {
    io.emit("incident_resolved", data);
  });

  socket.on("disconnect", () => {
    connectedClients = Math.max(0, connectedClients - 1);
    // eslint-disable-next-line no-console
    console.log(`[socket] Client disconnected: ${socket.id} (total=${connectedClients})`);
  });
});

// Routes
app.use("/api", crashRoutes);
app.use("/api", statusRoutes);

// Global error handler
app.use((err, _req, res, _next) => {
  // eslint-disable-next-line no-console
  console.error("[server] Unhandled error:", err);
  res.status(500).json({ ok: false, error: "Internal server error" });
});

const port = Number(process.env.PORT) || 4000;

server.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`[server] DispatchAI server listening on :${port}`);
  io.emit("server_ready", { startedAt: new Date().toISOString() });
});

export { io };
