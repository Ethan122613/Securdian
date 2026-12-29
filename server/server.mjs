

import { createHmac, timingSafeEqual } from "node:crypto";
import express from "express";
import { createServer } from "node:http";

import { adminAuth, adminDb } from "./firebase-admin.mjs";
import { assignRole } from "./role-service.mjs";
import { hasPermission, getRoleFromClaims } from "./roles.mjs";

import {
  issueWarning,
  timeoutMember,
  removeTimeout,
  banMember,
  unbanMember
} from "./moderation-service.mjs";

import { server as wisp } from "@mercuryworkshop/wisp-js/server";

const app = express();
const server = createServer(app);

const PORT = Number(process.env.PORT) || 3001;

// Wisp stream limits.
wisp.options.stream_limit_per_host = 20;
wisp.options.stream_limit_total = 200;

wisp.options.allow_private_ips = false;
wisp.options.allow_loopback_ips = false;

app.use(express.json({
  limit: "20kb",
  verify: (req, res, buffer) => {
    req.rawBody = Buffer.from(buffer);
  }
}));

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

// Firebase authentication middleware.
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
// ======================================
// GitHub Actions Discord Notifications
// ======================================

app.post("/api/github/webhook", async (req, res) => {
  try {
    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;
    const botToken = process.env.DISCORD_BOT_TOKEN;
    const channelId = process.env.DISCORD_CHANNEL_ID;

    if (!webhookSecret || !botToken || !channelId) {
      return res.status(500).json({
        error: "GitHub notification configuration is incomplete."
      });
    }

    // Verify GitHub webhook signature.
    const signature = req.headers["x-hub-signature-256"];

    if (
      typeof signature !== "string" ||
      !/^sha256=[a-f0-9]{64}$/i.test(signature) ||
      !req.rawBody
    ) {
      return res.status(401).json({
        error: "Invalid webhook signature."
      });
    }

    const expectedSignature = createHmac(
      "sha256",
      webhookSecret
    )
      .update(req.rawBody)
      .digest();

    const receivedSignature = Buffer.from(
      signature.slice(7),
      "hex"
    );

    if (
      receivedSignature.length !== expectedSignature.length ||
      !timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      return res.status(401).json({
        error: "Webhook signature verification failed."
      });
    }

    // Only monitor the Securdian repository.
    if (
      req.headers["x-github-event"] !== "workflow_run" ||
      req.body.repository?.full_name !== "Ethan122613/Securdian"
    ) {
      return res.sendStatus(204);
    }

    const action = req.body.action;
    const workflow = req.body.workflow_run;

    if (
      !workflow ||
      !["requested", "in_progress", "completed"].includes(action)
    ) {
      return res.sendStatus(204);
    }

    let status;
    let color;

    if (action === "requested") {
      status = "QUEUED";
      color = 0x3498DB;
    } else if (action === "in_progress") {
      status = "IN PROGRESS";
      color = 0x3498DB;
    } else if (workflow.conclusion === "success") {
      status = "SUCCESS";
      color = 0x2ECC71;
    } else if (workflow.conclusion === "failure") {
      status = "FAILED";
      color = 0xE74C3C;
    } else if (workflow.conclusion === "cancelled") {
      status = "CANCELLED";
      color = 0x95A5A6;
    } else {
      status = String(workflow.conclusion || "COMPLETED")
        .toUpperCase();
      color = 0xF39C12;
    }

    const embed = {
      title: `GitHub Actions · ${status}`,
      description: `**${workflow.name || "Workflow"}**`,
      color,
      fields: [
        {
          name: "Repository",
          value: "Ethan122613/Securdian",
          inline: true
        },
        {
          name: "Branch",
          value: workflow.head_branch || "Unknown",
          inline: true
        },
        {
          name: "Triggered by",
          value: workflow.actor?.login || "Unknown",
          inline: true
        },
        {
          name: "Run",
          value: `#${workflow.run_number || "Unknown"}`,
          inline: true
        },
        {
          name: "Event",
          value: workflow.event || "Unknown",
          inline: true
        }
      ],
      url: workflow.html_url,
      footer: {
        text: "Securdian Actions Monitor"
      },
      timestamp: new Date().toISOString()
    };

    const discordResponse = await fetch(
      `https://discord.com/api/v10/channels/${channelId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bot ${botToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          embeds: [embed]
        })
      }
    );

    if (!discordResponse.ok) {
      const errorText = await discordResponse.text();

      console.error(
        "[GitHub Notifications] Discord error:",
        discordResponse.status,
        errorText
      );

      return res.status(502).json({
        error: "Discord message delivery failed."
      });
    }

    console.log(
      `[GitHub Notifications] ${workflow.name}: ${status}`
    );

    return res.json({
      success: true,
      status
    });

  } catch (error) {
    console.error("[GitHub Notifications] Error:", error);

    return res.status(500).json({
      error: "Unable to process GitHub notification."
    });
  }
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

// ================================
// SECURDIAN MODERATION API
// ================================

function moderationError(res, error) {
  console.error("Moderation error:", error.message);

  return res.status(403).json({
    success: false,
    error: error.message || "Moderation action failed."
  });
}

// Issue warning.
app.post("/api/moderation/warn", authenticate, async (req, res) => {
  try {
    const { targetUid, reason } = req.body || {};

    const result = await issueWarning(
      req.user.uid,
      targetUid,
      reason
    );

    return res.json({
      success: true,
      warning: result
    });
  } catch (error) {
    return moderationError(res, error);
  }
});

// Timeout member.
app.post("/api/moderation/timeout", authenticate, async (req, res) => {
  try {
    const { targetUid, reason, durationMinutes } = req.body || {};

    const result = await timeoutMember(
      req.user.uid,
      targetUid,
      reason,
      durationMinutes
    );

    return res.json({
      success: true,
      timeout: result
    });
  } catch (error) {
    return moderationError(res, error);
  }
});

// Remove timeout.
app.post("/api/moderation/untimeout", authenticate, async (req, res) => {
  try {
    const { targetUid, reason } = req.body || {};

    const result = await removeTimeout(
      req.user.uid,
      targetUid,
      reason
    );

    return res.json(result);
  } catch (error) {
    return moderationError(res, error);
  }
});

// Ban member.
app.post("/api/moderation/ban", authenticate, async (req, res) => {
  try {
    const { targetUid, reason } = req.body || {};

    const result = await banMember(
      req.user.uid,
      targetUid,
      reason
    );

    return res.json({
      success: true,
      ban: result
    });
  } catch (error) {
    return moderationError(res, error);
  }
});

// Unban member.
app.post("/api/moderation/unban", authenticate, async (req, res) => {
  try {
    const { targetUid, reason } = req.body || {};

    const result = await unbanMember(
      req.user.uid,
      targetUid,
      reason
    );

    return res.json(result);
  } catch (error) {
    return moderationError(res, error);
  }
});


// ================================
// CURRENT MEMBER MODERATION STATUS
// ================================

app.get("/api/moderation/status", authenticate, async (req, res) => {
  try {
    const uid = req.user.uid;

    const statusSnapshot = await adminDb
      .collection("moderationStatus")
      .doc(uid)
      .get();

    const status = statusSnapshot.exists
      ? statusSnapshot.data()
      : {};

    let punishment = null;

    if (status.banned === true) {
      const banSnapshot = await adminDb
        .collection("moderationBans")
        .where("targetUid", "==", uid)
        .where("active", "==", true)
        .get();

      const latestBan = banSnapshot.docs
        .map(document => document.data())
        .sort((a, b) => {
          const aTime = a.createdAt?.toMillis?.() || 0;
          const bTime = b.createdAt?.toMillis?.() || 0;
          return bTime - aTime;
        })[0];

      punishment = {
        type: "ban",
        reason: latestBan?.reason || "No reason provided."
      };
    } else if (status.timeoutUntil) {
      const timeoutUntil = status.timeoutUntil.toDate
        ? status.timeoutUntil.toDate()
        : new Date(status.timeoutUntil);

      if (
        !Number.isNaN(timeoutUntil.getTime()) &&
        timeoutUntil.getTime() > Date.now()
      ) {
        const timeoutSnapshot = await adminDb
          .collection("moderationTimeouts")
          .where("targetUid", "==", uid)
          .where("active", "==", true)
          .get();

        const latestTimeout = timeoutSnapshot.docs
          .map(document => document.data())
          .filter(timeout => {
            const expiry = timeout.expiresAt?.toDate
              ? timeout.expiresAt.toDate()
              : new Date(timeout.expiresAt);

            return expiry.getTime() > Date.now();
          })
          .sort((a, b) => {
            const aTime = a.createdAt?.toMillis?.() || 0;
            const bTime = b.createdAt?.toMillis?.() || 0;
            return bTime - aTime;
          })[0];

        punishment = {
          type: "timeout",
          reason: latestTimeout?.reason || "No reason provided.",
          timeoutUntil: timeoutUntil.toISOString()
        };
      }
    }

    return res.json({
      success: true,
      punishment
    });
  } catch (error) {
    console.error("Moderation status lookup failed:", error);

    return res.status(500).json({
      success: false,
      error: "Could not retrieve moderation status."
    });
  }
});


app.post("/api/moderation/appeal", authenticate, async (req, res) => {
  try {
    const uid = req.user.uid;
    const message = typeof req.body?.message === "string"
      ? req.body.message.trim()
      : "";

    if (message.length < 20 || message.length > 2000) {
      return res.status(400).json({
        success: false,
        error: "Appeals must be between 20 and 2000 characters."
      });
    }

    const statusSnapshot = await adminDb
      .collection("moderationStatus")
      .doc(uid)
      .get();

    if (!statusSnapshot.exists ||
        statusSnapshot.data().banned !== true) {
      return res.status(403).json({
        success: false,
        error: "Your account does not have an active ban."
      });
    }

    const existingAppeals = await adminDb
      .collection("moderationAppeals")
      .where("uid", "==", uid)
      .where("status", "==", "pending")
      .get();

    if (!existingAppeals.empty) {
      return res.status(409).json({
        success: false,
        error: "You already have a pending appeal."
      });
    }

    const appeal = {
      uid,
      message,
      status: "pending",
      createdAt: new Date(),
      reviewedAt: null,
      reviewedBy: null,
      staffResponse: null
    };

    const reference = await adminDb
      .collection("moderationAppeals")
      .add(appeal);

    return res.json({
      success: true,
      appealId: reference.id,
      message: "Your appeal has been submitted."
    });
  } catch (error) {
    console.error("Appeal submission failed:", error);

    return res.status(500).json({
      success: false,
      error: "Could not submit your appeal."
    });
  }
});


// ================================
// STAFF APPEAL REVIEWS
// ================================

// Retrieve pending appeals.
app.get("/api/moderation/appeals", authenticate, async (req, res) => {
  try {
    const staffRecord = await adminAuth.getUser(req.user.uid);
    const staffRole = getRoleFromClaims(staffRecord.customClaims || {});

    if (!hasPermission(staffRole, "manage_bans")) {
      return res.status(403).json({
        success: false,
        error: "You do not have permission to review appeals."
      });
    }

    const snapshot = await adminDb
      .collection("moderationAppeals")
      .where("status", "==", "pending")
      .limit(100)
      .get();

    const appeals = snapshot.docs.map(document => {
      const data = document.data();

      return {
        id: document.id,
        uid: data.uid,
        message: data.message,
        status: data.status,
        createdAt: data.createdAt?.toDate
          ? data.createdAt.toDate().toISOString()
          : null
      };
    });

    appeals.sort((a, b) =>
      new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    return res.json({
      success: true,
      appeals
    });
  } catch (error) {
    console.error("Appeal retrieval failed:", error);

    return res.status(500).json({
      success: false,
      error: "Could not retrieve appeals."
    });
  }
});

// Approve or reject an appeal.
app.post(
  "/api/moderation/appeals/:appealId/review",
  authenticate,
  async (req, res) => {
    try {
      const staffRecord = await adminAuth.getUser(req.user.uid);
      const staffRole = getRoleFromClaims(staffRecord.customClaims || {});

      if (!hasPermission(staffRole, "manage_bans")) {
        return res.status(403).json({
          success: false,
          error: "You do not have permission to review appeals."
        });
      }

      const decision = req.body?.decision;

      const staffResponse =
        typeof req.body?.staffResponse === "string"
          ? req.body.staffResponse.trim()
          : "";

      if (!["approved", "rejected"].includes(decision)) {
        return res.status(400).json({
          success: false,
          error: "Invalid appeal decision."
        });
      }

      if (staffResponse.length > 1000) {
        return res.status(400).json({
          success: false,
          error: "Staff responses cannot exceed 1000 characters."
        });
      }

      const appealRef = adminDb
        .collection("moderationAppeals")
        .doc(req.params.appealId);

      const appealSnapshot = await appealRef.get();

      if (!appealSnapshot.exists) {
        return res.status(404).json({
          success: false,
          error: "Appeal not found."
        });
      }

      const appeal = appealSnapshot.data();

      if (appeal.status !== "pending") {
        return res.status(409).json({
          success: false,
          error: "This appeal has already been reviewed."
        });
      }

      if (decision === "approved") {
        await unbanMember(
          req.user.uid,
          appeal.uid,
          staffResponse || "Appeal approved"
        );
      }

      await appealRef.update({
        status: decision,
        reviewedAt: new Date(),
        reviewedBy: req.user.uid,
        staffResponse
      });

      return res.json({
        success: true,
        decision,
        message: decision === "approved"
          ? "Appeal approved. Member unbanned."
          : "Appeal rejected. Ban remains active."
      });
    } catch (error) {
      console.error("Appeal review failed:", error);

      return moderationError(res, error);
    }
  }
);


// ================================
// WISP WEBSOCKET HANDLING
// ================================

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
