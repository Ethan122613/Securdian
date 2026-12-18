
import express from "express";
import { adminAuth } from "./firebase-admin.mjs";
import { assignRole } from "./role-service.mjs";

const app = express();
const PORT = 3001;

app.use(express.json({ limit: "20kb" }));

// Restrict browser access to your local Securdian frontend.
app.use((req, res, next) => {
  const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
  ];

  const origin = req.headers.origin;

  if (origin && allowedOrigins.includes(origin)) {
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

    res.json({
      success: true,
      user: result
    });
  } catch (error) {
    console.error("Role assignment error:", error.message);

    res.status(403).json({
      error: error.message || "Role assignment failed."
    });
  }
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`Securdian backend running on http://localhost:${PORT}`);
});
