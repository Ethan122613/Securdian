
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { readFile } from "node:fs/promises";

let serviceAccount;

if (process.env.FIREBASE_SERVICE_ACCOUNT) {
  // Railway production credential.
  try {
    serviceAccount = JSON.parse(
      process.env.FIREBASE_SERVICE_ACCOUNT
    );
  } catch {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT is not valid JSON."
    );
  }
} else {
  // Local development credential.
  const serviceAccountUrl = new URL(
    "../../../Securdian-private/serviceAccountKey.json",
    import.meta.url
  );

  const serviceAccountText = await readFile(
    serviceAccountUrl,
    "utf8"
  );

  serviceAccount = JSON.parse(serviceAccountText);
}

if (
  !serviceAccount.project_id ||
  !serviceAccount.client_email ||
  !serviceAccount.private_key
) {
  throw new Error(
    "Firebase service account is missing required fields."
  );
}

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: cert(serviceAccount)
    });

export const adminAuth = getAuth(adminApp);
export const adminDb = getFirestore(adminApp);
