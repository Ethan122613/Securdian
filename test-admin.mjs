
import { adminAuth, adminDb } from "./firebase-admin.mjs";

async function testFirebaseAdmin() {
  try {
    await adminAuth.listUsers(1);

    await adminDb.collection("system").doc("connection-test").set({
      connected: true,
      testedAt: new Date()
    });

    console.log("SECURDIAN FIREBASE ADMIN CONNECTED");
  } catch (error) {
    console.error("FIREBASE ADMIN ERROR:", error);
    process.exitCode = 1;
  }
}

testFirebaseAdmin();
