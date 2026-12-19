
import { LibcurlClient } from "@mercuryworkshop/libcurl-transport";

const addressInput = document.getElementById("address");
const addressForm = document.getElementById("addressForm");
const browser = document.getElementById("browser");
const tabsContainer = document.getElementById("tabs");
const bookmarksContainer = document.getElementById("bookmarks");
const statusElement = document.getElementById("status");

const startPage = document.getElementById("startPage");
const homeSearchForm = document.getElementById("homeSearchForm");
const homeSearch = document.getElementById("homeSearch");
const searchEngineSelect = document.getElementById("searchEngine");

const LOGO_URL =
  "https://www.image2url.com/r2/default/images/1797115058679-60c98077-c32e-49c1-9d88-b334948d4a26.jpg";

const SEARCH_ENGINES = {
  google: "https://www.google.com/search?q=",
  duckduckgo: "https://duckduckgo.com/?q=",
  bing: "https://www.bing.com/search?q=",
  yahoo: "https://search.yahoo.com/search?p=",
  brave: "https://search.brave.com/search?q="
};

const BOOKMARKS_KEY = "securdian-bookmarks";

let controller = null;
let activeTabId = null;
let nextTabId = 1;

const tabs = [];

let selectedSearchEngine =
  localStorage.getItem("securdian-search-engine") || "google";

if (!SEARCH_ENGINES[selectedSearchEngine]) {
  selectedSearchEngine = "google";
}

searchEngineSelect.value = selectedSearchEngine;

/* STATUS */

function setStatus(message) {
  statusElement.textContent = message;
}

/* SEARCH */

function getSearchUrl(query) {
  return SEARCH_ENGINES[selectedSearchEngine] +
    encodeURIComponent(query);
}

function normalizeAddress(value) {
  const input = value.trim();

  if (!input) return null;

  if (/^https?:\/\//i.test(input)) {
    return input;
  }

  if (
    input.includes(".") &&
    !input.includes(" ") &&
    !input.startsWith(".")
  ) {
    return "https://" + input;
  }

  return getSearchUrl(input);
}

/* FAVICON */

function getFavicon(url) {
  try {
    const hostname = new URL(url).hostname;

    return "https://www.google.com/s2/favicons?domain=" +
      encodeURIComponent(hostname) + "&sz=64";
  } catch {
    return LOGO_URL;
  }
}

/* BOOKMARK STORAGE */

function getBookmarks() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(BOOKMARKS_KEY) || "[]"
    );

    return Array.isArray(saved)
      ? saved.filter(item =>
          item &&
          typeof item.url === "string" &&
          typeof item.title === "string"
        )
      : [];
  } catch {
    return [];
  }
}

function storeBookmarks(bookmarks) {
  localStorage.setItem(
    BOOKMARKS_KEY,
    JSON.stringify(bookmarks)
  );

  renderBookmarks();
}

function addBookmark(url, title) {
  const bookmarks = getBookmarks();

  const existing = bookmarks.find(
    item => item.url === url
  );

  if (existing) {
    setStatus("This page is already bookmarked.");
    return false;
  }

  bookmarks.push({
    id: crypto.randomUUID
      ? crypto.randomUUID()
      : String(Date.now()) + Math.random(),
    title: title || url,
    url,
    createdAt: Date.now()
  });

  storeBookmarks(bookmarks);
  setStatus("Bookmark saved.");

  return true;
}

function deleteBookmark(id) {
  const bookmarks = getBookmarks().filter(
    item => item.id !== id
  );

  storeBookmarks(bookmarks);
  setStatus("Bookmark deleted.");
}

function renameBookmark(id) {
  const bookmarks = getBookmarks();
  const bookmark = bookmarks.find(
    item => item.id === id
  );

  if (!bookmark) return;

  const newTitle = prompt(
    "Enter a new bookmark name:",
    bookmark.title
  );

  if (newTitle === null) return;

  const trimmed = newTitle.trim();

  if (!trimmed) {
    alert("Bookmark name cannot be empty.");
    return;
  }

  bookmark.title = trimmed;

  storeBookmarks(bookmarks);
  setStatus("Bookmark renamed.");
}

/* BOOKMARK BAR */

function renderBookmarks() {
  bookmarksContainer.replaceChildren();

  const bookmarks = getBookmarks();

  bookmarks.forEach(bookmark => {
    const wrapper = document.createElement("div");
    wrapper.className = "bookmark-item";

    const openButton = document.createElement("button");
    openButton.className = "bookmark";
    openButton.textContent = bookmark.title;
    openButton.title = bookmark.url;

    openButton.addEventListener("click", () => {
      navigate(bookmark.url);
    });

    const menuButton = document.createElement("button");
    menuButton.className = "bookmark-menu";
    menuButton.textContent = "⋮";
    menuButton.title = "Bookmark options";

    menuButton.addEventListener("click", event => {
      event.stopPropagation();

      const choice = prompt(
        "Bookmark options:\n1. Rename\n2. Delete\n\nEnter 1 or 2:"
      );

      if (choice === "1") {
        renameBookmark(bookmark.id);
      } else if (choice === "2") {
        deleteBookmark(bookmark.id);
      }
    });

    wrapper.append(openButton, menuButton);
    bookmarksContainer.appendChild(wrapper);
  });

  const managerButton = document.createElement("button");
  managerButton.className = "bookmark-manager-button";
  managerButton.textContent = "Manage Bookmarks";
  managerButton.addEventListener("click", openBookmarkManager);

  bookmarksContainer.appendChild(managerButton);
}

/* BOOKMARK MANAGER */

function openBookmarkManager() {
  const existing = document.getElementById(
    "bookmarkManagerOverlay"
  );

  if (existing) {
    existing.remove();
    return;
  }

  const overlay = document.createElement("div");
  overlay.id = "bookmarkManagerOverlay";

  overlay.innerHTML = `
    <div class="bookmark-manager">
      <div class="bookmark-manager-header">
        <div>
          <h2>Bookmarks</h2>
          <p>Manage your saved websites.</p>
        </div>
        <button class="bookmark-manager-close">×</button>
      </div>

      <div class="bookmark-manager-list"></div>

      <div class="bookmark-manager-footer">
        <span class="bookmark-count"></span>
        <button class="bookmark-manager-done">Done</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const list = overlay.querySelector(
    ".bookmark-manager-list"
  );

  function refreshList() {
    list.replaceChildren();

    const bookmarks = getBookmarks();

    overlay.querySelector(".bookmark-count").textContent =
      `${bookmarks.length} saved bookmark${bookmarks.length === 1 ? "" : "s"}`;

    if (!bookmarks.length) {
      const empty = document.createElement("p");
      empty.className = "bookmark-empty";
      empty.textContent = "You haven't saved any bookmarks yet.";
      list.appendChild(empty);
      return;
    }

    bookmarks.forEach(bookmark => {
      const item = document.createElement("div");
      item.className = "bookmark-manager-item";

      const info = document.createElement("div");
      info.className = "bookmark-manager-info";

      const title = document.createElement("strong");
      title.textContent = bookmark.title;

      const url = document.createElement("span");
      url.textContent = bookmark.url;

      info.append(title, url);

      const actions = document.createElement("div");
      actions.className = "bookmark-manager-actions";

      const open = document.createElement("button");
      open.textContent = "Open";

      open.addEventListener("click", () => {
        overlay.remove();
        navigate(bookmark.url);
      });

      const rename = document.createElement("button");
      rename.textContent = "Rename";

      rename.addEventListener("click", () => {
        renameBookmark(bookmark.id);
        refreshList();
      });

      const remove = document.createElement("button");
      remove.textContent = "Delete";
      remove.className = "bookmark-delete";

      remove.addEventListener("click", () => {
        deleteBookmark(bookmark.id);
        refreshList();
      });

      actions.append(open, rename, remove);
      item.append(info, actions);
      list.appendChild(item);
    });
  }

  refreshList();

  overlay.querySelector(".bookmark-manager-close")
    .addEventListener("click", () => overlay.remove());

  overlay.querySelector(".bookmark-manager-done")
    .addEventListener("click", () => overlay.remove());

  overlay.addEventListener("click", event => {
    if (event.target === overlay) {
      overlay.remove();
    }
  });
}

/* TAB URL UPDATES */

function updateTabUrl(id, url) {
  const tab = tabs.find(item => item.id === id);

  if (!tab || !url) return;

  tab.url = String(url);
  tab.isHome = false;
  tab.favicon = getFavicon(tab.url);

  try {
    tab.title = new URL(tab.url).hostname;
  } catch {
    tab.title = "New Tab";
  }

  if (activeTabId === id) {
    addressInput.value = tab.url;
    startPage.classList.remove("visible");
  }

  renderTabs();
}

/* HOMEPAGE */

function showHome(id) {
  const tab = tabs.find(item => item.id === id);

  if (!tab) return;

  tab.isHome = true;
  tab.url = "";
  tab.title = "New Tab";
  tab.favicon = LOGO_URL;

  tab.iframe.classList.remove("active");

  if (activeTabId === id) {
    addressInput.value = "";
    homeSearch.value = "";
    startPage.classList.add("visible");
    startPage.style.display = "block";
    homeSearch.focus();
  }

  renderTabs();
  setStatus("Securdian homepage.");
}

/* PROXY INITIALIZATION */

async function initializeProxy() {
  try {
    setStatus("Registering Scramjet service worker...");

    if (!("serviceWorker" in navigator)) {
      throw new Error("Service workers are not supported.");
    }

    const registration = await navigator.serviceWorker.register(
      "/sw.js",
      {
        scope: "/",
        updateViaCache: "none"
      }
    );

    await navigator.serviceWorker.ready;

    let serviceworker = navigator.serviceWorker.controller;

    if (!serviceworker) {
      serviceworker = registration.active;
    }

    if (!serviceworker) {
      throw new Error("Service worker did not activate.");
    }

    setStatus("Connecting to proxy transport...");

    const localWispUrl = (() => {
  const scheme = location.protocol === "https:" ? "wss:" : "ws:";
  return `${scheme}//${location.host}/wisp/`;
})();

const wispUrl = (
  import.meta.env.VITE_WISP_URL || localWispUrl
).replace(/\/+$/, "") + "/";

const transport = new LibcurlClient({
  wisp: wispUrl
});

    await transport.init();

    setStatus("Initializing Scramjet controller...");

    controller = new window.$scramjetController.Controller({
      serviceworker,
      transport,
      config: {
        prefix: "/~/scramjet/",
        scramjetPath: "/scram/scramjet.js",
        wasmPath: "/scram/scramjet.wasm",
        injectPath: "/controller/controller.inject.js"
      }
    });

    await controller.wait();

    setInterval(() => {
      navigator.serviceWorker.controller?.postMessage("keepalive");
    }, 15000);

    renderBookmarks();
    setStatus("Securdian Browser ready.");

    createTab();

  } catch (error) {
    console.error("Proxy initialization failed:", error);
    setStatus("Proxy initialization failed: " + error.message);
  }
}

/* TABS */

function createTab(initialUrl = null) {
  if (!controller) return;

  const id = nextTabId++;

  const iframe = document.createElement("iframe");
  iframe.className = "browser-frame";

  iframe.setAttribute(
    "allow",
    "autoplay; fullscreen; clipboard-read; clipboard-write"
  );

  iframe.setAttribute("referrerpolicy", "no-referrer");

  browser.appendChild(iframe);

  const urlWatcher = new window.$scramjetUtils.UrlWatcherPlugin(
    url => updateTabUrl(id, url)
  );

  const frame = controller.createFrame(iframe, {
    plugins: [urlWatcher]
  });

  const tab = {
    id,
    iframe,
    frame,
    url: "",
    title: "New Tab",
    favicon: LOGO_URL,
    isHome: true
  };

  tabs.push(tab);

  iframe.addEventListener("load", () => {
    const currentTab = tabs.find(item => item.iframe === iframe);

    if (
      currentTab &&
      currentTab.id === activeTabId &&
      !currentTab.isHome &&
      currentTab.url
    ) {
      setStatus("Loaded " + currentTab.url);
    }
  });

  switchTab(id);

  if (initialUrl) {
    navigate(initialUrl);
  } else {
    showHome(id);
  }

  return tab;
}

function switchTab(id) {
  const tab = tabs.find(item => item.id === id);

  if (!tab) return;

  activeTabId = id;

  tabs.forEach(item => {
    item.iframe.classList.toggle(
      "active",
      item.id === id && !item.isHome
    );
  });

  if (tab.isHome) {
    addressInput.value = "";
    startPage.classList.add("visible");
  } else {
    addressInput.value = tab.url;
    startPage.classList.remove("visible");
  }

  renderTabs();

  setStatus(
    tab.isHome
      ? "Securdian homepage."
      : "Viewing " + tab.url
  );
}

function closeTab(id) {
  const index = tabs.findIndex(item => item.id === id);

  if (index === -1) return;

  const closingActiveTab = activeTabId === id;
  const tab = tabs[index];

  tab.iframe.remove();
  tabs.splice(index, 1);

  if (tabs.length === 0) {
    activeTabId = null;
    renderTabs();
    createTab();
    return;
  }

  if (closingActiveTab) {
    const nextIndex = Math.min(index, tabs.length - 1);
    switchTab(tabs[nextIndex].id);
  } else {
    renderTabs();
  }

  setStatus("Tab closed.");
}

function renderTabs() {
  tabsContainer.replaceChildren();

  tabs.forEach(tab => {
    const tabElement = document.createElement("div");

    tabElement.className =
      "tab" + (tab.id === activeTabId ? " active" : "");

    tabElement.title = tab.url || "Securdian Homepage";

    const favicon = document.createElement("img");
    favicon.className = "tab-favicon";
    favicon.src = tab.favicon || LOGO_URL;
    favicon.alt = "";

    favicon.addEventListener("error", () => {
      favicon.src = LOGO_URL;
    }, { once: true });

    const title = document.createElement("span");
    title.className = "tab-title";
    title.textContent = tab.title;

    const closeButton = document.createElement("button");
    closeButton.className = "tab-close";
    closeButton.type = "button";
    closeButton.textContent = "×";
    closeButton.title = "Close tab";

    closeButton.addEventListener("click", event => {
      event.stopPropagation();
      closeTab(tab.id);
    });

    tabElement.addEventListener("click", () => {
      switchTab(tab.id);
    });

    tabElement.append(favicon, title, closeButton);
    tabsContainer.appendChild(tabElement);
  });
}

/* NAVIGATION */
window.addEventListener("securdian:navigate", event => {
  if (event.detail) {
    navigate(event.detail);
  }
});

function navigate(url) {
  const tab = tabs.find(item => item.id === activeTabId);

  if (!tab || !controller) return;

  const normalized = normalizeAddress(url);

  if (!normalized) return;

  tab.url = normalized;
  tab.isHome = false;
  tab.favicon = getFavicon(normalized);

  try {
    tab.title = new URL(normalized).hostname;
  } catch {
    tab.title = "New Tab";
  }

  addressInput.value = normalized;

  startPage.classList.remove("visible");
  tab.iframe.classList.add("active");

  renderTabs();

  setStatus("Loading " + normalized);

  try {
    tab.frame.go(normalized);
  } catch (error) {
    console.error("Navigation failed:", error);
    setStatus("Navigation failed: " + error.message);
  }
}

/* SAVE CURRENT PAGE */

function saveBookmark() {
  const tab = tabs.find(item => item.id === activeTabId);

  if (!tab || tab.isHome || !tab.url) {
    setStatus("Open a website before bookmarking.");
    return;
  }

  addBookmark(tab.url, tab.title);
}

/* ADDRESS BAR */

addressForm.addEventListener("submit", event => {
  event.preventDefault();
  navigate(addressInput.value);
});

/* HOMEPAGE SEARCH */

homeSearchForm.addEventListener("submit", event => {
  event.preventDefault();

  const query = homeSearch.value.trim();

  if (query) {
    navigate(query);
  }
});

/* SEARCH ENGINE */

searchEngineSelect.addEventListener("change", () => {
  selectedSearchEngine = searchEngineSelect.value;

  localStorage.setItem(
    "securdian-search-engine",
    selectedSearchEngine
  );

  setStatus(
    "Search engine changed to " +
    searchEngineSelect.options[searchEngineSelect.selectedIndex].text
  );
});

/* HOMEPAGE SHORTCUTS */

document.querySelectorAll(".shortcut").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.url);
  });
});

/* BROWSER CONTROLS */

document.getElementById("backButton").addEventListener("click", () => {
  const tab = tabs.find(item => item.id === activeTabId);

  if (tab && !tab.isHome) {
    tab.frame.back();
  }
});

document.getElementById("forwardButton").addEventListener("click", () => {
  const tab = tabs.find(item => item.id === activeTabId);

  if (tab && !tab.isHome) {
    tab.frame.forward();
  }
});

document.getElementById("reloadButton").addEventListener("click", () => {
  const tab = tabs.find(item => item.id === activeTabId);

  if (tab && !tab.isHome) {
    setStatus("Reloading " + tab.url);
    tab.frame.reload();
  } else if (tab) {
    showHome(tab.id);
  }
});

document.getElementById("homeButton").addEventListener("click", () => {
  if (activeTabId !== null) {
    showHome(activeTabId);
  }
});

document.getElementById("newTabButton").addEventListener("click", () => {
  createTab();
});

document.getElementById("bookmarkButton").addEventListener("click", () => {
  saveBookmark();
});

/* START */

initializeProxy();
