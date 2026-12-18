
import { initializeApp, cert, getApps } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import serviceAccount from "../../../Securdian-private/serviceAccountKey.json"
  with { type: "json" };

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: cert(serviceAccount)
    });

export const adminAuth = getAuth(adminApp);
export const adminDb = getFirestore(adminApp);
