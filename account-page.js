
import { auth, db } from "./firebase.js";
import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp
} from "firebase/firestore";

const $ = selector => document.querySelector(selector);

const SECURDIAN_LOGO =
  "https://www.image2url.com/r2/default/images/1797115058679-60c98077-c32e-49c1-9d88-b334948d4a26.jpg";

let profile = {};

const styles = document.createElement("style");

styles.textContent = `
#securdianAccountPage {
  position: fixed;
  inset: 0;
  z-index: 11000;
  display: none;
  overflow-y: auto;
  background: #101010;
  color: #f5f5f5;
  padding: 28px;
  box-sizing: border-box;
  font-family: Arial, sans-serif;
}

.account-page-inner {
  max-width: 950px;
  margin: auto;
}

.account-page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 15px;
  margin-bottom: 25px;
}

.account-page-brand {
  display: flex;
  align-items: center;
  gap: 13px;
}

.account-page-logo {
  width: 52px;
  height: 52px;
  object-fit: cover;
  border-radius: 13px;
  flex-shrink: 0;
}

.account-page-brand h1 {
  margin: 0;
}

.account-page-header button,
.account-page-button {
  border: 0;
  border-radius: 9px;
  padding: 11px 16px;
  color: white;
  background: #333;
  cursor: pointer;
}

.account-page-header button:hover,
.account-page-button:hover {
  filter: brightness(1.15);
}

.account-page-button.primary {
  background: #EF4444;
}

.account-page-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 22px;
}

.account-page-tabs button {
  border: 1px solid #393939;
  border-radius: 9px;
  background: #202020;
  color: white;
  padding: 11px 18px;
  cursor: pointer;
}

.account-page-tabs button.active {
  background: #EF4444;
  border-color: #EF4444;
}

.account-page-card {
  background: #191919;
  border: 1px solid #333;
  border-radius: 15px;
  padding: 22px;
  margin-bottom: 18px;
}

.account-page-card h3 {
  margin-top: 0;
}

.account-page-card label {
  display: block;
  margin: 15px 0 7px;
  font-size: 13px;
  color: #ccc;
}

.account-page-card input,
.account-page-card textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  padding: 12px;
  border-radius: 9px;
  border: 1px solid #444;
  background: #222;
  color: white;
  outline: none;
}

.account-page-card input:focus,
.account-page-card textarea:focus {
  border-color: #EF4444;
}

.account-page-card input:disabled {
  opacity: .65;
  cursor: not-allowed;
}

.account-page-card input[type="color"] {
  height: 48px;
  padding: 5px;
}

.account-page-card textarea {
  min-height: 90px;
  resize: vertical;
}

.account-preview-banner {
  height: 170px;
  border-radius: 12px;
  background: #333 center/cover no-repeat;
  margin-bottom: -40px;
}

.account-preview-avatar {
  width: 90px;
  height: 90px;
  border: 5px solid #191919;
  border-radius: 50%;
  object-fit: cover;
  background: #333;
  position: relative;
}

.account-preview-info {
  padding: 10px 5px 18px;
}

.account-preview-info h2 {
  margin: 5px 0;
}

.account-preview-info p {
  color: #aaa;
  margin: 5px 0;
  overflow-wrap: anywhere;
}

.account-page-message {
  min-height: 20px;
  margin-top: 12px;
  font-size: 13px;
  color: #75d69c;
}

.account-page-message.error {
  color: #ff8585;
}

.account-page-muted {
  color: #aaa;
  font-size: 13px;
}

.account-page-section[hidden] {
  display: none;
}

@media(max-width:600px) {
  #securdianAccountPage {
    padding: 15px;
  }

  .account-page-logo {
    width: 43px;
    height: 43px;
  }

  .account-page-header {
    align-items: flex-start;
  }

  .account-preview-banner {
    height: 120px;
  }

  .account-page-card {
    padding: 17px;
  }
}
`;

document.head.appendChild(styles);

function createPage() {
  if ($("#securdianAccountPage")) return;

  const page = document.createElement("div");
  page.id = "securdianAccountPage";

  page.innerHTML = `
    <div class="account-page-inner">

      <header class="account-page-header">
        <div class="account-page-brand">
          <img
            class="account-page-logo"
            src="${SECURDIAN_LOGO}"
            alt="SECURDIAN Logo"
          >

          <div>
            <h1>Account</h1>
            <p class="account-page-muted">
              Manage your Securdian profile and account.
            </p>
          </div>
        </div>

        <button id="closeAccountPage" type="button">
          Close
        </button>
      </header>

      <nav class="account-page-tabs">
        <button class="active" data-tab="profile" type="button">
          Profile
        </button>

        <button data-tab="appearance" type="button">
          Appearance
        </button>

        <button data-tab="security" type="button">
          Account & Security
        </button>
      </nav>

      <section class="account-page-section" id="profileSection">

        <div class="account-page-card">
          <h3>Profile Preview</h3>

          <div
            class="account-preview-banner"
            id="previewBanner"
          ></div>

          <img
            class="account-preview-avatar"
            id="previewAvatar"
            alt="Profile picture"
          >

          <div class="account-preview-info">
            <h2 id="previewName">Your Name</h2>
            <p id="previewUsername">@username</p>
            <p id="previewBio">Your bio will appear here.</p>
          </div>
        </div>

        <div class="account-page-card">
          <h3>Profile Information</h3>

          <label for="profileDisplayName">
            Display Name
          </label>

          <input
            id="profileDisplayName"
            maxlength="32"
            placeholder="Your display name"
          >

          <label for="profileUsername">
            Username
          </label>

          <input id="profileUsername" disabled>

          <label for="profileBio">
            Bio
          </label>

          <textarea
            id="profileBio"
            maxlength="200"
            placeholder="Tell people about yourself"
          ></textarea>
        </div>

        <div class="account-page-card">
          <h3>Profile Images</h3>

          <label for="profilePictureURL">
            Profile Picture URL
          </label>

          <input
            id="profilePictureURL"
            type="url"
            placeholder="https://example.com/profile.png"
          >

          <label for="profileBannerURL">
            Banner Image URL
          </label>

          <input
            id="profileBannerURL"
            type="url"
            placeholder="https://example.com/banner.png"
          >

          <p class="account-page-muted">
            Use publicly accessible HTTPS image links.
            Your image links are saved to your Firebase profile.
          </p>
        </div>

      </section>

      <section
        class="account-page-section"
        id="appearanceSection"
        hidden
      >
        <div class="account-page-card">
          <h3>Profile Appearance</h3>

          <label for="profileAccent">
            Profile Accent Color
          </label>

          <input
            id="profileAccent"
            type="color"
            value="#EF4444"
          >

          <p class="account-page-muted">
            Choose the accent color used on your profile.
          </p>
        </div>
      </section>

      <section
        class="account-page-section"
        id="securitySection"
        hidden
      >
        <div class="account-page-card">
          <h3>Account Information</h3>

          <p id="securityEmail">Email: Loading...</p>
          <p id="securityProvider">Sign-in method: Loading...</p>
          <p id="securityUID">Account ID: Loading...</p>

          <p class="account-page-muted">
            Your username cannot currently be changed.
            Password and Google sign-in are managed by Firebase.
          </p>
        </div>
      </section>

      <div class="account-page-card">
        <button
          class="account-page-button primary"
          id="saveAccountProfile"
          type="button"
        >
          Save Changes
        </button>

        <div
          class="account-page-message"
          id="accountPageMessage"
          role="status"
          aria-live="polite"
        ></div>
      </div>

    </div>
  `;

  document.body.appendChild(page);

  $("#closeAccountPage").addEventListener(
    "click",
    closeAccountPage
  );

  page.querySelectorAll("[data-tab]").forEach(button => {
    button.addEventListener("click", () => {
      const selected = button.dataset.tab;

      page.querySelectorAll("[data-tab]").forEach(tab => {
        tab.classList.toggle("active", tab === button);
      });

      $("#profileSection").hidden =
        selected !== "profile";

      $("#appearanceSection").hidden =
        selected !== "appearance";

      $("#securitySection").hidden =
        selected !== "security";
    });
  });

  $("#saveAccountProfile").addEventListener(
    "click",
    saveProfile
  );

  [
    "profileDisplayName",
    "profileBio",
    "profilePictureURL",
    "profileBannerURL",
    "profileAccent"
  ].forEach(id => {
    $(`#${id}`).addEventListener("input", updatePreview);
  });
}

function validImageURL(value) {
  if (!value.trim()) return true;

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function updatePreview() {
  const name =
    $("#profileDisplayName").value.trim() || "Your Name";

  const username = profile.username || "username";

  const bio =
    $("#profileBio").value.trim() || "Your bio will appear here.";

  const picture = $("#profilePictureURL").value.trim();
  const banner = $("#profileBannerURL").value.trim();
  const accent = $("#profileAccent").value;

  $("#previewName").textContent = name;
  $("#previewUsername").textContent = `@${username}`;
  $("#previewBio").textContent = bio;

  const avatar = $("#previewAvatar");

  avatar.src = picture || "";
  avatar.style.display = picture ? "block" : "none";

  const bannerElement = $("#previewBanner");

  bannerElement.style.backgroundImage = banner
    ? `url("${banner.replace(/["\\]/g, "")}")`
    : "none";

  bannerElement.style.borderTop = `4px solid ${accent}`;
}

function showMessage(message, error = false) {
  const element = $("#accountPageMessage");

  element.textContent = message;
  element.classList.toggle("error", error);
}

export async function openAccountPage() {
  const user = auth.currentUser;

  if (!user) return false;

  createPage();

  $("#securdianAccountPage").style.display = "block";

  showMessage("Loading your profile...");

  try {
    const snapshot = await getDoc(
      doc(db, "users", user.uid)
    );

    if (auth.currentUser?.uid !== user.uid) {
      closeAccountPage();
      return false;
    }

    if (!snapshot.exists()) {
      throw new Error(
        "Your Firestore profile could not be found."
      );
    }

    profile = snapshot.data();

    $("#profileDisplayName").value =
      profile.displayName || user.displayName || "";

    $("#profileUsername").value =
      profile.username || "";

    $("#profileBio").value =
      profile.bio || "";

    $("#profilePictureURL").value =
      profile.photoURL || "";

    $("#profileBannerURL").value =
      profile.bannerURL || "";

    $("#profileAccent").value =
      profile.profileAccent || "#EF4444";

    $("#securityEmail").textContent =
      `Email: ${profile.email || user.email || "Not provided"}`;

    $("#securityProvider").textContent =
      `Sign-in method: ${
        user.providerData.map(p => p.providerId).join(", ") || "Unknown"
      }`;

    $("#securityUID").textContent =
      `Account ID: ${user.uid}`;

    updatePreview();
    showMessage("");

    return true;

  } catch (error) {
    console.error("Account page error:", error);

    showMessage(
      error.message || "Could not load your profile.",
      true
    );

    return false;
  }
}

export function closeAccountPage() {
  const page = $("#securdianAccountPage");

  if (page) {
    page.style.display = "none";
  }
}

async function saveProfile() {
  const user = auth.currentUser;

  if (!user) {
    showMessage("Please sign in again.", true);
    closeAccountPage();
    return;
  }

  const displayName =
    $("#profileDisplayName").value.trim();

  const bio =
    $("#profileBio").value.trim();

  const photoURL =
    $("#profilePictureURL").value.trim();

  const bannerURL =
    $("#profileBannerURL").value.trim();

  const profileAccent =
    $("#profileAccent").value;

  if (!displayName || displayName.length > 32) {
    showMessage(
      "Display name must contain 1–32 characters.",
      true
    );
    return;
  }

  if (bio.length > 200) {
    showMessage(
      "Your bio cannot exceed 200 characters.",
      true
    );
    return;
  }

  if (
    !validImageURL(photoURL) ||
    !validImageURL(bannerURL)
  ) {
    showMessage(
      "Profile images must use valid HTTPS URLs.",
      true
    );
    return;
  }

  if (!/^#[0-9A-Fa-f]{6}$/.test(profileAccent)) {
    showMessage("Invalid accent color.", true);
    return;
  }

  const button = $("#saveAccountProfile");

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    await updateDoc(
      doc(db, "users", user.uid),
      {
        displayName,
        bio,
        photoURL,
        bannerURL,
        profileAccent,
        updatedAt: serverTimestamp()
      }
    );

    profile = {
      ...profile,
      displayName,
      bio,
      photoURL,
      bannerURL,
      profileAccent
    };

    showMessage("Your profile has been saved!");

    const card = document.querySelector(".account-card");

    if (card) {
      const name =
        card.querySelector(".account-info strong");

      const avatar =
        card.querySelector(".avatar");

      if (name) {
        name.textContent = displayName;
      }

      if (avatar) {
        if (photoURL) {
          avatar.replaceChildren();

          const image = document.createElement("img");

          image.src = photoURL;
          image.alt = "Profile";

          image.style.cssText =
            "width:100%;height:100%;object-fit:cover;border-radius:50%;";

          avatar.appendChild(image);

        } else {
          avatar.textContent =
            displayName.charAt(0).toUpperCase();
        }
      }
    }

    updatePreview();

  } catch (error) {
    console.error("Could not save profile:", error);

    showMessage(
      error.code === "permission-denied"
        ? "Firestore denied this update. Check your security rules."
        : error.message || "Could not save your profile.",
      true
    );

  } finally {
    button.disabled = false;
    button.textContent = "Save Changes";
  }
}
