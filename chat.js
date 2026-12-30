let activeCleanup = null;

import { auth, db, rtdb, authPersistence } from "./firebase.js";
import { onAuthStateChanged } from "firebase/auth";

import {
  collection, addDoc, deleteDoc, doc, getDoc, onSnapshot,
  query, orderBy, limit, serverTimestamp, where, setDoc, updateDoc
} from "firebase/firestore";

import {
  ref, onValue, onDisconnect, set, push,
  serverTimestamp as rtdbServerTimestamp
} from "firebase/database";

const ROLES = ["Owner", "Co-Owner", "Community Manager", "Admin", "Mod", "Member"];
const STAFF_ROLES = ["Owner", "Co-Owner", "Community Manager", "Admin", "Mod"];

const CHANNELS = [
  { id: "general", description: "Community conversation" },
  { id: "announcements", description: "Important community updates" },
  { id: "support", description: "Get help from the community" },
  { id: "staff", description: "Private staff discussion", staffOnly: true }
];

function addChatStyles() {
  if (document.getElementById("securdianChatStyles")) return;

  const style = document.createElement("style");
  style.id = "securdianChatStyles";
  style.textContent = `
    .chat-layout {
      display:grid;
      grid-template-columns:220px minmax(0,1fr) 240px;
      width:100%;
      height:calc(100vh - 110px);
      max-height:calc(100vh - 110px);
      min-height:350px;
      overflow:hidden;
      background:var(--bg,#111);
      color:var(--text,#f5f5f5);
    }
    .chat-navigation,.chat-sidebar {
      display:flex;
      flex-direction:column;
      min-height:0;
      overflow:hidden;
      background:var(--panel,#191919);
    }
    .chat-navigation { border-right:1px solid var(--border,#2b2b2b); }
    .chat-navigation-tabs {
      display:flex;
      gap:7px;
      padding:12px;
      border-bottom:1px solid var(--border,#2b2b2b);
    }
    .chat-navigation-tab {
      flex:1;
      min-width:0;
      padding:10px 5px;
      border:0;
      border-radius:8px;
      color:var(--muted,#999);
      background:var(--panel-hover,#222);
      font-size:12px;
      font-weight:800;
      cursor:pointer;
    }
    .chat-navigation-tab.active { color:white; background:var(--accent,#EF4444); }
    .chat-navigation-panel {
      display:flex;
      flex-direction:column;
      flex:1;
      min-height:0;
      overflow:hidden;
    }
    .chat-navigation-panel[hidden] { display:none; }
    .chat-navigation-heading {
      padding:17px 14px 10px;
      color:var(--muted,#999);
      font-size:10px;
      font-weight:900;
      letter-spacing:.8px;
      text-transform:uppercase;
    }
    .chat-navigation-list {
      flex:1;
      min-height:0;
      overflow-y:auto;
      padding:8px 10px;
    }
    .chat-channel-button,.chat-dm-row {
      display:flex;
      align-items:center;
      width:100%;
      gap:9px;
      margin-bottom:5px;
      padding:10px;
      border:0;
      border-radius:8px;
      color:var(--muted,#999);
      background:transparent;
      text-align:left;
      font-size:12px;
      cursor:pointer;
    }
    .chat-channel-button { font-weight:700; }
    .chat-channel-button:hover,.chat-dm-row:hover {
      color:white;
      background:var(--panel-hover,#222);
    }
    .chat-channel-button.active,.chat-dm-row.active {
      color:white;
      background:#343434;
    }
    .chat-channel-symbol { color:var(--muted,#999); font-size:15px; }
    .chat-dm-row { min-width:0; }
    .chat-dm-avatar {
      display:grid;
      place-items:center;
      width:34px;
      height:34px;
      flex:0 0 34px;
      overflow:hidden;
      border-radius:50%;
      color:white;
      background:var(--accent,#EF4444);
      font-weight:800;
    }
    .chat-dm-avatar img {
      width:100%;
      height:100%;
      object-fit:cover;
    }
    .chat-dm-details { flex:1; min-width:0; }
    .chat-dm-name {
      overflow:hidden;
      color:var(--text,#f5f5f5);
      font-size:12px;
      font-weight:800;
      text-overflow:ellipsis;
      white-space:nowrap;
    }
    .chat-dm-preview {
      overflow:hidden;
      margin-top:3px;
      color:var(--muted,#999);
      font-size:10px;
      text-overflow:ellipsis;
      white-space:nowrap;
    }
    .chat-dm-empty {
      padding:10px 12px;
      color:var(--muted,#999);
      font-size:12px;
      line-height:1.6;
    }
    .chat-main {
      display:flex;
      flex-direction:column;
      min-width:0;
      min-height:0;
      overflow:hidden;
    }
    .chat-header {
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:12px;
      padding:16px 20px;
      border-bottom:1px solid var(--border,#2b2b2b);
    }
    .chat-header h2 { margin:0; font-size:18px; }
    .chat-header p { margin:4px 0 0; color:var(--muted,#999); font-size:12px; }
    .chat-messages {
      flex:1;
      min-height:0;
      overflow-y:auto;
      overscroll-behavior:contain;
      padding:18px;
    }
    .chat-message {
      display:flex;
      gap:11px;
      padding:10px 8px;
      border-radius:10px;
    }
    .chat-message:hover { background:var(--panel-hover,#222); }
    .chat-avatar {
      display:grid;
      place-items:center;
      width:38px;
      height:38px;
      flex:0 0 38px;
      overflow:hidden;
      border-radius:50%;
      color:white;
      background:var(--accent,#EF4444);
      font-weight:700;
    }
    .chat-avatar img,.chat-member-avatar img {
      width:100%;
      height:100%;
      object-fit:cover;
    }
    .chat-message-content { flex:1; min-width:0; }
    .chat-message-heading {
      display:flex;
      flex-wrap:wrap;
      align-items:center;
      gap:7px;
    }
    .chat-message-name {
      color:var(--text,#f5f5f5);
      font-size:13px;
      font-weight:800;
    }
    .chat-message-time { color:var(--muted,#999); font-size:10px; }
    .chat-message-text {
      margin-top:5px;
      color:var(--text,#f5f5f5);
      font-size:13px;
      line-height:1.55;
      overflow-wrap:anywhere;
      white-space:pre-wrap;
    }
    .chat-delete {
      padding:4px 7px;
      border:0;
      border-radius:6px;
      color:var(--muted,#999);
      background:transparent;
      cursor:pointer;
      font-size:11px;
    }
    .chat-delete:hover { color:white; background:#b91c1c; }
    .chat-role-badge {
      display:inline-flex;
      align-items:center;
      padding:3px 7px;
      border-radius:5px;
      color:white;
      background:#555;
      font-size:9px;
      font-weight:800;
      letter-spacing:.3px;
    }
    .chat-role-owner { background:#b91c1c; }
    .chat-role-co-owner { background:#c2410c; }
    .chat-role-community-manager { background:#7e22ce; }
    .chat-role-admin { background:#1d4ed8; }
    .chat-role-mod { background:#047857; }
    .chat-role-member { background:#555; }
    .chat-composer {
      display:flex;
      flex-shrink:0;
      gap:10px;
      padding:14px 18px;
      border-top:1px solid var(--border,#2b2b2b);
    }
    .chat-composer input {
      flex:1;
      min-width:0;
      padding:12px 14px;
      border:1px solid var(--border,#333);
      border-radius:10px;
      outline:none;
      color:var(--text,#fff);
      background:var(--panel,#191919);
    }
    .chat-composer input:focus { border-color:var(--accent,#EF4444); }
    .chat-composer button {
      padding:0 18px;
      border:0;
      border-radius:10px;
      color:white;
      background:var(--accent,#EF4444);
      font-weight:800;
      cursor:pointer;
    }
    .chat-composer button:disabled { opacity:.5; cursor:not-allowed; }
    .chat-error {
      min-height:18px;
      padding:0 18px 8px;
      color:#ff8585;
      font-size:11px;
    }
    .chat-notice {
      padding:20px;
      color:var(--muted,#999);
      text-align:center;
      font-size:13px;
    }
    .chat-sidebar { border-left:1px solid var(--border,#2b2b2b); }
    .chat-sidebar-header {
      padding:17px 14px;
      border-bottom:1px solid var(--border,#2b2b2b);
      font-size:11px;
      font-weight:900;
      letter-spacing:.7px;
      text-transform:uppercase;
    }
    .chat-member-list {
      flex:1;
      min-height:0;
      max-height:100%;
      overflow-y:auto;
      overscroll-behavior:contain;
      padding:12px;
      color:var(--muted,#999);
      font-size:12px;
    }
    .chat-member-section { margin-bottom:18px; }
    .chat-member-section-title {
      display:flex;
      justify-content:space-between;
      margin:0 0 9px;
      color:var(--muted,#999);
      font-size:10px;
      font-weight:800;
      letter-spacing:.8px;
      text-transform:uppercase;
    }
    .chat-member-row {
      display:flex;
      align-items:center;
      gap:9px;
      min-width:0;
      padding:7px 6px;
      margin-bottom:4px;
      border-radius:8px;
      cursor:pointer;
    }
    .chat-member-row:hover { background:var(--panel-hover,#222); }
    .chat-member-row:focus-visible,.chat-profile-clickable:focus-visible {
      outline:2px solid var(--accent,#EF4444);
      outline-offset:3px;
    }
    .chat-member-avatar {
      position:relative;
      display:grid;
      place-items:center;
      width:32px;
      height:32px;
      flex:0 0 32px;
      overflow:hidden;
      border-radius:50%;
      color:white;
      background:var(--accent,#EF4444);
      font-weight:700;
    }
    .chat-member-presence {
      position:absolute;
      right:0;
      bottom:0;
      width:9px;
      height:9px;
      border:2px solid var(--panel,#191919);
      border-radius:50%;
      background:#777;
    }
    .chat-member-presence.online { background:#22c55e; }
    .chat-member-details { flex:1; min-width:0; }
    .chat-member-name {
      overflow:hidden;
      color:var(--text,#f5f5f5);
      font-size:12px;
      font-weight:700;
      text-overflow:ellipsis;
      white-space:nowrap;
    }
    .chat-member-username {
      overflow:hidden;
      color:var(--muted,#999);
      font-size:10px;
      text-overflow:ellipsis;
      white-space:nowrap;
    }
    .chat-member-empty { padding:5px 2px; color:var(--muted,#999); font-size:11px; }
    .chat-profile-clickable { cursor:pointer; }
    .chat-profile-overlay {
      position:fixed;
      inset:0;
      z-index:9999;
      display:grid;
      place-items:center;
      padding:20px;
      background:rgba(0,0,0,.7);
      backdrop-filter:blur(5px);
    }
    .chat-profile-overlay[hidden] { display:none; }
    .chat-profile-card {
      position:relative;
      width:min(420px,100%);
      max-height:90vh;
      overflow-y:auto;
      border:1px solid var(--border,#333);
      border-radius:16px;
      background:var(--panel,#191919);
      box-shadow:0 20px 70px rgba(0,0,0,.5);
    }
    .chat-profile-banner {
      height:125px;
      background:linear-gradient(135deg,#7f1d1d,#EF4444);
      background-size:cover;
      background-position:center;
    }
    .chat-profile-close {
      position:absolute;
      top:12px;
      right:12px;
      width:32px;
      height:32px;
      border:0;
      border-radius:8px;
      color:white;
      background:rgba(0,0,0,.55);
      cursor:pointer;
      font-size:20px;
    }
    .chat-profile-body { position:relative; padding:0 20px 22px; }
    .chat-profile-avatar {
      width:86px;
      height:86px;
      margin-top:-43px;
      border:5px solid var(--panel,#191919);
      border-radius:50%;
      object-fit:cover;
      background:var(--accent,#EF4444);
    }
    .chat-profile-avatar-fallback {
      display:grid;
      place-items:center;
      color:white;
      font-size:32px;
      font-weight:900;
    }
    .chat-profile-name { margin:12px 0 2px; font-size:21px; font-weight:900; overflow-wrap:anywhere; }
    .chat-profile-username { margin-bottom:10px; color:var(--muted,#999); font-size:13px; }
    .chat-profile-status { display:flex; align-items:center; gap:7px; margin-top:13px; color:var(--muted,#999); font-size:12px; }
    .chat-profile-status-dot { width:9px; height:9px; border-radius:50%; background:#777; }
    .chat-profile-status-dot.online { background:#22c55e; }
    .chat-profile-bio {
      margin-top:18px;
      padding-top:15px;
      border-top:1px solid var(--border,#333);
      color:var(--text,#f5f5f5);
      font-size:13px;
      line-height:1.6;
      white-space:pre-wrap;
      overflow-wrap:anywhere;
    }
    .chat-profile-message {
      width:100%;
      margin-top:16px;
      padding:11px;
      border:0;
      border-radius:9px;
      color:white;
      background:var(--accent,#EF4444);
      font-weight:800;
      cursor:pointer;
    }
    .chat-profile-message:disabled { opacity:.5; cursor:not-allowed; }
    .chat-profile-loading { padding:35px 20px; color:var(--muted,#999); text-align:center; }
    @media(max-width:900px) {
      .chat-layout { grid-template-columns:190px minmax(0,1fr); }
      .chat-sidebar { display:none; }
    }
    @media(max-width:600px) {
      .chat-layout { grid-template-columns:145px minmax(0,1fr); }
      .chat-navigation-tabs { flex-direction:column; }
      .chat-header { padding:12px; }
      .chat-composer { padding:10px; }
    }
  .chat-mention {
  padding:2px 5px;
  border-radius:5px;
  color:#ff8585;
  background:rgba(239,68,68,.18);
  font-weight:800;
}

.chat-ping-toast {
  position:fixed;
  right:22px;
  bottom:22px;
  z-index:10000;
  max-width:350px;
  padding:14px 18px;
  border:1px solid #EF4444;
  border-radius:10px;
  color:white;
  background:#191919;
  box-shadow:0 8px 30px rgba(0,0,0,.4);
  font-size:13px;
}

.chat-ping-toast[hidden] {
  display:none;
}

/* Moderation popup */
.chat-moderation-overlay {
  position:fixed;
  inset:0;
  z-index:20000;
  display:grid;
  place-items:center;
  padding:20px;
  background:rgba(0,0,0,.88);
  backdrop-filter:blur(8px);
}

.chat-moderation-overlay[hidden] {
  display:none;
}

.chat-moderation-card {
  width:min(460px,100%);
  max-height:90vh;
  overflow-y:auto;
  padding:28px;
  border:1px solid #383838;
  border-radius:16px;
  color:#f5f5f5;
  background:#191919;
  box-shadow:0 20px 80px rgba(0,0,0,.65);
}

.chat-moderation-icon {
  font-size:38px;
  margin-bottom:14px;
}

.chat-moderation-title {
  margin:0 0 10px;
  font-size:23px;
  font-weight:900;
}

.chat-moderation-reason {
  margin:18px 0;
  padding:14px;
  border:1px solid #383838;
  border-radius:10px;
  background:#222;
  font-size:13px;
  line-height:1.6;
  overflow-wrap:anywhere;
}

.chat-moderation-muted {
  color:#aaa;
  font-size:13px;
  line-height:1.6;
}

.chat-moderation-countdown {
  margin:15px 0;
  color:#ff8585;
  font-weight:800;
}

.chat-moderation-textarea {
  width:100%;
  min-height:120px;
  margin-top:12px;
  padding:12px;
  resize:vertical;
  border:1px solid #444;
  border-radius:9px;
  outline:none;
  color:white;
  background:#111;
  font:inherit;
  font-size:13px;
}

.chat-moderation-textarea:focus {
  border-color:#EF4444;
}

.chat-moderation-button {
  width:100%;
  margin-top:14px;
  padding:12px;
  border:0;
  border-radius:9px;
  color:white;
  background:#EF4444;
  font-weight:800;
  cursor:pointer;
}

.chat-moderation-button:disabled {
  opacity:.5;
  cursor:not-allowed;
}

  `;
  document.head.appendChild(style);
}

function createRoleBadge(role) {
  const badge = document.createElement("span");
  const safeRole = ROLES.includes(role) ? role : "Member";
  const classes = {
    Owner: "chat-role-owner",
    "Co-Owner": "chat-role-co-owner",
    "Community Manager": "chat-role-community-manager",
    Admin: "chat-role-admin",
    Mod: "chat-role-mod",
    Member: "chat-role-member"
  };
  badge.className = `chat-role-badge ${classes[safeRole]}`;
  badge.textContent = safeRole;
  return badge;
}

function safeImageURL(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function formatMessageTime(timestamp) {
  if (!timestamp?.toDate) return "";
  return timestamp.toDate().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}

function makeProfileTrigger(element, label, callback) {
  element.classList.add("chat-profile-clickable");
  element.setAttribute("role", "button");
  element.setAttribute("tabindex", "0");
  element.setAttribute("aria-label", label);
  element.addEventListener("click", () => callback(element));
  element.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      callback(element);
    }
  });
}


function parseMentions(messageText) {
  const mentionUids = new Set();
  const mentionRoles = new Set();
  let mentionEveryone = false;

  const roleAliases = {
    owner: "Owner",
    coowner: "Co-Owner",
    communitymanager: "Community Manager",
    admin: "Admin",
    mod: "Mod",
    member: "Member"
  };

  const tokens = messageText.match(/@[A-Za-z0-9_.-]+(?::[A-Za-z0-9_.-]+)?/g) || [];

  for (const token of tokens) {
    const value = token.slice(1);

    if (value.toLowerCase() === "everyone") {
      mentionEveryone = true;
      continue;
    }

    if (value.toLowerCase().startsWith("role:")) {
      const roleKey = value.slice(5).toLowerCase();
      const role = roleAliases[roleKey];

      if (role) mentionRoles.add(role);
      continue;
    }

    const username = value.toLowerCase();

    for (const member of directoryByUid.values()) {
      const memberUsername = (
        member.usernameLower || member.username || ""
      ).toLowerCase();

      if (memberUsername === username && member.uid !== currentUser?.uid) {
        mentionUids.add(member.uid);
      }
    }
  }

  return {
    mentionUids: [...mentionUids],
    mentionRoles: [...mentionRoles],
    mentionEveryone
  };
}

function isMessageMentioned(messageData) {
  if (!currentUser || !messageData) return false;

  return messageData.mentionEveryone === true ||
    (messageData.mentionUids || []).includes(currentUser.uid) ||
    (messageData.mentionRoles || []).includes(currentRole);
}

function showPingNotification(messageData) {
  const toast = $("#chatPingToast");
  if (!toast) return;

  toast.textContent =
    `${messageData.displayName || "Someone"} mentioned you: ` +
    `${messageData.message || ""}`;

  toast.hidden = false;

  clearTimeout(showPingNotification.timer);
  showPingNotification.timer = setTimeout(() => {
    toast.hidden = true;
  }, 6000);
}

function renderMessage(messageData, messageId, currentUser, canModerate, collectionPath, onProfileClick) {
  const article = document.createElement("article");
  article.className = "chat-message";

  const displayName = messageData.displayName || "Member";
  const avatar = document.createElement("div");
  avatar.className = "chat-avatar";
  avatar.textContent = displayName.charAt(0).toUpperCase();

  const photoURL = safeImageURL(messageData.photoURL);
  if (photoURL) {
    const image = document.createElement("img");
    image.src = photoURL;
    image.alt = `${displayName}'s profile picture`;
    image.onerror = () => image.remove();
    avatar.replaceChildren(image);
  }

  makeProfileTrigger(avatar, `View ${displayName}'s profile`,
    trigger => onProfileClick?.(messageData, trigger));

  const content = document.createElement("div");
  content.className = "chat-message-content";

  const heading = document.createElement("div");
  heading.className = "chat-message-heading";

  const name = document.createElement("span");
  name.className = "chat-message-name";
  name.textContent = displayName;
  makeProfileTrigger(name, `View ${displayName}'s profile`,
    trigger => onProfileClick?.(messageData, trigger));

  const time = document.createElement("span");
  time.className = "chat-message-time";
  time.textContent = formatMessageTime(messageData.createdAt);

  heading.append(name, createRoleBadge(messageData.role), time);

  const message = document.createElement("div");
  message.className = "chat-message-text";
  const messageText = messageData.message || "";
const mentionPattern = /@[A-Za-z0-9_.-]+(?::[A-Za-z0-9_.-]+)?/g;

let lastIndex = 0;

for (const match of messageText.matchAll(mentionPattern)) {
  const index = match.index;

  message.appendChild(
    document.createTextNode(messageText.slice(lastIndex, index))
  );

  const mention = document.createElement("span");
  mention.className = "chat-mention";
  mention.textContent = match[0];
  message.appendChild(mention);

  lastIndex = index + match[0].length;
}

message.appendChild(
  document.createTextNode(messageText.slice(lastIndex))
);

  content.append(heading, message);

  const canDelete = currentUser &&
    (messageData.uid === currentUser.uid || canModerate);

  if (canDelete) {
    const deleteButton = document.createElement("button");
    deleteButton.className = "chat-delete";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";
    deleteButton.addEventListener("click", async () => {
      if (!confirm("Delete this message?")) return;
      try {
        await deleteDoc(doc(db, ...collectionPath, messageId));
      } catch (error) {
        console.error("Message deletion failed:", error);
        alert("Could not delete this message.");
      }
    });
    heading.appendChild(deleteButton);
  }

  article.append(avatar, content);
  return article;
}

export function renderChat(container) {
  if (!container) return;

  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }

  addChatStyles();

  container.innerHTML = `
    <div class="chat-layout">
      <aside class="chat-navigation">
        <div class="chat-navigation-tabs">
          <button id="chatDMTab" class="chat-navigation-tab active" type="button">DMs</button>
          <button id="chatChannelsTab" class="chat-navigation-tab" type="button">Channels</button>
        </div>

        <div id="chatDMPanel" class="chat-navigation-panel">
          <div class="chat-navigation-heading">Direct Messages</div>
          <div class="chat-navigation-list" id="chatDMList">
            <div class="chat-dm-empty">Sign in to view your conversations.</div>
          </div>
        </div>

        <div id="chatChannelsPanel" class="chat-navigation-panel" hidden>
          <div class="chat-navigation-heading">Channels</div>
          <div class="chat-navigation-list" id="chatChannelList"></div>
        </div>
      </aside>

      <main class="chat-main">
        <header class="chat-header">
          <div>
            <h2 id="chatTitle">Direct Messages</h2>
            <p id="chatChannelDescription">Your private conversations</p>
          </div>
        </header>

        <div class="chat-messages" id="chatMessages">
          <div class="chat-notice">Select a conversation or choose a channel.</div>
        </div>

        <div class="chat-error" id="chatError"></div>

        <form class="chat-composer" id="chatForm">
          <input id="chatInput" type="text" maxlength="1000"
            placeholder="Select a conversation first" autocomplete="off" disabled>
          <button id="chatSend" type="submit" disabled>Send</button>
        </form>
      </main>

      <aside class="chat-sidebar">
        <div class="chat-sidebar-header">Members</div>
        <div class="chat-member-list" id="chatMembers">Sign in to view community members.</div>
      </aside>
    </div>

    <div id="chatProfileOverlay" class="chat-profile-overlay" hidden>
      <div id="chatProfileCard" class="chat-profile-card"
        role="dialog" aria-modal="true" aria-label="Member profile"></div>
    </div>
    <div id="chatPingToast" class="chat-ping-toast" hidden></div>

<div id="chatModerationOverlay" class="chat-moderation-overlay" hidden>
  <div id="chatModerationCard" class="chat-moderation-card"
    role="dialog" aria-modal="true" aria-labelledby="chatModerationTitle">
  </div>
</div>

  `;

  const $ = selector => container.querySelector(selector);

  const messagesElement = $("#chatMessages");
  const membersElement = $("#chatMembers");
  const input = $("#chatInput");
  const form = $("#chatForm");
  const sendButton = $("#chatSend");
  const errorElement = $("#chatError");
  const chatTitle = $("#chatTitle");
  const channelDescription = $("#chatChannelDescription");
  const dmTab = $("#chatDMTab");
  const channelsTab = $("#chatChannelsTab");
  const dmPanel = $("#chatDMPanel");
  const channelsPanel = $("#chatChannelsPanel");
  const dmList = $("#chatDMList");
  const channelList = $("#chatChannelList");
  const profileOverlay = $("#chatProfileOverlay");
  const profileCard = $("#chatProfileCard");
  const moderationOverlay = $("#chatModerationOverlay");
  const moderationCard = $("#chatModerationCard");

  let moderationCountdownTimer = null;

  let currentUser = null;
  let currentProfile = null;
  let currentRole = "Member";
  let canModerate = false;

  let activeChannel = "general";
  let activeView = "dms";
  let activeConversationId = null;
  let activeConversationMember = null;

  let unsubscribeMessages = null;
  let unsubscribeDirectory = null;
  let unsubscribePresence = null;
  let unsubscribeConnection = null;
  let unsubscribeAuth = null;
  let unsubscribeConversations = null;

  let latestDirectorySnapshot = null;
  let currentPresence = {};
  let directoryByUid = new Map();
  let conversations = [];

  let active = true;
  let authGeneration = 0;
  let profileRequestGeneration = 0;
  let lastProfileTrigger = null;

  let activePresenceRef = null;
  let presenceGeneration = 0;

  function showError(message) {
    errorElement.textContent = message || "";
  }

  function getActiveChannel() {
    return CHANNELS.find(channel => channel.id === activeChannel);
  }

  function canPostInChannel(channelId) {
    if (channelId === "announcements" || channelId === "staff") {
      return canModerate;
    }
    return true;
  }

  function updateComposer() {
    let allowed = false;

    if (activeView === "channels") {
      allowed = Boolean(currentUser && currentProfile &&
        getActiveChannel() && canPostInChannel(activeChannel));
    } else if (activeView === "dms") {
      allowed = Boolean(currentUser && currentProfile &&
        activeConversationId && activeConversationMember);
    }

    input.disabled = !allowed;
    sendButton.disabled = !allowed;

    if (activeView === "channels") {
      input.placeholder = allowed
        ? `Message #${activeChannel}`
        : `You cannot post in #${activeChannel}`;
    } else if (activeConversationMember) {
      input.placeholder = `Message ${activeConversationMember.displayName || "member"}`;
    } else {
      input.placeholder = "Select a conversation first";
    }
  }

  function stopMessages() {
    if (unsubscribeMessages) {
      unsubscribeMessages();
      unsubscribeMessages = null;
    }
  }

  function stopConversations() {
    if (unsubscribeConversations) {
      unsubscribeConversations();
      unsubscribeConversations = null;
    }
  }

    function stopPresenceListeners() {
    presenceGeneration++;

    if (unsubscribePresence) {
      unsubscribePresence();
      unsubscribePresence = null;
    }
  }

  function stopMemberDirectory() {
    if (unsubscribeDirectory) {
      unsubscribeDirectory();
      unsubscribeDirectory = null;
    }

    stopPresenceListeners();
    latestDirectorySnapshot = null;
    currentPresence = {};
    directoryByUid.clear();
  }

  function closeProfileCard() {
    profileRequestGeneration++;
    profileOverlay.hidden = true;
    profileCard.replaceChildren();

    if (lastProfileTrigger?.isConnected) {
      lastProfileTrigger.focus();
    }
    lastProfileTrigger = null;
  }

  function handleProfileEscape(event) {
    if (event.key === "Escape" && !profileOverlay.hidden) {
      closeProfileCard();
    }
  }

  function handleProfileOverlayClick(event) {
    if (event.target === profileOverlay) closeProfileCard();
  }

  function renderConversationList() {
    dmList.replaceChildren();

    if (!conversations.length) {
      const empty = document.createElement("div");
      empty.className = "chat-dm-empty";
      empty.textContent = "No conversations yet. Choose a member and press Message to start one.";
      dmList.appendChild(empty);
      return;
    }

    conversations.forEach(conversation => {
      const peerUid = conversation.participantUids.find(uid => uid !== currentUser?.uid);
      const peer = directoryByUid.get(peerUid) || {
        uid: peerUid,
        displayName: "Securdian Member",
        username: "member"
      };

      const row = document.createElement("button");
      row.type = "button";
      row.className = "chat-dm-row";

      if (activeConversationId === conversation.id && activeView === "dms") {
        row.classList.add("active");
      }

      const avatar = document.createElement("div");
      avatar.className = "chat-dm-avatar";
      avatar.textContent = (peer.displayName || "M").charAt(0).toUpperCase();

      const photoURL = safeImageURL(peer.photoURL);
      if (photoURL) {
        const image = document.createElement("img");
        image.src = photoURL;
        image.alt = "";
        image.onerror = () => image.remove();
        avatar.replaceChildren(image);
      }

      const details = document.createElement("div");
      details.className = "chat-dm-details";

      const name = document.createElement("div");
      name.className = "chat-dm-name";
      name.textContent = peer.displayName || "Securdian Member";

      const preview = document.createElement("div");
      preview.className = "chat-dm-preview";
      preview.textContent = conversation.lastMessage || `@${peer.username || "member"}`;

      details.append(name, preview);
      row.append(avatar, details);

      row.addEventListener("click", () => {
        openConversation(conversation.id, peer);
      });

      dmList.appendChild(row);
    });
  }

  function listenForConversations() {
    stopConversations();

    const conversationsQuery = query(
      collection(db, "directMessages"),
      where("participantUids", "array-contains", currentUser.uid)
    );

    unsubscribeConversations = onSnapshot(
      conversationsQuery,
      snapshot => {
        if (!active || !currentUser) return;

        conversations = [];
        snapshot.forEach(item => {
          conversations.push({ id: item.id, ...item.data() });
        });

        conversations.sort((a, b) => {
          const aTime = a.updatedAt?.toMillis?.() || 0;
          const bTime = b.updatedAt?.toMillis?.() || 0;
          return bTime - aTime;
        });

        renderConversationList();
      },
      error => {
        console.error("DM conversation listener error:", error);
        showError("Unable to load your conversations. Check your Firestore rules.");
      }
    );
  }

  

async function startConversation(member) {
  if (!currentUser || !member?.uid || member.uid === currentUser.uid) {
    return;
  }

  try {
    const participantUids = [
      currentUser.uid,
      member.uid
    ].sort();

    const conversationId = participantUids.join("_");
    const conversationRef = doc(db, "directMessages", conversationId);

    const existing = await getDoc(conversationRef);

    if (!existing.exists()) {
      await setDoc(conversationRef, {
        participantUids,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: "",
        lastMessageAt: null,
        lastSenderUid: ""
      });
    } else {
      const data = existing.data();

      if (
        !Array.isArray(data.participantUids) ||
        data.participantUids.length !== 2 ||
        !data.participantUids.includes(currentUser.uid) ||
        !data.participantUids.includes(member.uid)
      ) {
        throw new Error("Invalid conversation participants.");
      }
    }

    closeProfileCard();

    openConversation(conversationId, {
      ...member,
      uid: member.uid
    });

  } catch (error) {
    console.error("Could not start conversation:", error);

    showError(
      "Could not start this conversation. Check your connection and permissions."
    );
  }
}



  function openConversation(conversationId, member) {
    if (!currentUser || !member?.uid || member.uid === currentUser.uid) return;

    activeView = "dms";
    activeConversationId = conversationId;
    activeConversationMember = member;

    stopMessages();

    dmPanel.hidden = false;
    channelsPanel.hidden = true;
    dmTab.classList.add("active");
    channelsTab.classList.remove("active");

    chatTitle.textContent = member.displayName || "Direct Message";
    channelDescription.textContent = `@${member.username || "member"}`;

    renderConversationList();
    updateComposer();
    showError("");

    listenForDirectMessages(conversationId);
  }

  function listenForDirectMessages(conversationId) {
    stopMessages();

    messagesElement.innerHTML = '<div class="chat-notice">Loading conversation...</div>';

    const messagePath = ["directMessages", conversationId, "messages"];
    const messagesQuery = query(
      collection(db, ...messagePath),
      orderBy("createdAt", "desc"),
      limit(100)
    );

    let initialMessageSnapshot = true;

    unsubscribeMessages = onSnapshot(
      messagesQuery,
      snapshot => {
        if (!active || activeView !== "dms" ||
            activeConversationId !== conversationId) return;

        messagesElement.replaceChildren();

        if (snapshot.empty) {
          const empty = document.createElement("div");
          empty.className = "chat-notice";
          empty.textContent = "This is the beginning of your conversation.";
          messagesElement.appendChild(empty);
          return;
        }

        const messages = [];
        snapshot.forEach(item => messages.push({
          id: item.id,
          data: item.data()
        }));

        messages.reverse().forEach(item => {
          messagesElement.appendChild(
            renderMessage(
              item.data,
              item.id,
              currentUser,
              false,
              messagePath,
              (member, trigger) => openProfileCard(member, trigger)
            )
          );
        });

        messagesElement.scrollTop = messagesElement.scrollHeight;
      },
      error => {
        console.error("Direct message listener error:", error);
        if (active && activeConversationId === conversationId) {
          showError("Unable to load this conversation. Check your Firestore rules.");
        }
      }
    );
  }


  function showModerationPopup(punishment) {
    if (!punishment || !moderationOverlay || !moderationCard) return;

    if (moderationCountdownTimer) {
      clearInterval(moderationCountdownTimer);
      moderationCountdownTimer = null;
    }

    moderationCard.replaceChildren();
    moderationOverlay.hidden = false;

    const isBan = punishment.type === "ban";

    const icon = document.createElement("div");
    icon.className = "chat-moderation-icon";
    icon.textContent = isBan ? "â›”" : "â³";

    const title = document.createElement("h2");
    title.id = "chatModerationTitle";
    title.className = "chat-moderation-title";
    title.textContent = isBan ? "You are banned" : "You are timed out";

    const description = document.createElement("p");
    description.className = "chat-moderation-muted";
    description.textContent = isBan
      ? "You cannot access community chat while this ban is active. You may submit an appeal below."
      : "Your chat timeout is active. You can dismiss this notice, but the timeout will remain in effect.";

    const reason = document.createElement("div");
    reason.className = "chat-moderation-reason";
    reason.textContent = `Reason: ${punishment.reason || "No reason provided."}`;

    moderationCard.append(icon, title, description, reason);

    if (!isBan) {
      const countdown = document.createElement("div");
      countdown.className = "chat-moderation-countdown";
      moderationCard.appendChild(countdown);

      const updateCountdown = () => {
        const remaining = new Date(punishment.timeoutUntil).getTime() - Date.now();

        if (!Number.isFinite(remaining) || remaining <= 0) {
          countdown.textContent = "Your timeout has expired. Refresh chat to update your access.";

          if (moderationCountdownTimer) {
            clearInterval(moderationCountdownTimer);
            moderationCountdownTimer = null;
          }
          return;
        }

        const totalSeconds = Math.ceil(remaining / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        countdown.textContent =
          `Time remaining: ${hours}h ${minutes}m ${seconds}s`;
      };

      updateCountdown();
      moderationCountdownTimer = setInterval(updateCountdown, 1000);

      const dismissButton = document.createElement("button");
      dismissButton.className = "chat-moderation-button";
      dismissButton.textContent = "Dismiss notice";
      dismissButton.addEventListener("click", () => {
        if (moderationCountdownTimer) {
          clearInterval(moderationCountdownTimer);
          moderationCountdownTimer = null;
        }
        moderationOverlay.hidden = true;
      });

      moderationCard.appendChild(dismissButton);
      return;
    }

    const appealHeading = document.createElement("h3");
    appealHeading.textContent = "Submit an appeal";
    appealHeading.style.marginTop = "22px";

    const appealDescription = document.createElement("p");
    appealDescription.className = "chat-moderation-muted";
    appealDescription.textContent =
      "Explain why you believe this ban should be reviewed. Appeals must be between 20 and 2,000 characters.";

    const form = document.createElement("form");

    const textarea = document.createElement("textarea");
    textarea.className = "chat-moderation-textarea";
    textarea.placeholder = "Write your appeal...";
    textarea.minLength = 20;
    textarea.maxLength = 2000;
    textarea.required = true;

    const submitButton = document.createElement("button");
    submitButton.className = "chat-moderation-button";
    submitButton.type = "submit";
    submitButton.textContent = "Submit appeal";

    const status = document.createElement("p");
    status.className = "chat-moderation-muted";
    status.setAttribute("aria-live", "polite");

    form.append(textarea, submitButton);
    moderationCard.append(
      appealHeading,
      appealDescription,
      form,
      status
    );

    form.addEventListener("submit", async event => {
      event.preventDefault();

      const message = textarea.value.trim();

      if (message.length < 20 || message.length > 2000) {
        status.textContent = "Your appeal must be between 20 and 2,000 characters.";
        return;
      }

      submitButton.disabled = true;
      textarea.disabled = true;
      status.textContent = "Submitting your appeal...";

      try {
        const token = await currentUser.getIdToken();
        const apiBaseUrl = (
          globalThis.SECURDIAN_CONFIG?.API_URL || "http://localhost:3001"
        ).replace(/\/+$/, "");

        const response = await fetch(
          `${apiBaseUrl}/api/moderation/appeal`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ message })
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            response.status === 409
              ? "You already have a pending appeal."
              : data.message || data.error || "Unable to submit your appeal."
          );
        }

        form.remove();

        const confirmation = document.createElement("p");
        confirmation.className = "chat-moderation-reason";
        confirmation.textContent =
          "Your appeal has been submitted and is pending staff review. Your ban remains active while it is reviewed.";

        status.textContent = "";
        moderationCard.appendChild(confirmation);
      } catch (error) {
        console.error("Appeal submission failed:", error);
        status.textContent = error.message || "Unable to submit your appeal.";
        submitButton.disabled = false;
        textarea.disabled = false;
      }
    });
  }


  async function openProfileCard(member, trigger = null) {
    const uid = member?.uid;
    if (!uid) return;

    const requestGeneration = ++profileRequestGeneration;
    lastProfileTrigger = trigger || document.activeElement;

    profileOverlay.hidden = false;
    profileCard.replaceChildren();

    const loading = document.createElement("div");
    loading.className = "chat-profile-loading";
    loading.textContent = "Loading profile...";
    profileCard.appendChild(loading);

    try {
      const profileSnapshot = await getDoc(doc(db, "memberDirectory", uid));

      if (!active || profileOverlay.hidden ||
          requestGeneration !== profileRequestGeneration) return;

      if (!profileSnapshot.exists()) {
        loading.textContent = "This member's profile is unavailable.";
        return;
      }

      const profile = profileSnapshot.data();
      const displayName = profile.displayName || "Securdian User";
      const username = profile.username || "member";
      const role = ROLES.includes(profile.role) ? profile.role : "Member";
      const accent = /^#[0-9a-fA-F]{6}$/.test(profile.profileAccent || "")
        ? profile.profileAccent : "#EF4444";

      const photoURL = safeImageURL(profile.photoURL);
      const bannerURL = safeImageURL(profile.bannerURL);
      const connections = currentPresence[uid] || {};
      const isOnline = Object.values(connections).some(
        connection => connection?.state === "online"
      );

      const banner = document.createElement("div");
      banner.className = "chat-profile-banner";
      banner.style.background = bannerURL
        ? `center / cover no-repeat url("${bannerURL}")`
        : `linear-gradient(135deg, ${accent}, #191919)`;

      const closeButton = document.createElement("button");
      closeButton.className = "chat-profile-close";
      closeButton.type = "button";
      closeButton.textContent = "Ã—";
      closeButton.setAttribute("aria-label", "Close profile");
      closeButton.addEventListener("click", closeProfileCard);

      const body = document.createElement("div");
      body.className = "chat-profile-body";

      let avatar;
      if (photoURL) {
        avatar = document.createElement("img");
        avatar.className = "chat-profile-avatar";
        avatar.src = photoURL;
        avatar.alt = `${displayName}'s profile picture`;
        avatar.onerror = () => {
          if (!avatar.isConnected) return;
          const fallback = document.createElement("div");
          fallback.className = "chat-profile-avatar chat-profile-avatar-fallback";
          fallback.textContent = displayName.charAt(0).toUpperCase();
          fallback.style.background = accent;
          avatar.replaceWith(fallback);
        };
      } else {
        avatar = document.createElement("div");
        avatar.className = "chat-profile-avatar chat-profile-avatar-fallback";
        avatar.textContent = displayName.charAt(0).toUpperCase();
        avatar.style.background = accent;
      }

      const name = document.createElement("div");
      name.className = "chat-profile-name";
      name.textContent = displayName;
      name.style.color = accent;

      const usernameElement = document.createElement("div");
      usernameElement.className = "chat-profile-username";
      usernameElement.textContent = `@${username}`;

      const status = document.createElement("div");
      status.className = "chat-profile-status";

      const dot = document.createElement("span");
      dot.className = `chat-profile-status-dot${isOnline ? " online" : ""}`;

      const statusText = document.createElement("span");
      statusText.textContent = isOnline ? "Online" : "Offline";
      status.append(dot, statusText);

      const bio = document.createElement("div");
      bio.className = "chat-profile-bio";
      bio.textContent = profile.bio || "This member hasn't added a bio yet.";

      const messageButton = document.createElement("button");
      messageButton.type = "button";
      messageButton.className = "chat-profile-message";
      messageButton.textContent = "Message";
      messageButton.disabled = !currentUser || uid === currentUser.uid;
      messageButton.addEventListener("click", () => {
        startConversation({
          uid,
          displayName,
          username,
          photoURL: profile.photoURL || "",
          role
        });
      });

            body.append(
        avatar,
        name,
        usernameElement,
        createRoleBadge(role),
        status,
        bio,
        messageButton
      );

      // Staff moderation controls
      if (canModerate && currentUser && uid !== currentUser.uid) {
        const moderationPanel = document.createElement("div");
        moderationPanel.style.marginTop = "20px";
        moderationPanel.style.paddingTop = "16px";
        moderationPanel.style.borderTop = "1px solid var(--border, #333)";

        const moderationTitle = document.createElement("div");
        moderationTitle.textContent = "Staff Moderation";
        moderationTitle.style.fontWeight = "700";
        moderationTitle.style.marginBottom = "10px";

        const moderationStatus = document.createElement("div");
        moderationStatus.style.fontSize = "13px";
        moderationStatus.style.marginTop = "10px";
        moderationStatus.style.color = "var(--muted, #999)";

        const moderationActions = document.createElement("div");
        moderationActions.style.display = "grid";
        moderationActions.style.gridTemplateColumns = "1fr 1fr";
        moderationActions.style.gap = "8px";

        async function performModerationAction(action) {
          let reason = prompt("Enter a reason for this action:");

          if (reason === null) return;

          reason = reason.trim();

          if (!reason) {
            alert("Please enter a reason.");
            return;
          }

          const requestBody = {
            targetUid: uid,
            reason
          };

          if (action === "timeout") {
            const durationInput = prompt(
              "Timeout duration in minutes:",
              "10"
            );

            if (durationInput === null) return;

            const durationMinutes = Number(durationInput);

            if (
              !Number.isInteger(durationMinutes) ||
              durationMinutes < 1
            ) {
              alert("Enter a valid duration of at least 1 minute.");
              return;
            }

            requestBody.durationMinutes = durationMinutes;
          }

          if (
            action === "ban" &&
            !confirm(`Are you sure you want to ban ${displayName}?`)
          ) {
            return;
          }

          const buttons = moderationActions.querySelectorAll("button");
          buttons.forEach(button => button.disabled = true);

          moderationStatus.textContent = "Processing action...";

          try {
            const token = await currentUser.getIdToken();

            const apiBaseUrl = (
              globalThis.SECURDIAN_CONFIG?.API_URL || "http://localhost:3001"
            ).replace(/\/+$/, "");

            const response = await fetch(
              `${apiBaseUrl}/api/moderation/${action}`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify(requestBody)
              }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || result.success === false) {
              throw new Error(
                result.error || `Moderation action failed (${response.status}).`
              );
            }

            moderationStatus.textContent =
              `${action.charAt(0).toUpperCase() + action.slice(1)} completed successfully.`;

          } catch (error) {
            console.error("[Moderation] Action failed:", error);
            moderationStatus.textContent =
              error.message || "Moderation action failed.";
          } finally {
            buttons.forEach(button => button.disabled = false);
          }
        }

        const moderationButtonLabels = [
          ["warn", "Warn"],
          ["timeout", "Timeout"],
          ["untimeout", "Remove Timeout"],
          ["ban", "Ban"],
          ["unban", "Unban"]
        ];

        moderationButtonLabels.forEach(([action, label]) => {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = label;

          button.style.padding = "10px";
          button.style.border = "1px solid var(--border, #444)";
          button.style.borderRadius = "8px";
          button.style.background = "#252525";
          button.style.color = "#fff";
          button.style.cursor = "pointer";
          button.style.fontWeight = "600";

          if (action === "ban") {
            button.style.background = "#991b1b";
            button.style.borderColor = "#dc2626";
          }

          button.addEventListener("click", () => {
            performModerationAction(action);
          });

          moderationActions.appendChild(button);
        });


        // Appeal review interface
        const canReviewAppeals = [
          "Owner",
          "Co-Owner",
          "Community Manager"
        ].includes(currentRole);

        if (canReviewAppeals) {
          const appealSection = document.createElement("div");
          appealSection.style.marginTop = "14px";

          const appealButton = document.createElement("button");
          appealButton.type = "button";
          appealButton.textContent = "Appeal Reviews";
          appealButton.style.width = "100%";
          appealButton.style.padding = "11px";
          appealButton.style.border = "1px solid #7f1d1d";
          appealButton.style.borderRadius = "8px";
          appealButton.style.background = "#451a1a";
          appealButton.style.color = "#fff";
          appealButton.style.fontWeight = "700";
          appealButton.style.cursor = "pointer";

          const appealList = document.createElement("div");
          appealList.style.display = "none";
          appealList.style.marginTop = "12px";
          appealList.style.display = "none";

          const appealStatus = document.createElement("div");
          appealStatus.style.fontSize = "13px";
          appealStatus.style.color = "var(--muted, #999)";
          appealStatus.style.marginTop = "8px";

          async function loadAppeals() {
            appealButton.disabled = true;
            appealStatus.textContent = "Loading appeals...";
            appealList.replaceChildren();
            appealList.style.display = "block";

            try {
              const token = await currentUser.getIdToken();

              const apiBaseUrl = (
                globalThis.SECURDIAN_CONFIG?.API_URL || "http://localhost:3001"
              ).replace(/\/+$/, "");

              const response = await fetch(
                `${apiBaseUrl}/api/moderation/appeals`,
                {
                  headers: {
                    "Authorization": `Bearer ${token}`
                  }
                }
              );

              const result = await response.json().catch(() => ({}));

              if (!response.ok || !result.success) {
                throw new Error(
                  result.error || "Could not load appeals."
                );
              }

              appealStatus.textContent = "";

              if (!result.appeals.length) {
                appealStatus.textContent = "There are no pending appeals.";
                return;
              }

              result.appeals.forEach(appeal => {
                const card = document.createElement("div");
                card.style.padding = "12px";
                card.style.marginBottom = "10px";
                card.style.border = "1px solid var(--border, #444)";
                card.style.borderRadius = "8px";
                card.style.background = "var(--surface, #202020)";

                const member = document.createElement("div");
                member.textContent = `Member UID: ${appeal.uid}`;
                member.style.fontSize = "12px";
                member.style.color = "var(--muted, #aaa)";
                member.style.marginBottom = "8px";

                const message = document.createElement("div");
                message.textContent = appeal.message;
                message.style.fontSize = "14px";
                message.style.whiteSpace = "pre-wrap";
                message.style.overflowWrap = "anywhere";
                message.style.marginBottom = "10px";

                const date = document.createElement("div");
                date.textContent = appeal.createdAt
                  ? `Submitted: ${new Date(appeal.createdAt).toLocaleString()}`
                  : "Submission date unavailable";
                date.style.fontSize = "11px";
                date.style.color = "var(--muted, #999)";
                date.style.marginBottom = "12px";

                const decisionActions = document.createElement("div");
                decisionActions.style.display = "grid";
                decisionActions.style.gridTemplateColumns = "1fr 1fr";
                decisionActions.style.gap = "8px";

                async function reviewAppeal(decision) {
                  const staffResponse = prompt(
                    `Enter your response to this appeal (${decision}):`
                  );

                  if (staffResponse === null) return;

                  if (
                    !confirm(
                      decision === "approved"
                        ? "Approve this appeal and unban this member?"
                        : "Reject this appeal and keep the ban active?"
                    )
                  ) {
                    return;
                  }

                  const reviewButtons =
                    decisionActions.querySelectorAll("button");

                  reviewButtons.forEach(button => {
                    button.disabled = true;
                  });

                  appealStatus.textContent = "Submitting review...";

                  try {
                    const token = await currentUser.getIdToken();

                    const apiBaseUrl = (
                      globalThis.SECURDIAN_CONFIG?.API_URL || "http://localhost:3001"
                    ).replace(/\/+$/, "");

                    const response = await fetch(
                      `${apiBaseUrl}/api/moderation/appeals/${encodeURIComponent(appeal.id)}/review`,
                      {
                        method: "POST",
                        headers: {
                          "Content-Type": "application/json",
                          "Authorization": `Bearer ${token}`
                        },
                        body: JSON.stringify({
                          decision,
                          staffResponse: staffResponse.trim()
                        })
                      }
                    );

                    const result = await response.json().catch(() => ({}));

                    if (!response.ok || !result.success) {
                      throw new Error(
                        result.error || "Could not submit appeal review."
                      );
                    }

                    appealStatus.textContent = result.message;
                    await loadAppeals();

                  } catch (error) {
                    console.error("[Appeals] Review failed:", error);
                    appealStatus.textContent =
                      error.message || "Appeal review failed.";

                    reviewButtons.forEach(button => {
                      button.disabled = false;
                    });
                  }
                }

                const approveButton = document.createElement("button");
                approveButton.type = "button";
                approveButton.textContent = "Approve";
                approveButton.style.padding = "9px";
                approveButton.style.border = "0";
                approveButton.style.borderRadius = "7px";
                approveButton.style.background = "#166534";
                approveButton.style.color = "#fff";
                approveButton.style.cursor = "pointer";

                approveButton.addEventListener("click", () => {
                  reviewAppeal("approved");
                });

                const rejectButton = document.createElement("button");
                rejectButton.type = "button";
                rejectButton.textContent = "Reject";
                rejectButton.style.padding = "9px";
                rejectButton.style.border = "0";
                rejectButton.style.borderRadius = "7px";
                rejectButton.style.background = "#991b1b";
                rejectButton.style.color = "#fff";
                rejectButton.style.cursor = "pointer";

                rejectButton.addEventListener("click", () => {
                  reviewAppeal("rejected");
                });

                decisionActions.append(approveButton, rejectButton);
                card.append(member, message, date, decisionActions);
                appealList.appendChild(card);
              });

            } catch (error) {
              console.error("[Appeals] Loading failed:", error);
              appealStatus.textContent =
                error.message || "Could not load appeals.";
            } finally {
              appealButton.disabled = false;
            }
          }

          appealButton.addEventListener("click", () => {
            if (appealList.style.display === "none") {
              loadAppeals();
            } else {
              appealList.style.display = "none";
            }
          });

          appealSection.append(
            appealButton,
            appealList,
            appealStatus
          );

          moderationPanel.appendChild(appealSection);
        }

        moderationPanel.append(
          moderationTitle,
          moderationActions,
          moderationStatus
        );

        body.appendChild(moderationPanel);
      }

      profileCard.replaceChildren(banner, closeButton, body);
      closeButton.focus();

    } catch (error) {
      console.error("Profile card loading failed:", error);
      if (active && !profileOverlay.hidden &&
          requestGeneration === profileRequestGeneration) {
        profileCard.textContent = "Could not load this member's profile.";
      }
    }
  }

  function renderMemberRow(member, isOnline) {
    const row = document.createElement("div");
    row.className = "chat-member-row";

    const displayName = member.displayName || "Member";
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    row.setAttribute("aria-label", `View ${displayName}'s profile`);

    row.addEventListener("click", () => openProfileCard(member, row));
    row.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openProfileCard(member, row);
      }
    });

    const avatar = document.createElement("div");
    avatar.className = "chat-member-avatar";
    avatar.textContent = displayName.charAt(0).toUpperCase();

    const photoURL = safeImageURL(member.photoURL);
    if (photoURL) {
      const image = document.createElement("img");
      image.src = photoURL;
      image.alt = `${displayName} profile picture`;
      image.onerror = () => image.remove();
      avatar.replaceChildren(image);
    }

    const presence = document.createElement("span");
    presence.className = `chat-member-presence${isOnline ? " online" : ""}`;
    presence.setAttribute("aria-label", isOnline ? "Online" : "Offline");
    avatar.appendChild(presence);

    const details = document.createElement("div");
    details.className = "chat-member-details";

    const name = document.createElement("div");
    name.className = "chat-member-name";
    name.textContent = displayName;

    const username = document.createElement("div");
    username.className = "chat-member-username";
    username.textContent = `@${member.username || "member"}`;

    details.append(name, username);
    row.append(avatar, details, createRoleBadge(member.role));
    return row;
  }

  function renderMemberDirectory(snapshot) {
    const onlineMembers = [];
    const offlineMembers = [];
    directoryByUid.clear();

    snapshot.forEach(memberDoc => {
      const member = memberDoc.data();
      const uid = member.uid || memberDoc.id;
      member.uid = uid;
      directoryByUid.set(uid, member);

      const connections = currentPresence[uid] || {};
      const isOnline = Object.values(connections).some(
        connection => connection?.state === "online"
      );

      (isOnline ? onlineMembers : offlineMembers).push(member);
    });

    const sortMembers = (a, b) =>
      (a.displayName || a.username || "").localeCompare(
        b.displayName || b.username || ""
      );

    onlineMembers.sort(sortMembers);
    offlineMembers.sort(sortMembers);
    console.table(
  onlineMembers.map(member => ({
    username: member.username,
    displayName: member.displayName,
    uid: member.uid
  }))
);

    membersElement.replaceChildren();

    const addSection = (title, members, online) => {
      const section = document.createElement("section");
      section.className = "chat-member-section";

      const heading = document.createElement("h4");
      heading.className = "chat-member-section-title";

      const headingText = document.createElement("span");
      headingText.textContent = title;

      const count = document.createElement("span");
      count.textContent = String(members.length);

      heading.append(headingText, count);
      section.appendChild(heading);

      if (!members.length) {
        const empty = document.createElement("div");
        empty.className = "chat-member-empty";
        empty.textContent = online ? "No one online right now." : "No offline members.";
        section.appendChild(empty);
      } else {
        members.forEach(member => section.appendChild(renderMemberRow(member, online)));
      }

      membersElement.appendChild(section);
    };

    addSection("Online", onlineMembers, true);
    addSection("Offline", offlineMembers, false);

    renderConversationList();
  }

  function listenForPresence() {
    if (unsubscribePresence) unsubscribePresence();

    unsubscribePresence = onValue(
      ref(rtdb, "status"),
      snapshot => {
        if (!active) return;
        currentPresence = snapshot.val() || {};
        const ownerUID = "V9bmVGQeyVbxbIE6FhmAqzSykRZ2";

const ownerOnlineRecords = Object.entries(
  currentPresence[ownerUID] || {}
).filter(([, data]) => data?.state === "online");

console.log(
  "[OWNER REMAINING ONLINE]",
  JSON.stringify(ownerOnlineRecords, null, 2)
);
const ownerConnections = Object.values(
  currentPresence[ownerUID] || {}
);

console.log("[OWNER ONLINE COUNT]",
  ownerConnections.filter(c => c?.state === "online").length
);

console.log("[OWNER OFFLINE COUNT]",
  ownerConnections.filter(c => c?.state === "offline").length
);
        console.table(
  Object.entries(currentPresence).flatMap(([uid, connections]) =>
    Object.entries(connections || {}).map(([connectionId, data]) => ({
      uid,
      connectionId,
      state: data?.state
    }))
  )
);
        if (latestDirectorySnapshot) renderMemberDirectory(latestDirectorySnapshot);
      },
      error => {
        console.error("Realtime presence listener error:", error);
        showError("Unable to load live member presence.");
      }
    );
  }

  function listenForMemberDirectory() {
    if (unsubscribeDirectory) unsubscribeDirectory();

    unsubscribeDirectory = onSnapshot(
      collection(db, "memberDirectory"),
      snapshot => {
        if (!active) return;
        latestDirectorySnapshot = snapshot;
        renderMemberDirectory(snapshot);
      },
      error => {
        console.error("Member directory listener error:", error);
        membersElement.textContent = "Unable to load members. Check your Firestore rules.";
      }
    );

    listenForPresence();
  }

  function listenForChannelMessages() {
    stopMessages();

    const channelAtSubscription = activeChannel;
let initialMessageSnapshot = true;

messagesElement.innerHTML = '<div class="chat-notice">Loading messages...</div>';

    const messagesQuery = query(
      collection(db, "channels", channelAtSubscription, "messages"),
      orderBy("createdAt", "desc"),
      limit(100)
    );

    unsubscribeMessages = onSnapshot(
      messagesQuery,
      snapshot => {
        if (!active || activeView !== "channels" ||
            activeChannel !== channelAtSubscription) return;
          if (initialMessageSnapshot) {
  initialMessageSnapshot = false;
} else {
  snapshot.docChanges().forEach(change => {
    if (
      change.type === "added" &&
      change.doc.data().uid !== currentUser?.uid &&
      isMessageMentioned(change.doc.data())
    ) {
      showPingNotification(change.doc.data());
    }
  });
}
          
        messagesElement.replaceChildren();

        if (snapshot.empty) {
          const empty = document.createElement("div");
          empty.className = "chat-notice";
          empty.textContent = "No messages yet. Start the conversation!";
          messagesElement.appendChild(empty);
          return;
        }

        const messages = [];
        snapshot.forEach(item => messages.push({ id: item.id, data: item.data() }));

        messages.reverse().forEach(item => {
          messagesElement.appendChild(
            renderMessage(
              item.data,
              item.id,
              currentUser,
              canModerate,
              ["channels", channelAtSubscription, "messages"],
              (member, trigger) => openProfileCard(member, trigger)
            )
          );
        });

        messagesElement.scrollTop = messagesElement.scrollHeight;
      },
      error => {
        console.error("Chat listener error:", error);
        if (active && activeChannel === channelAtSubscription) {
          showError("Unable to load this channel. Check your Firestore rules.");
        }
      }
    );
  }

  function renderChannelButtons() {
    channelList.replaceChildren();

    CHANNELS.filter(channel => !channel.staffOnly || canModerate)
      .forEach(channel => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "chat-channel-button";

        if (activeView === "channels" && activeChannel === channel.id) {
          button.classList.add("active");
        }

        const symbol = document.createElement("span");
        symbol.className = "chat-channel-symbol";
        symbol.textContent = "#";

        const label = document.createElement("span");
        label.textContent = channel.id;

        button.append(symbol, label);
        button.addEventListener("click", () => switchChannel(channel.id));
        channelList.appendChild(button);
      });
  }

  function showDMHome() {
    activeView = "dms";
    activeConversationId = null;
    activeConversationMember = null;

    stopMessages();

    dmPanel.hidden = false;
    channelsPanel.hidden = true;
    dmTab.classList.add("active");
    channelsTab.classList.remove("active");

    chatTitle.textContent = "Direct Messages";
    channelDescription.textContent = "Your private conversations";

    messagesElement.replaceChildren();

    const notice = document.createElement("div");
    notice.className = "chat-notice";
    notice.textContent = currentUser
      ? "Choose a conversation on the left, or select a member and press Message."
      : "Please sign in to use Direct Messages.";

    messagesElement.appendChild(notice);

    renderConversationList();
    updateComposer();
    showError("");
  }

  function showChannelsHome() {
    activeView = "channels";
    activeConversationId = null;
    activeConversationMember = null;

    const channel = getActiveChannel();
    if (!channel || (channel.staffOnly && !canModerate)) {
      activeChannel = "general";
    }

    switchChannel(activeChannel);
  }

  function switchChannel(channelId) {
    const channel = CHANNELS.find(item => item.id === channelId);
    if (!channel || (channel.staffOnly && !canModerate)) return;

    activeChannel = channelId;
    activeView = "channels";
    activeConversationId = null;
    activeConversationMember = null;

    stopMessages();

    dmPanel.hidden = true;
    channelsPanel.hidden = false;
    dmTab.classList.remove("active");
    channelsTab.classList.add("active");

    chatTitle.textContent = `# ${channel.id}`;
    channelDescription.textContent = channel.description;

    renderChannelButtons();
    updateComposer();
    showError("");

    if (!canPostInChannel(channelId)) {
      showError("Only staff members can post in this channel.");
    }

    if (currentUser) {
      listenForChannelMessages();
    } else {
      messagesElement.textContent = "Sign in to view community chat.";
    }
  }

  async function sendMessage(event) {
    event.preventDefault();

    const messageText = input.value.trim();
    if (!messageText || !currentUser || !currentProfile || sendButton.disabled) return;

    const viewAtSend = activeView;
    const channelAtSend = activeChannel;
    const conversationAtSend = activeConversationId;
    const peerAtSend = activeConversationMember;

    sendButton.disabled = true;
    showError("");

    try {
      const messageData = {
  uid: currentUser.uid,
  username: currentProfile.username || "member",
  displayName: currentProfile.displayName || "Member",
  photoURL: currentProfile.photoURL || "",
  role: currentRole,
  message: messageText,
  ...(
    viewAtSend === "channels"
      ? parseMentions(messageText)
      : {
          mentionUids: [],
          mentionRoles: [],
          mentionEveryone: false
        }
  ),
  createdAt: serverTimestamp()
};

      if (viewAtSend === "channels") {
        if (!canPostInChannel(channelAtSend)) {
          throw new Error("You cannot post in this channel.");
        }

        await addDoc(
          collection(db, "channels", channelAtSend, "messages"),
          messageData
        );
      } else if (viewAtSend === "dms" && conversationAtSend && peerAtSend) {
        const conversationRef = doc(db, "directMessages", conversationAtSend);

        await addDoc(
          collection(db, "directMessages", conversationAtSend, "messages"),
          messageData
        );

        await updateDoc(conversationRef, {
          lastMessage: messageText.slice(0, 100),
          lastMessageAt: serverTimestamp(),
          lastSenderUid: currentUser.uid,
          updatedAt: serverTimestamp()
        });
      } else {
        return;
      }

      if (activeView === viewAtSend &&
          (viewAtSend === "channels"
            ? activeChannel === channelAtSend
            : activeConversationId === conversationAtSend)) {
        input.value = "";
        input.focus();
      }

    } catch (error) {
      console.error("Message send failed:", error);
      showError("Message could not be sent. Check your connection and permissions.");
    } finally {
      if (active) updateComposer();
    }
  }

  function handleDMTabClick() {
    showDMHome();
  }

  function handleChannelsTabClick() {
    showChannelsHome();
  }

  form.addEventListener("submit", sendMessage);
  dmTab.addEventListener("click", handleDMTabClick);
  channelsTab.addEventListener("click", handleChannelsTabClick);
  profileOverlay.addEventListener("click", handleProfileOverlayClick);
  document.addEventListener("keydown", handleProfileEscape);

  unsubscribeAuth = onAuthStateChanged(auth, async user => {
    if (!active) return;

    const generation = ++authGeneration;

    currentUser = user;
    currentProfile = null;
    currentRole = "Member";
    canModerate = false;
    conversations = [];
    activeConversationId = null;
    activeConversationMember = null;

    stopMessages();
    stopConversations();
    stopMemberDirectory();
    closeProfileCard();
    updateComposer();

    if (!user) {
      membersElement.textContent = "Sign in to join the conversation.";
      dmList.textContent = "Sign in to view your conversations.";
      messagesElement.textContent = "Please sign in to use chat.";
      showError("");
      return;
    }

    input.disabled = true;
    sendButton.disabled = true;

    try {
      await authPersistence;

      const profileSnapshot = await getDoc(doc(db, "users", user.uid));

      if (!active || generation !== authGeneration ||
          auth.currentUser?.uid !== user.uid) return;

      if (!profileSnapshot.exists()) {
        showError("Your account profile could not be found.");
        return;
      }

      currentProfile = profileSnapshot.data();

      const token = await user.getIdTokenResult(true);

      if (!active || generation !== authGeneration ||
          auth.currentUser?.uid !== user.uid) return;

      currentRole = ROLES.includes(token.claims.role)
        ? token.claims.role : "Member";

      
canModerate = STAFF_ROLES.includes(currentRole);

// Check for active moderation restrictions.
const apiBaseUrl = (
  globalThis.SECURDIAN_CONFIG?.API_URL || "http://localhost:3001"
).replace(/\/+$/, "");

const moderationToken = await user.getIdToken();

const moderationResponse = await fetch(
  `${apiBaseUrl}/api/moderation/status`,
  {
    headers: {
      Authorization: `Bearer ${moderationToken}`
    }
  }
);

if (!moderationResponse.ok) {
  throw new Error("Could not check moderation status.");
}

const moderationData = await moderationResponse.json();

if (!active || generation !== authGeneration ||
    auth.currentUser?.uid !== user.uid) return;


if (moderationData.punishment) {
  showModerationPopup(moderationData.punishment);

  if (moderationData.punishment.type === "ban") {
    input.disabled = true;
    sendButton.disabled = true;
    input.placeholder = "Chat unavailable while banned";

    membersElement.textContent = "Chat access is unavailable.";
    dmList.textContent = "Your chat access is currently restricted.";
    messagesElement.textContent =
      "Your ban is active. Submit an appeal using the popup.";

    chatTitle.textContent = "Chat access restricted";
    channelDescription.textContent = "An active ban prevents chat access.";

    return;
  }
}

listenForMemberDirectory();
listenForConversations();


      renderChannelButtons();
      showDMHome();

    } catch (error) {
      console.error("Chat initialization failed:", error);
      showError("Could not initialize chat. Please refresh and try again.");
    }
  });

    activeCleanup = () => {
    active = false;
    authGeneration++;

    closeProfileCard();
    stopMessages();
    stopConversations();
    stopMemberDirectory();

    if (unsubscribeAuth) {
      unsubscribeAuth();
      unsubscribeAuth = null;
    }

    form.removeEventListener("submit", sendMessage);
    dmTab.removeEventListener("click", handleDMTabClick);
    channelsTab.removeEventListener("click", handleChannelsTabClick);
    profileOverlay.removeEventListener("click", handleProfileOverlayClick);
    document.removeEventListener("keydown", handleProfileEscape);
  };
}

export function cleanupChat() {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

