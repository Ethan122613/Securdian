
import { initializeApp } from "firebase/app";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "firebase/auth";

import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyCuwVa1932yCDDQv9XvEwvyKFB_TriZabY",
  authDomain: "securdian.firebaseapp.com",
  projectId: "securdian",
  storageBucket: "securdian.firebasestorage.app",
  messagingSenderId: "121406800151",
  appId: "1:406800151:web:ca138cd1d84473bde9b752",
  measurementId: "G-Q26MR15TQB"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export const rtdb = getDatabase(
  app,
  "https://securdian-default-rtdb.firebaseio.com"
);

export const authPersistence = setPersistence(
  auth,
  browserLocalPersistence
);

export default app;
