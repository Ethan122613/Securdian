

import { adminAuth, adminDb } from "./firebase-admin.mjs";
import { hasPermission } from "./roles.mjs";

const ROLE_RANK = {
  Owner: 6,
  "Co-Owner": 5,
  "Community Manager": 4,
  Admin: 3,
  Mod: 2,
  Member: 1
};

function cleanReason(reason) {
  if (typeof reason !== "string") {
    throw new Error("A moderation reason is required.");
  }

  const cleaned = reason.trim();

  if (!cleaned || cleaned.length > 500) {
    throw new Error("Reason must be between 1 and 500 characters.");
  }

  return cleaned;
}

function validateTarget(actorUid, targetUid) {
  if (
    typeof targetUid !== "string" ||
    !targetUid.trim()
  ) {
    throw new Error("A valid target user is required.");
  }

  if (actorUid === targetUid) {
    throw new Error("You cannot moderate yourself.");
  }
}

async function getMemberRole(uid) {
  const user = await adminAuth.getUser(uid);
  return user.customClaims?.role || "Member";
}

async function authorizeModeration(
  actorUid,
  targetUid,
  permission
) {
  validateTarget(actorUid, targetUid);

  const actorRole = await getMemberRole(actorUid);
  const targetRole = await getMemberRole(targetUid);

  if (!hasPermission(actorRole, permission)) {
    throw new Error("You do not have permission to perform this action.");
  }

  const actorRank = ROLE_RANK[actorRole] || 0;
  const targetRank = ROLE_RANK[targetRole] || 0;

  if (actorRank <= targetRank) {
    throw new Error(
      "You cannot moderate someone with an equal or higher role."
    );
  }

  return { actorRole, targetRole };
}

async function writeModerationLog({
  actorUid,
  actorRole,
  targetUid,
  action,
  reason,
  expiresAt = null
}) {
  await adminDb.collection("moderationLogs").add({
    actorUid,
    actorRole,
    targetUid,
    action,
    reason,
    expiresAt,
    createdAt: new Date()
  });
}

// ================================
// WARNINGS
// ================================

export async function issueWarning(
  actorUid,
  targetUid,
  reason
) {
  reason = cleanReason(reason);

  const { actorRole } = await authorizeModeration(
    actorUid,
    targetUid,
    "moderate_chat"
  );

  const warning = {
    actorUid,
    targetUid,
    reason,
    active: true,
    createdAt: new Date()
  };

  const reference = await adminDb
    .collection("moderationWarnings")
    .add(warning);

  await writeModerationLog({
    actorUid,
    actorRole,
    targetUid,
    action: "warning",
    reason
  });

  return {
    id: reference.id,
    ...warning
  };
}

// ================================
// TIMEOUTS
// ================================

export async function timeoutMember(
  actorUid,
  targetUid,
  reason,
  durationMinutes
) {
  reason = cleanReason(reason);

  if (
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 1 ||
    durationMinutes > 40320
  ) {
    throw new Error(
      "Timeout duration must be between 1 and 40320 minutes."
    );
  }

  const { actorRole } = await authorizeModeration(
    actorUid,
    targetUid,
    "moderate_chat"
  );

  const now = new Date();

  const expiresAt = new Date(
    now.getTime() + durationMinutes * 60 * 1000
  );

  const timeout = {
    actorUid,
    targetUid,
    reason,
    durationMinutes,
    active: true,
    expiresAt,
    createdAt: now
  };

  const reference = await adminDb
    .collection("moderationTimeouts")
    .add(timeout);

  // Preserve a longer existing active timeout.
  const existingTimeouts = await adminDb
    .collection("moderationTimeouts")
    .where("targetUid", "==", targetUid)
    .where("active", "==", true)
    .get();

  let effectiveExpiry = expiresAt;

  existingTimeouts.docs.forEach(document => {
    const existingExpiry = document.data().expiresAt?.toDate
      ? document.data().expiresAt.toDate()
      : document.data().expiresAt;

    if (
      existingExpiry instanceof Date &&
      existingExpiry > effectiveExpiry
    ) {
      effectiveExpiry = existingExpiry;
    }
  });

  // Central enforcement status.
  await adminDb
    .collection("moderationStatus")
    .doc(targetUid)
    .set({
      uid: targetUid,
      timeoutUntil: effectiveExpiry,
      updatedAt: new Date()
    }, { merge: true });

  await writeModerationLog({
    actorUid,
    actorRole,
    targetUid,
    action: "timeout",
    reason,
    expiresAt: effectiveExpiry
  });

  return {
    id: reference.id,
    ...timeout,
    effectiveExpiry
  };
}

export async function removeTimeout(
  actorUid,
  targetUid,
  reason
) {
  reason = cleanReason(reason);

  const { actorRole } = await authorizeModeration(
    actorUid,
    targetUid,
    "moderate_chat"
  );

  const snapshot = await adminDb
    .collection("moderationTimeouts")
    .where("targetUid", "==", targetUid)
    .where("active", "==", true)
    .get();

  const batch = adminDb.batch();

  snapshot.docs.forEach(document => {
    batch.update(document.ref, {
      active: false,
      removedAt: new Date(),
      removedBy: actorUid
    });
  });

  batch.set(
    adminDb.collection("moderationStatus").doc(targetUid),
    {
      uid: targetUid,
      timeoutUntil: null,
      updatedAt: new Date()
    },
    { merge: true }
  );

  await batch.commit();

  await writeModerationLog({
    actorUid,
    actorRole,
    targetUid,
    action: "untimeout",
    reason
  });

  return {
    success: true,
    removed: snapshot.size
  };
}

// ================================
// BANS
// ================================

export async function banMember(
  actorUid,
  targetUid,
  reason
) {
  reason = cleanReason(reason);

  const { actorRole } = await authorizeModeration(
    actorUid,
    targetUid,
    "manage_bans"
  );

  const ban = {
    actorUid,
    targetUid,
    reason,
    active: true,
    createdAt: new Date()
  };

  const reference = await adminDb
    .collection("moderationBans")
    .add(ban);

  // Mark the account as banned for Firestore enforcement.
  await adminDb
    .collection("moderationStatus")
    .doc(targetUid)
    .set({
      uid: targetUid,
      banned: true,
      updatedAt: new Date()
    }, { merge: true });

  await writeModerationLog({
    actorUid,
    actorRole,
    targetUid,
    action: "ban",
    reason
  });

  return {
    id: reference.id,
    ...ban
  };
}

export async function unbanMember(
  actorUid,
  targetUid,
  reason
) {
  reason = cleanReason(reason);

  const { actorRole } = await authorizeModeration(
    actorUid,
    targetUid,
    "manage_bans"
  );

  const snapshot = await adminDb
    .collection("moderationBans")
    .where("targetUid", "==", targetUid)
    .where("active", "==", true)
    .get();

  const batch = adminDb.batch();

  snapshot.docs.forEach(document => {
    batch.update(document.ref, {
      active: false,
      removedAt: new Date(),
      removedBy: actorUid
    });
  });

  batch.set(
    adminDb.collection("moderationStatus").doc(targetUid),
    {
      uid: targetUid,
      banned: false,
      updatedAt: new Date()
    },
    { merge: true }
  );

  await batch.commit();

  await writeModerationLog({
    actorUid,
    actorRole,
    targetUid,
    action: "unban",
    reason
  });

  return {
    success: true,
    removed: snapshot.size
  };
}

