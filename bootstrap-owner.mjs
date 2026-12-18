
import { adminAuth, adminDb } from "./firebase-admin.mjs";

async function bootstrapOwner() {
  const uid = process.env.SECURDIAN_OWNER_UID?.trim();

  if (!uid) {
    throw new Error("SECURDIAN_OWNER_UID is missing.");
  }

  const user = await adminAuth.getUser(uid);
  const profileRef = adminDb.collection("users").doc(uid);
  const profile = await profileRef.get();

  if (!profile.exists) {
    throw new Error("User profile not found. Sign in to Securdian first.");
  }

  if (user.customClaims?.role === "Owner") {
    console.log("This account is already Owner.");
    return;
  }

  const existingClaims = user.customClaims || {};

  await profileRef.update({
    role: "Owner",
    roleUpdatedAt: new Date()
  });

  await adminAuth.setCustomUserClaims(uid, {
    ...existingClaims,
    role: "Owner"
  });

  console.log("SECURDIAN OWNER ACCOUNT INITIALIZED.");
  console.log(`Owner UID: ${uid}`);
}

bootstrapOwner().catch(error => {
  console.error("OWNER INITIALIZATION FAILED:", error);
  process.exitCode = 1;
});
