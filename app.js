
import { renderChat, cleanupChat } from "./chat.js";

const root = document.documentElement;
const body = document.body;

const defaultSettings = {
  theme: "dark",
  accent: "#EF4444",
  spacing: "comfortable",
  corners: "rounded",
  notifications: false
};

function loadSettings() {
  try {
    return {
      ...defaultSettings,
      ...JSON.parse(
        localStorage.getItem("securdian-settings") || "{}"
      )
    };
  } catch {
    return { ...defaultSettings };
  }
}

let settings = loadSettings();

function saveSettings() {
  localStorage.setItem(
    "securdian-settings",
    JSON.stringify(settings)
  );
}

function applySettings() {
  root.style.setProperty("--accent", settings.accent);

  body.classList.toggle(
    "light-theme",
    settings.theme === "light"
  );

  body.classList.toggle(
    "square-corners",
    settings.corners === "square"
  );

  body.classList.toggle(
    "compact-layout",
    settings.spacing === "compact"
  );

  if (settings.theme === "system") {
    const prefersLight = window.matchMedia(
      "(prefers-color-scheme: light)"
    ).matches;

    body.classList.toggle("light-theme", prefersLight);
  }

  saveSettings();
}

function navigate(page) {
  const pageContent = document.getElementById("pageContent");

  if (page !== "Chat") {
    cleanupChat();
  }

  pageContent.classList.toggle(
    "browser-page",
    page === "Browser Tab"
  );

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  document.getElementById("pageTitle").textContent = page;

  if (page === "Home") {
    renderHome();
  } else if (page === "Settings") {
    renderSettings();
  } else if (page === "Browser Tab") {
    renderBrowserTab();
  } else if (page === "Chat") {
    renderChat(pageContent);
  } else {
    renderComingSoon(page);
  }

  document.getElementById("sidebar").classList.remove("open");
}

function renderHome() {
  document.getElementById("pageContent").innerHTML = `
    <section class="welcome">
      <div>
        <div class="eyebrow">YOUR DIGITAL WORKSPACE</div>
        <h1>Welcome to <span>SECURDIAN</span></h1>
        <p>Your browser, your community, your world.</p>
      </div>
      <div class="welcome-mark">S</div>
    </section>

    <section class="search-panel">
      <div class="search-heading">
        <h2>What are you looking for?</h2>
        <p>Search the web or enter a website address.</p>
      </div>

      <form id="searchForm" class="search-form">
        <span class="search-icon">⌕</span>
        <input
          id="searchInput"
          type="text"
          placeholder="Search or enter a website URL..."
          autocomplete="off"
        >
        <button type="submit">Search</button>
      </form>

      <div class="search-note">
        Search opens in the Securdian Browser.
      </div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h2>Quick Access</h2>
        <p>Jump into your favorite sections.</p>
      </div>

      <div class="quick-grid">
        ${quickCard("Browser Tab", "🌐", "Browse the internet")}
        ${quickCard("Games", "🎮", "Play browser games")}
        ${quickCard("Chat", "💬", "Talk with your community")}
        ${quickCard("AI", "✧", "Explore AI providers")}
        ${quickCard("Extensions", "🧩", "Customize your browser")}
      </div>
    </section>

    <section class="section">
      <div class="section-heading">
        <h2>Your Workspace</h2>
        <p>Your browser tools will appear here.</p>
      </div>

      <div class="workspace-grid">
        <div class="workspace-card">
          <span class="workspace-icon">🔖</span>
          <div>
            <strong>Bookmarks</strong>
            <p>Save and organize your favorite websites.</p>
          </div>
        </div>

        <div class="workspace-card">
          <span class="workspace-icon">▣</span>
          <div>
            <strong>Tabs</strong>
            <p>Your saved browsing sessions will appear here.</p>
          </div>
        </div>
      </div>
    </section>
  `;

  document.getElementById("searchForm")
    .addEventListener("submit", handleSearch);

  document.querySelectorAll("[data-open]").forEach(button => {
    button.addEventListener("click", () => {
      navigate(button.dataset.open);
    });
  });
}

function quickCard(page, icon, description) {
  const title = page === "Chat"
    ? "Community Chat"
    : page === "AI"
      ? "AI Assistant"
      : page;

  return `
    <button class="quick-card" data-open="${page}">
      <span class="quick-icon">${icon}</span>
      <strong>${title}</strong>
      <small>${description}</small>
    </button>
  `;
}

function renderBrowserTab() {
  document.getElementById("pageContent").innerHTML = `
    <section class="browser-dashboard">
      <iframe
        id="securdianBrowserFrame"
        src="/proxy.html"
        title="Securdian Browser"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </section>
  `;
}

function renderComingSoon(page) {
  const descriptions = {
    Games: "Your browser game collection will live here.",
    Music: "Your music services and authorized audio sources will live here.",
    Movies: "Discover movies through legal streaming services.",
    AI: "Connect supported AI providers through secure server endpoints.",
    Extensions: "Manage your browser extensions and tools."
  };

  document.getElementById("pageContent").innerHTML = `
    <section class="welcome">
      <div>
        <div class="eyebrow">SECURDIAN WORKSPACE</div>
        <h1>${page}</h1>
        <p>${descriptions[page] || "This section is being developed."}</p>
      </div>
      <div class="welcome-mark">S</div>
    </section>

    <section class="settings-panel">
      <h2>${page} is under development</h2>
      <p style="color:var(--muted); margin-top:12px; font-size:13px;">
        This section will be connected to its working features in a later
        development stage.
      </p>
    </section>
  `;
}

function renderSettings() {
  const colors = [
    "#EF4444",
    "#3B82F6",
    "#8B5CF6",
    "#06B6D4",
    "#22C55E",
    "#F59E0B",
    "#EC4899",
    "#FFFFFF"
  ];

  document.getElementById("pageContent").innerHTML = `
    <section class="welcome">
      <div>
        <div class="eyebrow">MAKE IT YOURS</div>
        <h1>Customization</h1>
        <p>Personalize the appearance of your Securdian workspace.</p>
      </div>
      <div class="welcome-mark">⚙</div>
    </section>

    <section class="settings-panel">
      <h2>Appearance</h2>

      <div class="setting-row">
        <div>
          <strong>Theme</strong>
          <p>Choose your preferred color scheme.</p>
        </div>

        <select class="setting-control" id="themeSetting">
          <option value="dark">Dark</option>
          <option value="light">Light</option>
          <option value="system">System</option>
        </select>
      </div>

      <div class="setting-row">
        <div>
          <strong>Accent Color</strong>
          <p>Choose the highlight color used throughout the app.</p>
        </div>

        <div class="color-options">
          ${colors.map(color => `
            <button
              class="color-choice ${settings.accent === color ? "selected" : ""}"
              data-color="${color}"
              style="background:${color}"
              aria-label="Choose ${color}">
            </button>
          `).join("")}
        </div>
      </div>

      <div class="setting-row">
        <div>
          <strong>Layout Spacing</strong>
          <p>Choose compact or comfortable spacing.</p>
        </div>

        <select class="setting-control" id="spacingSetting">
          <option value="comfortable">Comfortable</option>
          <option value="compact">Compact</option>
        </select>
      </div>

      <div class="setting-row">
        <div>
          <strong>Corner Style</strong>
          <p>Choose rounded or square interface corners.</p>
        </div>

        <select class="setting-control" id="cornersSetting">
          <option value="rounded">Rounded</option>
          <option value="square">Square</option>
        </select>
      </div>

            <div class="setting-row">
        <div>
          <strong>Browser Notifications</strong>
          <p id="notificationDescription">
            Receive notifications from Securdian in your browser.
          </p>
        </div>

        <button class="setting-control" id="notificationSetting">
          Enable
        </button>
      </div>
      <div class="setting-row">
        <div>
          <strong>Reset Appearance</strong>
          <p>Restore the default Securdian appearance.</p>
        </div>

        <button class="setting-control" id="resetSettings">
          Reset
        </button>
      </div>
    </section>
  `;

  const theme = document.getElementById("themeSetting");
  const spacing = document.getElementById("spacingSetting");
  const corners = document.getElementById("cornersSetting");

  theme.value = settings.theme;
  spacing.value = settings.spacing;
  corners.value = settings.corners;

  theme.addEventListener("change", event => {
    settings.theme = event.target.value;
    applySettings();
  });

  spacing.addEventListener("change", event => {
    settings.spacing = event.target.value;
    applySettings();
  });

  corners.addEventListener("change", event => {
    settings.corners = event.target.value;
    applySettings();
  });

  document.querySelectorAll("[data-color]").forEach(button => {
    button.addEventListener("click", () => {
      settings.accent = button.dataset.color;
      applySettings();
      renderSettings();
    });
  });

    const notificationButton = document.getElementById("notificationSetting");
  const notificationDescription = document.getElementById("notificationDescription");

  function updateNotificationSetting() {
    notificationButton.textContent = settings.notifications
      ? "Disable"
      : "Enable";

    if (!("Notification" in window)) {
      notificationButton.disabled = true;
      notificationDescription.textContent =
        "Your browser does not support notifications.";
      return;
    }

    if (Notification.permission === "denied") {
      notificationButton.disabled = true;
      notificationDescription.textContent =
        "Notifications are blocked by your browser. Change your browser's site permissions to enable them.";
      return;
    }

    notificationButton.disabled = false;

    notificationDescription.textContent = settings.notifications
      ? "Browser notifications are enabled."
      : "Browser notifications are disabled.";
  }

  updateNotificationSetting();

  notificationButton.addEventListener("click", async () => {
    if (settings.notifications) {
      settings.notifications = false;
      saveSettings();
      updateNotificationSetting();
      return;
    }

    if (!("Notification" in window)) {
      return;
    }

    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      settings.notifications = false;
      saveSettings();
      updateNotificationSetting();
      return;
    }

    settings.notifications = true;
    saveSettings();
    updateNotificationSetting();
  });
  
  document.getElementById("resetSettings")
    .addEventListener("click", () => {
      settings = { ...defaultSettings };
      applySettings();
      renderSettings();
    });
}

function handleSearch(event) {
  event.preventDefault();

  const input = document.getElementById("searchInput");
  const query = input.value.trim();

  if (!query) return;

  navigate("Browser Tab");

  const sendSearch = () => {
    const frame = document.getElementById("securdianBrowserFrame");

    if (!frame) return;

    const sendToBrowser = () => {
      try {
        const address = frame.contentDocument?.getElementById("address");
        const form = frame.contentDocument?.getElementById("addressForm");

        if (!address || !form) return false;

        address.value = query;
        form.requestSubmit();

        return true;
      } catch (error) {
        console.error("Could not send search to browser:", error);
        return false;
      }
    };

    if (!sendToBrowser()) {
      frame.addEventListener("load", sendToBrowser, { once: true });
    }
  };

  requestAnimationFrame(sendSearch);
}

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.page);
  });
});

document.getElementById("quickSettings")
  .addEventListener("click", () => {
    navigate("Settings");
  });

document.getElementById("menuButton")
  .addEventListener("click", () => {
    document.getElementById("sidebar")
      .classList.toggle("open");
  });

applySettings();
