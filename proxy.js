
import { LibcurlClient } from "@mercuryworkshop/libcurl-transport";

const addressInput = document.getElementById("address");
const addressForm = document.getElementById("addressForm");
const browser = document.getElementById("browser");
const tabsContainer = document.getElementById("tabs");
const bookmarksContainer = document.getElementById("bookmarks");
const statusElement = document.getElementById("status");

const HOME_URL = "https://www.google.com";

let controller = null;
let activeTabId = null;
let nextTabId = 1;

const tabs = [];

function setStatus(message) {
  statusElement.textContent = message;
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

  return "https://www.google.com/search?q=" +
    encodeURIComponent(input);
}

async function initializeProxy() {
  try {
    setStatus("Registering Scramjet service worker...");

    if (!("serviceWorker" in navigator)) {
      throw new Error("Service workers are not supported.");
    }

    const registration = await navigator.serviceWorker.register(
      "/controller/controller.sw.js",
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
    createTab(HOME_URL);

  } catch (error) {
    console.error("Proxy initialization failed:", error);

    setStatus("Proxy initialization failed: " + error.message);
  }
}

function createTab(initialUrl = HOME_URL) {
  if (!controller) return;

  const id = nextTabId++;

  const iframe = document.createElement("iframe");

  iframe.className = "browser-frame";
  iframe.setAttribute("allow", "autoplay; fullscreen; clipboard-read; clipboard-write");
  iframe.setAttribute("referrerpolicy", "no-referrer");

  browser.appendChild(iframe);

  const frame = controller.createFrame(iframe);

  const tab = {
    id,
    iframe,
    frame,
    url: initialUrl,
    title: "New Tab"
  };

  tabs.push(tab);

  switchTab(id);
  navigate(initialUrl);

  return tab;
}

function switchTab(id) {
  activeTabId = id;

  tabs.forEach(tab => {
    tab.iframe.classList.toggle("active", tab.id === id);
  });

  renderTabs();

  const tab = tabs.find(item => item.id === id);

  if (tab) {
    addressInput.value = tab.url;
  }
}

function renderTabs() {
  tabsContainer.replaceChildren();

  tabs.forEach(tab => {
    const button = document.createElement("div");

    button.className =
      "tab" + (tab.id === activeTabId ? " active" : "");

    button.textContent = tab.title;

    button.title = tab.url;

    button.addEventListener("click", () => {
      switchTab(tab.id);
    });

    tabsContainer.appendChild(button);
  });
}

function navigate(url) {
  const tab = tabs.find(item => item.id === activeTabId);

  if (!tab || !controller) return;

  const normalized = normalizeAddress(url);

  if (!normalized) return;

  tab.url = normalized;
  tab.title = new URL(normalized).hostname;

  addressInput.value = normalized;

  renderTabs();

  setStatus("Loading " + normalized);

  try {
    tab.frame.go(normalized);
  } catch (error) {
    console.error(error);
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

  if (!tab) return;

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

addressForm.addEventListener("submit", event => {
  event.preventDefault();
  navigate(addressInput.value);
});

document.getElementById("backButton").addEventListener("click", () => {
  const tab = tabs.find(item => item.id === activeTabId);
  tab?.frame.back();
});

document.getElementById("forwardButton").addEventListener("click", () => {
  const tab = tabs.find(item => item.id === activeTabId);
  tab?.frame.forward();
});

document.getElementById("reloadButton").addEventListener("click", () => {
  const tab = tabs.find(item => item.id === activeTabId);
  tab?.frame.reload();
});

document.getElementById("homeButton").addEventListener("click", () => {
  navigate(HOME_URL);
});

document.getElementById("newTabButton").addEventListener("click", () => {
  createTab(HOME_URL);
});

document.getElementById("bookmarkButton").addEventListener("click", () => {
  saveBookmark();
});

initializeProxy();
