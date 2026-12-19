
import express from "express";
import { createServer } from "node:http";

import { adminAuth, adminDb } from "./firebase-admin.mjs";
import { assignRole } from "./role-service.mjs";

import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const app = express();
const server = createServer(app);

const PORT = Number(process.env.PORT) || 3001;

// Configure conservative Wisp stream limits.
wisp.options.stream_limit_per_host = 20;
wisp.options.stream_limit_total = 200;

// Keep Wisp's default private and loopback IP protections enabled.
wisp.options.allow_private_ips = false;
wisp.options.allow_loopback_ips = false;

app.use(express.json({ limit: "20kb" }));

// Allowed frontend origins.
const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://securdian.netlify.app",
  ...(process.env.FRONTEND_ORIGIN || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean)
]);

// API CORS.
app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (origin && allowedOrigins.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, OPTIONS"
  );

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

// Verify Firebase login tokens.
async function authenticate(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";

    if (!authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required."
      });
    }

    const token = authorization.slice(7);
    req.user = await adminAuth.verifyIdToken(token);

    next();
  } catch {
    return res.status(401).json({
      error: "Invalid or expired login session."
    });
  }
}

// Health check.
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    service: "Securdian Backend"
  });
});

// Automatically provision Member role for new accounts.
app.post("/api/provision-member", authenticate, async (req, res) => {
  try {
    const uid = req.user.uid;

    const userRecord = await adminAuth.getUser(uid);
    const existingClaims = userRecord.customClaims || {};

    if (existingClaims.role) {
      return res.json({
        success: true,
        role: existingClaims.role,
        alreadyAssigned: true
      });
    }

    const profileSnapshot = await adminDb
      .collection("users")
      .doc(uid)
      .get();

    if (!profileSnapshot.exists) {
      return res.status(404).json({
        error: "Account profile not found."
      });
    }

    const profile = profileSnapshot.data();

    if (profile.role !== "Member") {
      return res.status(403).json({
        error: "Automatic provisioning is only available for Member accounts."
      });
    }

    await adminAuth.setCustomUserClaims(uid, {
      ...existingClaims,
      role: "Member"
    });

    console.log(`Member role provisioned for ${uid}`);

    return res.json({
      success: true,
      role: "Member"
    });
  } catch (error) {
    console.error("Member provisioning failed:", error);

    return res.status(500).json({
      error: "Could not provision Member role."
    });
  }
});

// Secure role assignment.
app.post("/api/roles", authenticate, async (req, res) => {
  try {
    const { targetUid, role } = req.body || {};

    if (
      typeof targetUid !== "string" ||
      !targetUid.trim() ||
      typeof role !== "string"
    ) {
      return res.status(400).json({
        error: "A target user and valid role are required."
      });
    }

    const result = await assignRole(
      req.user.uid,
      targetUid.trim(),
      role
    );

    return res.json({
      success: true,
      user: result
    });
  } catch (error) {
    console.error("Role assignment error:", error.message);

    return res.status(403).json({
      error: error.message || "Role assignment failed."
    });
  }
});

// Wisp WebSocket handling.
server.on("upgrade", (req, socket, head) => {
  let pathname;

  try {
    pathname = new URL(
      req.url || "/",
      "http://localhost"
    ).pathname;
  } catch {
    socket.destroy();
    return;
  }

  if (pathname !== "/wisp/") {
    socket.destroy();
    return;
  }

  const origin = req.headers.origin;

  if (!origin || !allowedOrigins.has(origin)) {
    socket.write(
      "HTTP/1.1 403 Forbidden\r\n" +
      "Connection: close\r\n\r\n"
    );
    socket.destroy();
    return;
  }

  wisp.routeRequest(req, socket, head);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Securdian backend listening on port ${PORT}`);
});
