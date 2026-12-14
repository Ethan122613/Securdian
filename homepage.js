
const STORAGE_KEY = "securdian-homepage-settings";

const DEFAULTS = {
  greeting: "Welcome to your browser.",
  showSearch: true,
  showShortcuts: true,
  showFooter: true,
  shortcuts: [
    { id: "google", name: "Google", url: "https://www.google.com", icon: "G" },
    { id: "youtube", name: "YouTube", url: "https://www.youtube.com", icon: "▶" },
    { id: "wikipedia", name: "Wikipedia", url: "https://www.wikipedia.org", icon: "W" },
    { id: "reddit", name: "Reddit", url: "https://www.reddit.com", icon: "R" }
  ]
};

let settings = loadSettings();

const shortcutsContainer = document.querySelector(".shortcuts");
const greetingElement = document.getElementById("homeGreeting");
const searchSection = document.getElementById("homeSearchSection");
const shortcutsSection = document.getElementById("shortcutsSection");
const footerSection = document.getElementById("homeFooter");
const customizeButton = document.getElementById("customizeHomepageButton");

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");

    return {
      ...DEFAULTS,
      ...saved,
      shortcuts: Array.isArray(saved.shortcuts)
        ? saved.shortcuts
        : DEFAULTS.shortcuts.map(item => ({ ...item }))
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

function saveSettings() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  applySettings();
}

function applySettings() {
  greetingElement.textContent = settings.greeting;

  searchSection.hidden = !settings.showSearch;
  shortcutsSection.hidden = !settings.showShortcuts;
  footerSection.hidden = !settings.showFooter;

  renderShortcuts();
}

function renderShortcuts() {
  shortcutsContainer.replaceChildren();

  settings.shortcuts.forEach((shortcut, index) => {
    const button = document.createElement("button");
    button.className = "shortcut";
    button.draggable = true;
    button.dataset.index = index;

    const icon = document.createElement("div");
    icon.className = "shortcut-icon";
    icon.textContent = shortcut.icon || "★";

    const name = document.createElement("div");
    name.className = "shortcut-name";
    name.textContent = shortcut.name;

    button.append(icon, name);

    button.addEventListener("click", () => {
      window.dispatchEvent(
        new CustomEvent("securdian:navigate", {
          detail: shortcut.url
        })
      );
    });

    button.addEventListener("dragstart", event => {
      event.dataTransfer.setData("text/plain", String(index));
      event.dataTransfer.effectAllowed = "move";
      button.classList.add("dragging");
    });

    button.addEventListener("dragend", () => {
      button.classList.remove("dragging");
      shortcutsContainer.querySelectorAll(".shortcut")
        .forEach(item => item.classList.remove("drag-over"));
    });

    button.addEventListener("dragover", event => {
      event.preventDefault();
      button.classList.add("drag-over");
    });

    button.addEventListener("dragleave", () => {
      button.classList.remove("drag-over");
    });

    button.addEventListener("drop", event => {
      event.preventDefault();
      button.classList.remove("drag-over");

      const from = Number(event.dataTransfer.getData("text/plain"));
      const to = index;

      if (!Number.isInteger(from) || from === to) return;

      const [moved] = settings.shortcuts.splice(from, 1);
      settings.shortcuts.splice(to, 0, moved);

      saveSettings();
    });

    shortcutsContainer.appendChild(button);
  });
}

function validWebsite(value) {
  try {
    const url = new URL(value);

    return ["https:", "http:"].includes(url.protocol)
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function openHomepageSettings() {
  if (document.getElementById("homepageSettingsOverlay")) return;

  const overlay = document.createElement("div");
  overlay.id = "homepageSettingsOverlay";
  overlay.className = "homepage-settings-overlay";

  const panel = document.createElement("section");
  panel.className = "homepage-settings-panel";

  const header = document.createElement("div");
  header.className = "homepage-settings-header";

  const heading = document.createElement("h2");
  heading.textContent = "Customize Homepage";

  const closeButton = document.createElement("button");
  closeButton.textContent = "×";
  closeButton.setAttribute("aria-label", "Close settings");

  header.append(heading, closeButton);

  const content = document.createElement("div");
  content.className = "homepage-settings-content";

  function createField(labelText, control) {
    const wrapper = document.createElement("label");
    wrapper.className = "homepage-setting-field";

    const label = document.createElement("span");
    label.textContent = labelText;

    wrapper.append(label, control);
    return wrapper;
  }

  const greetingInput = document.createElement("input");
  greetingInput.type = "text";
  greetingInput.maxLength = 80;
  greetingInput.value = settings.greeting;

  const greetingField = createField("Homepage greeting", greetingInput);

  const visibilityHeading = document.createElement("h3");
  visibilityHeading.textContent = "Homepage sections";

  function createToggle(label, key) {
    const wrapper = document.createElement("label");
    wrapper.className = "homepage-toggle";

    const text = document.createElement("span");
    text.textContent = label;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = settings[key];

    checkbox.addEventListener("change", () => {
      settings[key] = checkbox.checked;
      saveSettings();
    });

    wrapper.append(text, checkbox);
    return wrapper;
  }

  const shortcutHeading = document.createElement("h3");
  shortcutHeading.textContent = "Quick access shortcuts";

  const shortcutList = document.createElement("div");
  shortcutList.className = "homepage-shortcut-list";

  function refreshShortcutList() {
    shortcutList.replaceChildren();

    settings.shortcuts.forEach(shortcut => {
      const item = document.createElement("div");
      item.className = "homepage-shortcut-item";

      const info = document.createElement("div");
      info.className = "homepage-shortcut-info";

      const name = document.createElement("strong");
      name.textContent = shortcut.name;

      const url = document.createElement("span");
      url.textContent = shortcut.url;

      info.append(name, url);

      const actions = document.createElement("div");
      actions.className = "homepage-shortcut-actions";

      const edit = document.createElement("button");
      edit.textContent = "Edit";

      edit.addEventListener("click", () => {
        const newName = prompt("Shortcut name:", shortcut.name);
        if (newName === null) return;

        const newUrl = prompt("Website URL:", shortcut.url);
        if (newUrl === null) return;

        const trimmedName = newName.trim();
        const validUrl = validWebsite(newUrl.trim());

        if (!trimmedName || !validUrl) {
          alert("Enter a name and a valid HTTP or HTTPS website URL.");
          return;
        }

        const newIcon = prompt("Shortcut icon (one letter or symbol):", shortcut.icon || "★");

        shortcut.name = trimmedName;
        shortcut.url = validUrl;
        shortcut.icon = newIcon?.trim() || "★";

        saveSettings();
        refreshShortcutList();
      });

      const remove = document.createElement("button");
      remove.textContent = "Delete";
      remove.className = "homepage-shortcut-delete";

      remove.addEventListener("click", () => {
        if (!confirm(`Delete "${shortcut.name}"?`)) return;

        settings.shortcuts = settings.shortcuts.filter(
          item => item.id !== shortcut.id
        );

        saveSettings();
        refreshShortcutList();
      });

      actions.append(edit, remove);
      item.append(info, actions);
      shortcutList.appendChild(item);
    });
  }

  const addButton = document.createElement("button");
  addButton.textContent = "+ Add Shortcut";
  addButton.className = "homepage-add-shortcut";

  addButton.addEventListener("click", () => {
    const name = prompt("Website name:");
    if (name === null) return;

    const url = prompt("Website URL (include https://):");
    if (url === null) return;

    const trimmedName = name.trim();
    const validUrl = validWebsite(url.trim());

    if (!trimmedName || !validUrl) {
      alert("Enter a name and a valid HTTP or HTTPS website URL.");
      return;
    }

    const icon = prompt("Shortcut icon (one letter or symbol):", trimmedName[0]);

    settings.shortcuts.push({
      id: crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now()) + Math.random(),
      name: trimmedName,
      url: validUrl,
      icon: icon?.trim() || "★"
    });

    saveSettings();
    refreshShortcutList();
  });

  const resetButton = document.createElement("button");
  resetButton.textContent = "Reset Homepage";
  resetButton.className = "homepage-reset";

  resetButton.addEventListener("click", () => {
    if (!confirm("Reset your homepage and restore the default shortcuts?")) return;

    settings = structuredClone(DEFAULTS);
    saveSettings();
    overlay.remove();
    openHomepageSettings();
  });

  content.append(
    greetingField,
    visibilityHeading,
    createToggle("Show search bar", "showSearch"),
    createToggle("Show quick access", "showShortcuts"),
    createToggle("Show footer", "showFooter"),
    shortcutHeading,
    shortcutList,
    addButton,
    resetButton
  );

  const footer = document.createElement("div");
  footer.className = "homepage-settings-footer";

  const doneButton = document.createElement("button");
  doneButton.textContent = "Done";

  function close() {
    overlay.remove();
  }

  greetingInput.addEventListener("change", () => {
    settings.greeting = greetingInput.value.trim() || DEFAULTS.greeting;
    saveSettings();
  });

  closeButton.addEventListener("click", close);
  doneButton.addEventListener("click", () => {
    settings.greeting = greetingInput.value.trim() || DEFAULTS.greeting;
    saveSettings();
    close();
  });

  overlay.addEventListener("click", event => {
    if (event.target === overlay) close();
  });

  footer.append(doneButton);
  panel.append(header, content, footer);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  refreshShortcutList();
}

customizeButton.addEventListener("click", openHomepageSettings);

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    document.getElementById("homepageSettingsOverlay")?.remove();
  }
});

applySettings();
