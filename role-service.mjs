
import { adminAuth, adminDb } from "./firebase-admin.mjs";
import {
  ROLES,
  hasPermission
} from "./roles.mjs";

export async function assignRole(actorUid, targetUid, newRole) {
  if (!Object.values(ROLES).includes(newRole)) {
    throw new Error("Invalid role.");
  }

  const actor = await adminAuth.getUser(actorUid);
  const target = await adminAuth.getUser(targetUid);

  const actorRole = actor.customClaims?.role || "Member";
  const targetRole = target.customClaims?.role || "Member";

  if (!hasPermission(actorRole, "manage_roles")) {
    throw new Error("You cannot manage roles.");
  }

  // Only the Owner can assign or remove Owner privileges.
  if (
    newRole === "Owner" ||
    targetRole === "Owner"
  ) {
    if (actorRole !== "Owner") {
      throw new Error("Only the Owner can manage Owner privileges.");
    }
  }

  // Co-Owners and Community Managers cannot modify each other.
  if (
    actorRole !== "Owner" &&
    ["Co-Owner", "Community Manager"].includes(targetRole)
  ) {
    throw new Error("You cannot modify this staff member.");
  }

  // Only Owner can assign Co-Owner.
  if (
    newRole === "Co-Owner" &&
    actorRole !== "Owner"
  ) {
    throw new Error("Only the Owner can assign Co-Owner.");
  }

  const existingClaims = target.customClaims || {};

  await adminAuth.setCustomUserClaims(targetUid, {
    ...existingClaims,
    role: newRole
  });

  await adminDb.collection("users").doc(targetUid).update({
    role: newRole,
    roleUpdatedAt: new Date()
  });

  return {
    uid: targetUid,
    role: newRole
  };
}
