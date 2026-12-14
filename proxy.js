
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

function setStatus(message) {
  statusElement.textContent = message;
}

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

function getFavicon(url) {
  try {
    const hostname = new URL(url).hostname;

    return "https://www.google.com/s2/favicons?domain=" +
      encodeURIComponent(hostname) + "&sz=64";
  } catch {
    return LOGO_URL;
  }
}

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

    const scheme = location.protocol === "https:" ? "wss:" : "ws:";

    const transport = new LibcurlClient({
      wisp: `${scheme}//${location.host}/wisp/`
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

    setStatus("Securdian Browser ready.");

    loadBookmarks();
    createTab();

  } catch (error) {
    console.error("Proxy initialization failed:", error);
    setStatus("Proxy initialization failed: " + error.message);
  }
}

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

  // Update the status when the proxied page finishes loading.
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

  if (tab.isHome) {
    setStatus("Securdian homepage.");
  } else {
    setStatus("Viewing " + tab.url);
  }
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
    closeButton.setAttribute("aria-label", "Close " + tab.title);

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

function loadBookmarks() {
  let bookmarks = [];

  try {
    bookmarks = JSON.parse(
      localStorage.getItem("securdian-bookmarks") || "[]"
    );
  } catch {
    bookmarks = [];
  }

  bookmarksContainer.replaceChildren();

  bookmarks.forEach(bookmark => {
    const button = document.createElement("button");

    button.className = "bookmark";
    button.textContent = bookmark.title;

    button.addEventListener("click", () => {
      navigate(bookmark.url);
    });

    bookmarksContainer.appendChild(button);
  });
}

function saveBookmark() {
  const tab = tabs.find(item => item.id === activeTabId);

  if (!tab || tab.isHome || !tab.url) {
    setStatus("Open a website before bookmarking.");
    return;
  }

  let bookmarks = [];

  try {
    bookmarks = JSON.parse(
      localStorage.getItem("securdian-bookmarks") || "[]"
    );
  } catch {
    bookmarks = [];
  }

  if (bookmarks.some(item => item.url === tab.url)) {
    setStatus("This page is already bookmarked.");
    return;
  }

  bookmarks.push({
    title: tab.title,
    url: tab.url
  });

  localStorage.setItem(
    "securdian-bookmarks",
    JSON.stringify(bookmarks)
  );

  loadBookmarks();

  setStatus("Bookmark saved.");
}

/* Address bar */

addressForm.addEventListener("submit", event => {
  event.preventDefault();
  navigate(addressInput.value);
});

/* Homepage search */

homeSearchForm.addEventListener("submit", event => {
  event.preventDefault();

  const query = homeSearch.value.trim();

  if (query) {
    navigate(query);
  }
});

/* Search engine selection */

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

/* Homepage shortcuts */

document.querySelectorAll(".shortcut").forEach(button => {
  button.addEventListener("click", () => {
    navigate(button.dataset.url);
  });
});

/* Browser controls */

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

initializeProxy();
