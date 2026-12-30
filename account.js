import { auth, db, authPersistence } from "./firebase.js";
import { startPresence, stopPresence } from "./presence.js";
import { openAccountPage } from "./account-page.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile,
  deleteUser
} from "firebase/auth";

import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  onSnapshot
} from "firebase/firestore";

const $ = selector => document.querySelector(selector);

let accountModal = null;
let accountMode = "login";
let authListenerVersion = 0;

let profileListener = null;
let presenceTimer = null;
let directoryProfile = null;
let presenceWriteInProgress = false;
let presenceWriteQueued = false;

function stopMemberPresence() {
  if (profileListener) {
    profileListener();
    profileListener = null;
  }

  if (presenceTimer) {
    clearInterval(presenceTimer);
    presenceTimer = null;
  }

  directoryProfile = null;
  presenceWriteQueued = false;
}

async function publishMemberPresence(user) {
  if (!user || !directoryProfile || auth.currentUser?.uid !== user.uid) return;

  if (presenceWriteInProgress) {
    presenceWriteQueued = true;
    return;
  }

  presenceWriteInProgress = true;

  try {
    await setDoc(doc(db, "memberDirectory", user.uid), {
  uid: user.uid,
  username: directoryProfile.username || "Member",
  displayName: directoryProfile.displayName || user.displayName || "Securdian User",
  photoURL: directoryProfile.photoURL || "",
  bannerURL: directoryProfile.bannerURL || "",
  bio: directoryProfile.bio || "",
  profileAccent: directoryProfile.profileAccent || "#EF4444",
  role: directoryProfile.role || "Member",
  lastSeenAt: serverTimestamp()
}, { merge: true });
  } catch (error) {
    console.error("Member presence update failed:", error);
  } finally {
    presenceWriteInProgress = false;

    if (presenceWriteQueued && auth.currentUser?.uid === user.uid) {
      presenceWriteQueued = false;
      void publishMemberPresence(user);
    }
  }
}

function startMemberPresence(user) {
  stopMemberPresence();

  if (!user) return;

  profileListener = onSnapshot(
    doc(db, "users", user.uid),
    snapshot => {
      if (!snapshot.exists() || auth.currentUser?.uid !== user.uid) return;

      directoryProfile = snapshot.data();
      void publishMemberPresence(user);

      if (!presenceTimer) {
        presenceTimer = setInterval(() => {
          void publishMemberPresence(user);
        }, 30000);
      }
    },
    error => {
      console.error("Member profile listener failed:", error);
    }
  );
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const accountStyles = document.createElement("style");
accountStyles.textContent = `
.account-modal {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(0,0,0,.78);
}
.account-panel {
  width: 100%;
  max-width: 430px;
  padding: 28px;
  color: #f5f5f5;
  background: #191919;
  border: 1px solid #333;
  border-radius: 16px;
  box-shadow: 0 20px 70px #0009;
}
.account-panel h2 {
  font-size: 22px;
  margin-bottom: 8px;
}
.account-description {
  color: #aaa;
  font-size: 13px;
  margin-bottom: 20px;
}
.account-close {
  float: right;
  border: 0;
  background: transparent;
  color: #aaa;
  font-size: 25px;
  cursor: pointer;
}
.account-panel label {
  display: block;
  margin: 14px 0 7px;
  font-size: 13px;
}
.account-panel input {
  display: block;
  width: 100%;
  padding: 12px;
  color: white;
  background: #222;
  border: 1px solid #444;
  border-radius: 9px;
  outline: none;
  box-sizing: border-box;
}
.account-panel input:focus {
  border-color: #EF4444;
}
.account-buttons {
  display: flex;
  gap: 10px;
  margin-top: 20px;
}
.account-buttons button {
  flex: 1;
  padding: 12px;
  border: 0;
  border-radius: 9px;
  font-weight: 700;
  cursor: pointer;
}
.account-primary {
  color: white;
  background: #EF4444;
}
.account-secondary {
  color: white;
  background: #333;
}
.account-google {
  width: 100%;
  padding: 12px;
  border: 1px solid #444;
  border-radius: 9px;
  background: #fff;
  color: #222;
  font-weight: 700;
  cursor: pointer;
}
.account-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 18px 0;
  color: #888;
  font-size: 12px;
}
.account-divider::before,
.account-divider::after {
  content: "";
  flex: 1;
  height: 1px;
  background: #444;
}
.account-message {
  min-height: 20px;
  margin-top: 14px;
  color: #ff8585;
  font-size: 13px;
  overflow-wrap: anywhere;
}
.account-message.success {
  color: #75d69c;
}
.account-card-action {
  border: 0;
  border-radius: 8px;
  padding: 7px 9px;
  color: white;
  background: #333;
  font-size: 11px;
  flex-shrink: 0;
  cursor: pointer;
}
.account-card-action:hover {
  background: #444;
}
.account-card.signed-in .guest-dot {
  background: #22c55e;
}
.account-card.guest .guest-dot {
  background: #eab308;
}
`;

document.head.appendChild(accountStyles);

function createAccountModal() {
  if (accountModal) return;

  accountModal = document.createElement("div");
  accountModal.className = "account-modal";

  accountModal.innerHTML = `
    <section class="account-panel">
      <button class="account-close" type="button"
        aria-label="Close">&times;</button>

      <h2 id="accountTitle">Sign in to Securdian</h2>

      <p class="account-description" id="accountDescription">
        Sign in using your username and password.
      </p>

      <button id="googleSignIn" class="account-google" type="button">
        Continue with Google
      </button>

      <div id="accountDivider" class="account-divider">OR</div>

      <form id="accountForm">
        <div id="registerFields" hidden>
          <label for="accountDisplayName">Display Name</label>
          <input id="accountDisplayName" type="text"
            maxlength="32" autocomplete="name">

          <label for="accountUsername">Username</label>
          <input id="accountUsername" type="text"
            minlength="3" maxlength="20" autocomplete="username">
        </div>

        <div id="loginFields">
          <label for="accountIdentifier">Username</label>
          <input id="accountIdentifier" type="text"
            autocomplete="username" placeholder="Enter your username">
        </div>

        <div id="contactEmailField" hidden>
          <label for="accountContactEmail">Email Address (Optional)</label>
          <input id="accountContactEmail" type="email"
            autocomplete="email" placeholder="you@example.com">
        </div>

        <label id="passwordLabel" for="accountPassword">Password</label>
        <input id="accountPassword" type="password"
          minlength="8" autocomplete="current-password"
          placeholder="At least 8 characters">

        <div class="account-buttons">
          <button class="account-primary" id="accountSubmit"
            type="submit">Sign In</button>

          <button class="account-secondary" id="accountSwitch"
            type="button">Create Account</button>
        </div>

        <div class="account-message" id="accountMessage"
          role="status" aria-live="polite"></div>
      </form>
    </section>
  `;

  document.body.appendChild(accountModal);

  accountModal.querySelector(".account-close")
    .addEventListener("click", closeAccountModal);

  accountModal.addEventListener("click", event => {
    if (event.target === accountModal) closeAccountModal();
  });

  $("#accountSwitch").addEventListener("click", () => {
    setAccountMode(accountMode === "login" ? "register" : "login");
  });

  $("#accountForm").addEventListener("submit", handleAccountSubmit);
  $("#googleSignIn").addEventListener("click", handleGoogleSignIn);
}

function setAccountMode(mode) {
  accountMode = mode;

  const registering = mode === "register";
  const googleSetup = mode === "google-setup";

  $("#accountTitle").textContent = googleSetup
    ? "Finish your Securdian account"
    : registering
      ? "Create your Securdian account"
      : "Sign in to Securdian";

  $("#accountDescription").textContent = googleSetup
    ? "Choose a unique username to finish setting up your account."
    : registering
      ? "Choose a display name and username."
      : "Sign in using your username and password.";

  $("#registerFields").hidden = !registering && !googleSetup;
  $("#loginFields").hidden = registering || googleSetup;
  $("#contactEmailField").hidden = !registering;

  $("#accountPassword").hidden = googleSetup;
  $("#passwordLabel").hidden = googleSetup;

  $("#accountUsername").required = registering || googleSetup;
  $("#accountDisplayName").required = registering || googleSetup;
  $("#accountIdentifier").required = !registering && !googleSetup;
  $("#accountPassword").required = !googleSetup;

  $("#accountSubmit").hidden = false;
  $("#accountSubmit").textContent = googleSetup
    ? "Finish Account Setup"
    : registering
      ? "Create Account"
      : "Sign In";

  $("#accountSwitch").hidden = googleSetup;
  $("#googleSignIn").hidden = registering || googleSetup;
  $("#accountDivider").hidden = registering || googleSetup;

  $("#accountSwitch").textContent = registering
    ? "I already have an account"
    : "Create Account";

  $("#accountPassword").autocomplete = registering
    ? "new-password"
    : "current-password";

  showAccountMessage("");
}

function openAccountModal() {
  createAccountModal();
  setAccountMode("login");
  accountModal.style.display = "flex";
}

function closeAccountModal() {
  if (accountModal) accountModal.style.display = "none";
}

function showAccountMessage(message, success = false) {
  const element = $("#accountMessage");
  if (!element) return;

  element.textContent = message;
  element.className = success
    ? "account-message success"
    : "account-message";
}

function getFriendlyError(error) {
  const code = error.code || error.message;

  const messages = {
    "auth/email-already-in-use": "This account is already registered.",
    "auth/invalid-email": "The account email format is invalid.",
    "auth/invalid-credential": "Incorrect username or password.",
    "auth/user-not-found": "No account was found.",
    "auth/wrong-password": "Incorrect password.",
    "auth/weak-password": "Password must contain at least 8 characters.",
    "auth/too-many-requests": "Too many attempts. Try again later.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed.",
    "auth/popup-blocked": "Your browser blocked the Google popup.",
    "auth/unauthorized-domain": "This domain is not authorized in Firebase.",
    "auth/account-exists-with-different-credential":
      "An account already exists using another sign-in method.",
    "permission-denied":
      "Firestore denied access. Check your security rules.",
    "already-exists": "That username is already taken."
  };

  return messages[code] || error.message || "Something went wrong.";
}

async function provisionMemberRole(user) {
  if (!user) {
  throw new Error("You must be signed in.");
}

  const token = await user.getIdToken();

  const apiBaseUrl = (
  globalThis.SECURDIAN_CONFIG?.API_URL || "http://localhost:3001"
).replace(/\/+$/, "");

const response = await fetch(
  `${apiBaseUrl}/api/provision-member`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      }
    }
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "Member role provisioning failed."
    );
  }

  // Refresh Firebase's token to receive the updated custom claim.
  await user.getIdToken(true);

  console.log("[Roles] Account role verified:", result.role);

  return result.role;
}

function isValidUsername(username) {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username);
}

async function registerAccount() {
  const displayName = $("#accountDisplayName").value.trim();
  const username = $("#accountUsername").value.trim();
  const contactEmail = $("#accountContactEmail").value.trim();
  const password = $("#accountPassword").value;

  if (!displayName || displayName.length > 32) {
    throw new Error("Display name must contain 1â€“32 characters.");
  }

  if (!isValidUsername(username)) {
    throw new Error("Username must be 3â€“20 letters, numbers, or underscores.");
  }

  if (password.length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  if (contactEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    throw new Error("Enter a valid email address or leave it blank.");
  }

  const usernameLower = username.toLowerCase();
  const internalEmail =
    `${usernameLower}@accounts.securdian.invalid`;

  const credential = await createUserWithEmailAndPassword(
    auth,
    internalEmail,
    password
  );

  const user = credential.user;

  try {
    await updateProfile(user, { displayName });

    await runTransaction(db, async transaction => {
      const usernameRef = doc(db, "usernames", usernameLower);
      const userRef = doc(db, "users", user.uid);

      const existing = await transaction.get(usernameRef);

      if (existing.exists()) throw new Error("already-exists");

      transaction.set(usernameRef, {
        uid: user.uid,
        username,
        usernameLower,
        createdAt: serverTimestamp()
      });

      transaction.set(userRef, {
        uid: user.uid,
        username,
        usernameLower,
        displayName,
        email: contactEmail || null,
        role: "Member",
        createdAt: serverTimestamp()
      });
        });

    await provisionMemberRole(user);

    return user;
  } catch (error) {
    try {
      await deleteUser(user);
    } catch (cleanupError) {
      console.error("Account cleanup failed:", cleanupError);
    }
    throw error;
  }
}

async function saveGoogleProfile() {
  const user = auth.currentUser;
  if (!user) throw new Error("Your Google session expired.");

  const displayName = $("#accountDisplayName").value.trim();
  const username = $("#accountUsername").value.trim();

  if (!displayName || displayName.length > 32) {
    throw new Error("Display name must contain 1â€“32 characters.");
  }

  if (!isValidUsername(username)) {
    throw new Error("Username must be 3â€“20 letters, numbers, or underscores.");
  }

  const usernameLower = username.toLowerCase();
  const usernameRef = doc(db, "usernames", usernameLower);
  const userRef = doc(db, "users", user.uid);

  await runTransaction(db, async transaction => {
    const existingProfile = await transaction.get(userRef);
    const existingUsername = await transaction.get(usernameRef);

    if (existingProfile.exists()) {
      throw new Error("profile-already-exists");
    }

    if (existingUsername.exists()) throw new Error("already-exists");

    transaction.set(usernameRef, {
      uid: user.uid,
      username,
      usernameLower,
      createdAt: serverTimestamp()
    });

    transaction.set(userRef, {
      uid: user.uid,
      username,
      usernameLower,
      displayName,
      email: user.email || null,
      role: "Member",
      createdAt: serverTimestamp()
    });
  });

    await updateProfile(user, { displayName });

  await provisionMemberRole(user);

  return user;
}

async function loginAccount() {
  const identifier = $("#accountIdentifier").value.trim();
  const password = $("#accountPassword").value;

  if (!identifier) throw new Error("Enter your username.");

  const loginEmail = identifier.includes("@")
    ? identifier
    : `${identifier.toLowerCase()}@accounts.securdian.invalid`;

  await signInWithEmailAndPassword(auth, loginEmail, password);
}

async function handleGoogleSignIn() {
  const button = $("#googleSignIn");

  button.disabled = true;
  button.textContent = "Connecting to Google...";

  try {
    await authPersistence;

    console.log("[Google] Opening authentication popup...");

const result = await signInWithPopup(auth, googleProvider);

console.log("[Google] Popup returned successfully.");
    const user = result.user;

    console.log("[Google] Authentication successful:", user.uid);

    const snapshot = await getDoc(doc(db, "users", user.uid));

    if (snapshot.exists()) {
      showAccountMessage("Welcome back to Securdian!", true);
      setTimeout(closeAccountModal, 700);
      return;
    }

    $("#accountDisplayName").value = user.displayName || "";

    setAccountMode("google-setup");
    accountModal.style.display = "flex";

    showAccountMessage(
      "Google connected! Choose your Securdian username."
    );

  } catch (error) {
    console.error("[Google] Sign-in error:", error);
    console.error("[Google] Error code:", error.code);

    showAccountMessage(getFriendlyError(error));

  } finally {
    button.disabled = false;
    button.textContent = "Continue with Google";
  }
}

async function handleAccountSubmit(event) {
  event.preventDefault();

  const button = $("#accountSubmit");
  button.disabled = true;
  button.textContent = "Please wait...";

  try {
    await authPersistence;

    if (accountMode === "register") {
      await registerAccount();
      showAccountMessage("Your account was created!", true);
    } else if (accountMode === "google-setup") {
      await saveGoogleProfile();
      showAccountMessage("Your Google account is ready!", true);
    } else {
      await loginAccount();
      showAccountMessage("Welcome back!", true);
    }

    setTimeout(closeAccountModal, 800);
  } catch (error) {
    console.error("Account error:", error);

    showAccountMessage(
      error.message === "profile-already-exists"
        ? "Your profile already exists. Please sign in again."
        : getFriendlyError(error)
    );
  } finally {
    button.disabled = false;
    button.textContent =
      accountMode === "google-setup"
        ? "Finish Account Setup"
        : accountMode === "register"
          ? "Create Account"
          : "Sign In";
  }
}

function updateSidebar(user, profile = null) {
  const card = $(".account-card");
  if (!card) return;

  const avatar = card.querySelector(".avatar");
  const name = card.querySelector(".account-info strong");
  const meta = card.querySelector(".account-info span");

  let action = card.querySelector(".account-card-action");

  if (!action) {
    action = document.createElement("button");
    action.type = "button";
    action.className = "account-card-action";
    card.appendChild(action);
  }

  if (!user) {
    card.classList.remove("signed-in");
    card.classList.add("guest");

    if (avatar) avatar.textContent = "G";
    if (name) name.textContent = "Guest User";
    if (meta) meta.textContent = "Not signed in";

    action.disabled = false;
    action.textContent = "Sign In";
    action.onclick = openAccountModal;
    return;
  }

  const displayName =
    profile?.displayName || user.displayName || "Securdian User";

  const username = profile?.username || "Member";

  card.classList.remove("guest");
  card.classList.add("signed-in");

  if (name) name.textContent = displayName;
  if (meta) meta.textContent = `@${username}`;

  if (avatar) {
    const photoURL = profile?.photoURL || "";

    if (photoURL) {
      const image = document.createElement("img");
      image.src = photoURL;
      image.alt = "Profile";
      image.style.cssText =
        "width:100%;height:100%;object-fit:cover;border-radius:50%;";
      avatar.replaceChildren(image);
    } else {
      avatar.textContent = displayName.charAt(0).toUpperCase();
    }
  }

  action.disabled = false;
  action.textContent = "Sign Out";

  action.onclick = async () => {
    action.disabled = true;
    action.textContent = "Signing out...";

    try {
  await stopPresence();
await signOut(auth);
  updateSidebar(null);

      if (signInButton) {
        signInButton.textContent = "Sign In";
      }
    } catch (error) {
      console.error("Sign out failed:", error);
      action.disabled = false;
      action.textContent = "Sign Out";
      alert("Could not sign out. Please try again.");
    }
  };
}

const signInButton = $("#signInButton");

if (signInButton) {
  signInButton.addEventListener("click", event => {
    event.preventDefault();
    event.stopImmediatePropagation();

    if (auth.currentUser) {
      openAccountPage();
    } else {
      openAccountModal();
    }
  }, true);
}

onAuthStateChanged(auth, async user => {
  const version = ++authListenerVersion;

  // Stop the previous account's heartbeat/listener before switching sessions.
  stopMemberPresence();

  if (!user) {
  void stopPresence();

  updateSidebar(null);

  if (signInButton) {
    signInButton.textContent = "Sign In";
  }

  return;
}

  if (signInButton) {
    signInButton.textContent = "Account";
  }

  try {
    const snapshot = await getDoc(doc(db, "users", user.uid));

    if (
      version !== authListenerVersion ||
      auth.currentUser?.uid !== user.uid
    ) return;

        const profile = snapshot.exists() ? snapshot.data() : null;
    updateSidebar(user, profile);

    startMemberPresence(user);
startPresence(user);

if (profile) {

      try {
        await provisionMemberRole(user);
      } catch (error) {
        console.error(
          "[Roles] Automatic role provisioning failed:",
          error
        );
      }
    }
  } catch (error) {
    if (
      version !== authListenerVersion ||
      auth.currentUser?.uid !== user.uid
    ) return;

    console.error("Could not load account profile:", error);
    updateSidebar(user);
  }
});

authPersistence.catch(error => {
  console.error("Firebase persistence error:", error);
});

console.log("Securdian account system initialized.");
