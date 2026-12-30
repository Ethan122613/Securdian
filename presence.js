
import { auth, rtdb } from "./firebase.js";

import {
  ref,
  onValue,
  onDisconnect,
  set,
  push,
  get,
  serverTimestamp
} from "firebase/database";

let unsubscribeConnection = null;
let activeConnection = null;
let generation = 0;
let isConnected = false;
let connectionTask = Promise.resolve();

export async function stopPresence() {
  generation++;
  isConnected = false;

  if (unsubscribeConnection) {
    unsubscribeConnection();
    unsubscribeConnection = null;
  }

  await connectionTask;

  const connection = activeConnection;
  activeConnection = null;

  if (!connection) return;

  try {
    await set(connection, {
      state: "offline",
      last_changed: serverTimestamp()
    });

    console.log("[Presence] Connection marked offline.");
  } catch (error) {
    console.warn("[Presence] Offline update failed:", error);
  }
}

export async function startPresence(user) {
  await stopPresence();

  if (!user || auth.currentUser?.uid !== user.uid) return;

  // Clean up old online records belonging to this account.
  try {
    const statusRef = ref(rtdb, `status/${user.uid}`);
    const snapshot = await get(statusRef);

    if (snapshot.exists()) {
      const records = snapshot.val();

      for (const [connectionId, data] of Object.entries(records)) {
        if (data?.state === "online") {
          await set(ref(rtdb, `status/${user.uid}/${connectionId}`), {
            state: "offline",
            last_changed: serverTimestamp()
          });

          console.log("[Presence] Old connection cleaned:", connectionId);
        }
      }
    }
  } catch (error) {
    console.warn("[Presence] Old connection cleanup failed:", error);
  }

  if (auth.currentUser?.uid !== user.uid) return;

  const currentGeneration = generation;

  unsubscribeConnection = onValue(
    ref(rtdb, ".info/connected"),
    snapshot => {
      isConnected = snapshot.val() === true;

      if (!isConnected) return;

      connectionTask = connectionTask
        .then(async () => {
          if (generation !== currentGeneration) return;
          if (!isConnected) return;
          if (auth.currentUser?.uid !== user.uid) return;

          if (!activeConnection) {
            activeConnection = push(
              ref(rtdb, `status/${user.uid}`)
            );
          }

          const connection = activeConnection;

          await onDisconnect(connection).set({
            state: "offline",
            last_changed: serverTimestamp()
          });

          if (
            generation !== currentGeneration ||
            !isConnected ||
            auth.currentUser?.uid !== user.uid
          ) {
            return;
          }

          await set(connection, {
            state: "online",
            last_changed: serverTimestamp()
          });

          console.log("[Presence] Connection online.");
        })
        .catch(error => {
          console.error("[Presence] Update failed:", error);
        });
    },
    error => {
      console.error("[Presence] Connection error:", error);
    }
  );
}
