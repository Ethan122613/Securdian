
import { auth, db, authPersistence } from "./firebase.js";
import { onAuthStateChanged } from "firebase/auth";

import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp
} from "firebase/firestore";

const ROLES = [
  "Owner",
  "Co-Owner",
  "Community Manager",
  "Admin",
  "Mod",
  "Member"
];

const STAFF_ROLES = [
  "Owner",
  "Co-Owner",
  "Community Manager",
  "Admin",
  "Mod"
];

let activeCleanup = null;

function addChatStyles() {
  if (document.getElementById("securdianChatStyles")) return;

  const style = document.createElement("style");
  style.id = "securdianChatStyles";

  style.textContent = `
    .chat-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 240px;
      width: 100%;
      height: 100%;
      min-height: 0;
      overflow: hidden;
      background: var(--bg, #111);
      color: var(--text, #f5f5f5);
    }

    .chat-main {
      display: flex;
      flex-direction: column;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .chat-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
      border-bottom: 1px solid var(--border, #2b2b2b);
    }

    .chat-header h2 {
      margin: 0;
      font-size: 18px;
    }

    .chat-header p {
      margin: 4px 0 0;
      color: var(--muted, #999);
      font-size: 12px;
    }

    .chat-messages {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 18px;
    }

    .chat-message {
      display: flex;
      gap: 11px;
      padding: 10px 8px;
      border-radius: 10px;
    }

    .chat-message:hover {
      background: var(--panel-hover, #222);
    }

    .chat-avatar {
      width: 38px;
      height: 38px;
      flex: 0 0 38px;
      overflow: hidden;
      display: grid;
      place-items: center;
      border-radius: 50%;
      color: white;
      background: var(--accent, #EF4444);
      font-weight: 700;
    }

    .chat-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .chat-message-content {
      flex: 1;
      min-width: 0;
    }

    .chat-message-heading {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 7px;
    }

    .chat-message-name {
      color: var(--text, #f5f5f5);
      font-size: 13px;
      font-weight: 800;
    }

    .chat-message-time {
      color: var(--muted, #999);
      font-size: 10px;
    }

    .chat-message-text {
      margin-top: 5px;
      color: var(--text, #f5f5f5);
      font-size: 13px;
      line-height: 1.55;
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }

    .chat-delete {
      border: 0;
      padding: 4px 7px;
      border-radius: 6px;
      color: var(--muted, #999);
      background: transparent;
      cursor: pointer;
      font-size: 11px;
    }

    .chat-delete:hover {
      color: #fff;
      background: #b91c1c;
    }

    .chat-role-badge {
      display: inline-flex;
      align-items: center;
      padding: 3px 7px;
      border-radius: 5px;
      color: white;
      background: #555;
      font-size: 9px;
      font-weight: 800;
      letter-spacing: .3px;
      line-height: 1.2;
    }

    .chat-role-owner {
      background: #b91c1c;
    }

    .chat-role-co-owner {
      background: #c2410c;
    }

    .chat-role-community-manager {
      background: #7e22ce;
    }

    .chat-role-admin {
      background: #1d4ed8;
    }

    .chat-role-mod {
      background: #047857;
    }

    .chat-role-member {
      background: #555;
    }

    .chat-composer {
      display: flex;
      gap: 10px;
      padding: 14px 18px;
      border-top: 1px solid var(--border, #2b2b2b);
    }

    .chat-composer input {
      flex: 1;
      min-width: 0;
      padding: 12px 14px;
      border: 1px solid var(--border, #333);
      border-radius: 10px;
      outline: none;
      color: var(--text, #fff);
      background: var(--panel, #191919);
    }

    .chat-composer input:focus {
      border-color: var(--accent, #EF4444);
    }

    .chat-composer button {
      padding: 0 18px;
      border: 0;
      border-radius: 10px;
      color: white;
      background: var(--accent, #EF4444);
      font-weight: 800;
      cursor: pointer;
    }

    .chat-composer button:disabled {
      opacity: .5;
      cursor: not-allowed;
    }

    .chat-error {
      min-height: 18px;
      padding: 0 18px 8px;
      color: #ff8585;
      font-size: 11px;
    }

    .chat-sidebar {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
      border-left: 1px solid var(--border, #2b2b2b);
      background: var(--panel, #191919);
    }

    .chat-sidebar-header {
      padding: 17px 14px;
      border-bottom: 1px solid var(--border, #2b2b2b);
      font-size: 11px;
      font-weight: 900;
      letter-spacing: .7px;
      text-transform: uppercase;
    }

    .chat-member-list {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 12px;
      color: var(--muted, #999);
      font-size: 12px;
      line-height: 1.6;
    }

    .chat-member-section {
      margin-bottom: 18px;
    }

    .chat-member-section-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin: 0 0 9px;
      color: var(--muted, #999);
      font-size: 10px;
      font-weight: 800;
      letter-spacing: .8px;
      text-transform: uppercase;
    }

    .chat-member-row {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
      padding: 7px 6px;
      margin-bottom: 4px;
      border-radius: 8px;
      background: transparent;
    }

    .chat-member-row:hover {
      background: var(--panel-hover, #222);
    }

    .chat-member-avatar {
      position: relative;
      width: 32px;
      height: 32px;
      flex: 0 0 32px;
      display: grid;
      place-items: center;
      overflow: hidden;
      border-radius: 50%;
      color: white;
      background: var(--accent, #EF4444);
      font-weight: 700;
    }

    .chat-member-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .chat-member-presence {
      position: absolute;
      right: 0;
      bottom: 0;
      width: 9px;
      height: 9px;
      border: 2px solid var(--panel, #191919);
      border-radius: 50%;
      background: #777;
    }

    .chat-member-presence.online {
      background: #22c55e;
    }

    .chat-member-details {
      min-width: 0;
      flex: 1;
    }

    .chat-member-name {
      overflow: hidden;
      color: var(--text, #f5f5f5);
      font-size: 12px;
      font-weight: 700;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .chat-member-username {
      overflow: hidden;
      color: var(--muted, #999);
      font-size: 10px;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .chat-member-empty {
      padding: 5px 2px;
      color: var(--muted, #999);
      font-size: 11px;
    }

    .chat-notice {
      padding: 20px;
      color: var(--muted, #999);
      text-align: center;
      font-size: 13px;
    }

    @media (max-width: 700px) {
      .chat-layout {
        grid-template-columns: minmax(0, 1fr);
      }

      .chat-sidebar {
        display: none;
      }
    }
  `;

  document.head.appendChild(style);
}

function createRoleBadge(role) {
  const badge = document.createElement("span");
  const safeRole = ROLES.includes(role) ? role : "Member";

  const roleClasses = {
    "Owner": "chat-role-owner",
    "Co-Owner": "chat-role-co-owner",
    "Community Manager": "chat-role-community-manager",
    "Admin": "chat-role-admin",
    "Mod": "chat-role-mod",
    "Member": "chat-role-member"
  };

  badge.className = `chat-role-badge ${roleClasses[safeRole]}`;
  badge.textContent = safeRole;

  return badge;
}

function formatMessageTime(timestamp) {
  if (!timestamp?.toDate) return "";

  return timestamp.toDate().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
}

function renderMessage(messageData, messageId, currentUser, canModerate) {
  const article = document.createElement("article");
  article.className = "chat-message";

  const avatar = document.createElement("div");
  avatar.className = "chat-avatar";

  const displayName = messageData.displayName || "Member";
  avatar.textContent = displayName.charAt(0).toUpperCase();

  if (messageData.photoURL) {
    const image = document.createElement("img");
    image.src = messageData.photoURL;
    image.alt = "Profile";
    image.onerror = () => image.remove();
    avatar.replaceChildren(image);
  }

  const content = document.createElement("div");
  content.className = "chat-message-content";

  const heading = document.createElement("div");
  heading.className = "chat-message-heading";

  const name = document.createElement("span");
  name.className = "chat-message-name";
  name.textContent = displayName;

  const roleBadge = createRoleBadge(messageData.role);
  const time = document.createElement("span");
  time.className = "chat-message-time";
  time.textContent = formatMessageTime(messageData.createdAt);

  heading.append(name, roleBadge, time);

  const message = document.createElement("div");
  message.className = "chat-message-text";
  message.textContent = messageData.message || "";

  content.append(heading, message);

  const canDelete =
    currentUser &&
    (
      messageData.uid === currentUser.uid ||
      canModerate
    );

  if (canDelete) {
    const deleteButton = document.createElement("button");
    deleteButton.className = "chat-delete";
    deleteButton.type = "button";
    deleteButton.textContent = "Delete";

    deleteButton.addEventListener("click", async () => {
      if (!confirm("Delete this message?")) return;

      try {
        await deleteDoc(
          doc(db, "channels", "general", "messages", messageId)
        );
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
      <main class="chat-main">
        <header class="chat-header">
          <div>
            <h2>Community Chat</h2>
            <p># general</p>
          </div>
        </header>

        <div class="chat-messages" id="chatMessages">
          <div class="chat-notice">Connecting to chat...</div>
        </div>

        <div class="chat-error" id="chatError"></div>

        <form class="chat-composer" id="chatForm">
          <input
            id="chatInput"
            type="text"
            maxlength="1000"
            placeholder="Message #general"
            autocomplete="off"
            disabled
          >
          <button id="chatSend" type="submit" disabled>Send</button>
        </form>
      </main>

      <aside class="chat-sidebar">
        <div class="chat-sidebar-header">Members</div>
        <div class="chat-member-list" id="chatMembers">
          Sign in to view community members.
        </div>
      </aside>
    </div>
  `;

  const messagesElement = container.querySelector("#chatMessages");
  const membersElement = container.querySelector("#chatMembers");
  const input = container.querySelector("#chatInput");
  const form = container.querySelector("#chatForm");
  const sendButton = container.querySelector("#chatSend");
  const errorElement = container.querySelector("#chatError");

  let currentUser = null;
  let currentProfile = null;
  let currentRole = "Member";
  let canModerate = false;

  let unsubscribeMessages = null;
  let unsubscribeDirectory = null;
  let unsubscribeAuth = null;
  let directoryRefreshTimer = null;
  let latestDirectorySnapshot = null;
  let active = true;

  function showError(message) {
    errorElement.textContent = message;
  }

  function stopMessages() {
    if (unsubscribeMessages) {
      unsubscribeMessages();
      unsubscribeMessages = null;
    }
  }

  function stopMemberDirectory() {
    if (unsubscribeDirectory) {
      unsubscribeDirectory();
      unsubscribeDirectory = null;
    }

    if (directoryRefreshTimer) {
      clearInterval(directoryRefreshTimer);
      directoryRefreshTimer = null;
    }

    latestDirectorySnapshot = null;
  }

  function renderMemberRow(member, isOnline) {
    const row = document.createElement("div");
    row.className = "chat-member-row";

    const avatar = document.createElement("div");
    avatar.className = "chat-member-avatar";

    const displayName = member.displayName || "Member";
    avatar.textContent = displayName.charAt(0).toUpperCase();

    if (member.photoURL) {
      const image = document.createElement("img");
      image.src = member.photoURL;
      image.alt = `${displayName} profile picture`;
      image.onerror = () => {
        image.remove();
        avatar.insertBefore(
          document.createTextNode(displayName.charAt(0).toUpperCase()),
          avatar.firstChild
        );
      };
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
    const onlineCutoff = Date.now() - 90000;

    snapshot.forEach(memberDoc => {
      const member = memberDoc.data();
      const lastSeen = member.lastSeenAt?.toMillis
        ? member.lastSeenAt.toMillis()
        : 0;

      if (lastSeen >= onlineCutoff) {
        onlineMembers.push(member);
      } else {
        offlineMembers.push(member);
      }
    });

    const sortMembers = (a, b) =>
      (a.displayName || a.username || "").localeCompare(
        b.displayName || b.username || ""
      );

    onlineMembers.sort(sortMembers);
    offlineMembers.sort(sortMembers);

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
        empty.textContent = online
          ? "No one online right now."
          : "No offline members.";
        section.appendChild(empty);
      } else {
        members.forEach(member => {
          section.appendChild(renderMemberRow(member, online));
        });
      }

      membersElement.appendChild(section);
    };

    addSection("Online", onlineMembers, true);
    addSection("Offline", offlineMembers, false);
  }

  function listenForMemberDirectory() {
    stopMemberDirectory();

    unsubscribeDirectory = onSnapshot(
      collection(db, "memberDirectory"),
      snapshot => {
        if (!active) return;

        latestDirectorySnapshot = snapshot;
        renderMemberDirectory(snapshot);

        if (!directoryRefreshTimer) {
          directoryRefreshTimer = setInterval(() => {
            if (active && latestDirectorySnapshot) {
              renderMemberDirectory(latestDirectorySnapshot);
            }
          }, 15000);
        }
      },
      error => {
        console.error("Member directory listener error:", error);
        membersElement.textContent =
          "Unable to load members. Check your Firestore rules.";
      }
    );
  }

  function listenForMessages() {
    stopMessages();

    const messagesQuery = query(
      collection(db, "channels", "general", "messages"),
      orderBy("createdAt", "desc"),
      limit(100)
    );

    unsubscribeMessages = onSnapshot(
      messagesQuery,
      snapshot => {
        if (!active) return;

        messagesElement.replaceChildren();

        if (snapshot.empty) {
          const empty = document.createElement("div");
          empty.className = "chat-notice";
          empty.textContent =
            "No messages yet. Start the conversation!";

          messagesElement.appendChild(empty);
          return;
        }

        const messages = [];

        snapshot.forEach(messageDoc => {
          messages.push({
            id: messageDoc.id,
            data: messageDoc.data()
          });
        });

        messages.reverse().forEach(item => {
          messagesElement.appendChild(
            renderMessage(
              item.data,
              item.id,
              currentUser,
              canModerate
            )
          );
        });

        messagesElement.scrollTop =
          messagesElement.scrollHeight;
      },
      error => {
        console.error("Chat listener error:", error);
        showError(
          "Unable to load messages. Check your Firestore rules."
        );
      }
    );
  }

  async function sendMessage(event) {
    event.preventDefault();

    const messageText = input.value.trim();

    if (
      !messageText ||
      !currentUser ||
      !currentProfile ||
      sendButton.disabled
    ) {
      return;
    }

    sendButton.disabled = true;
    showError("");

    try {
      await addDoc(
        collection(db, "channels", "general", "messages"),
        {
          uid: currentUser.uid,
          username: currentProfile.username,
          displayName: currentProfile.displayName,
          photoURL: currentProfile.photoURL || "",
          role: currentRole,
          message: messageText,
          createdAt: serverTimestamp()
        }
      );

      input.value = "";
      input.focus();
    } catch (error) {
      console.error("Message send failed:", error);
      showError(
        "Message could not be sent. Check your connection and permissions."
      );
    } finally {
      if (active && currentUser) {
        sendButton.disabled = false;
      }
    }
  }

  form.addEventListener("submit", sendMessage);

  unsubscribeAuth = onAuthStateChanged(auth, async user => {
    if (!active) return;

    currentUser = user;
    currentProfile = null;
    currentRole = "Member";
    canModerate = false;

    stopMessages();
    stopMemberDirectory();

    if (!user) {
      input.disabled = true;
      sendButton.disabled = true;

      membersElement.textContent =
        "Sign in to join the conversation.";

      messagesElement.textContent =
        "Please sign in to view community chat.";

      return;
    }

    input.disabled = true;
    sendButton.disabled = true;

    try {
      await authPersistence;

      const profileSnapshot = await getDoc(
        doc(db, "users", user.uid)
      );

      if (
        !active ||
        auth.currentUser?.uid !== user.uid
      ) {
        return;
      }

      if (!profileSnapshot.exists()) {
        showError("Your account profile could not be found.");
        return;
      }

      currentProfile = profileSnapshot.data();

      const token = await user.getIdTokenResult(true);

      if (
        !active ||
        auth.currentUser?.uid !== user.uid
      ) {
        return;
      }

      currentRole = ROLES.includes(token.claims.role)
        ? token.claims.role
        : "Member";

      canModerate = STAFF_ROLES.includes(currentRole);

      input.disabled = false;
      sendButton.disabled = false;

      listenForMemberDirectory();
      listenForMessages();
    } catch (error) {
      console.error("Chat initialization failed:", error);
      showError(
        "Could not initialize chat. Please refresh and try again."
      );
    }
  });

  activeCleanup = () => {
    active = false;

    stopMessages();
    stopMemberDirectory();

    if (unsubscribeAuth) {
      unsubscribeAuth();
      unsubscribeAuth = null;
    }

    form.removeEventListener("submit", sendMessage);
  };
}

export function cleanupChat() {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}
