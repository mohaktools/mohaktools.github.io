/* =========================================================
   MohakTools: shared settings
   File: /assets/js/settings.js

   Loaded by header.js on every page.
   - Header "Settings" link opens a panel:
       desktop: side panel from the right
       mobile:  full-screen cover
   - /settings/ shows the same controls as a full page
   - Saved in this browser under one key
   ========================================================= */
(function () {
  "use strict";

  if (window.MohakSettings) return;

  const KEY = "mohaktools-settings";
  const THEME_KEY = "mohaktools-theme";
  const DEFAULTS = {
    accent: null,          // null = the site's own colour
    textSize: "medium",    // "small" | "medium" | "large"
    reduceMotion: false,
    bookmarkReminders: true
  };
  const THEMES = ["system", "light", "dark"];
  const TEXT_SIZES = { small: "14px", medium: "", large: "18px" };
  const ACCENTS = ["#2563eb", "#0891b2", "#16a34a", "#0d9488", "#ea580c", "#dc2626", "#db2777", "#9333ea"];
  const root = document.documentElement;

  let settings = readSettings();
  let panel = null;
  let lastFocus = null;
  let statusTimer = null;

  /* ---------- storage ---------- */
  function readSettings() {
    try {
      return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch (e) {
      return Object.assign({}, DEFAULTS);
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch (e) {
      status("Could not save in this browser.");
    }
  }

  /* ---------- theme (uses MohakTheme when theme.js provides it) ---------- */
  function getTheme() {
    try {
      if (window.MohakTheme && typeof window.MohakTheme.get === "function") {
        return window.MohakTheme.get() || "system";
      }
      return localStorage.getItem(THEME_KEY) || "system";
    } catch (e) {
      return "system";
    }
  }

  function setTheme(value) {
    if (!THEMES.includes(value)) return;

    if (window.MohakTheme && typeof window.MohakTheme.set === "function") {
      window.MohakTheme.set(value);
      return;
    }

    try { localStorage.setItem(THEME_KEY, value); } catch (e) {}
    if (value === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", value);
  }

  /* ---------- helpers ---------- */
  function isHex(value) {
    return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
  }

  // Dark text on light accents, white text on dark accents
  function readableText(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#111827" : "#ffffff";
  }

  function status(message) {
    document.querySelectorAll(".mt-s-status").forEach(el => { el.textContent = message; });
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      document.querySelectorAll(".mt-s-status").forEach(el => { el.textContent = ""; });
    }, 1800);
  }

  /* ---------- apply to the page ---------- */
  function applyAccent() {
    if (isHex(settings.accent)) {
      root.style.setProperty("--color-primary", settings.accent);
      root.style.setProperty("--color-primary-text", readableText(settings.accent));
    } else {
      root.style.removeProperty("--color-primary");
      root.style.removeProperty("--color-primary-text");
    }
  }

  function applyTextSize() {
    root.style.fontSize = TEXT_SIZES[settings.textSize] || "";
  }

  function applyMotion() {
    root.dataset.reducedMotion = String(!!settings.reduceMotion);
  }

  function applyAll() {
    applyAccent();
    applyTextSize();
    applyMotion();
    syncUI();
    document.dispatchEvent(new CustomEvent("mohaktools:settings-changed", { detail: publicState() }));
  }

  /* ---------- styles ---------- */
  const STYLE = `
    html[data-reduced-motion="true"] *,
    html[data-reduced-motion="true"] *::before,
    html[data-reduced-motion="true"] *::after {
      transition-duration: 0.01ms !important;
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      scroll-behavior: auto !important;
    }

    /* Panel (desktop: side panel, mobile: full screen) */
    .mt-sp { position: fixed; inset: 0; z-index: 10000; }
    .mt-sp-scrim {
      position: absolute; inset: 0;
      background: rgba(0, 0, 0, 0.45);
      opacity: 0; transition: opacity 0.2s ease;
    }
    .mt-sp-panel {
      position: absolute; top: 0; right: 0; bottom: 0;
      width: min(400px, 100%);
      display: flex; flex-direction: column;
      background: var(--color-surface, #ffffff);
      color: var(--color-text, #111827);
      box-shadow: -12px 0 40px rgba(0, 0, 0, 0.25);
      transform: translateX(100%);
      transition: transform 0.25s ease;
    }
    .mt-sp.open .mt-sp-scrim { opacity: 1; }
    .mt-sp.open .mt-sp-panel { transform: none; }
    body.mt-sp-lock { overflow: hidden; }

    .mt-sp-head {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 16px 20px;
      padding-top: calc(16px + env(safe-area-inset-top, 0px));
      background: var(--color-primary, #16a34a);
      color: var(--color-primary-text, #ffffff);
      flex-shrink: 0;
    }
    .mt-sp-head h2 { margin: 0; font-size: 18px; font-weight: 700; }
    .mt-sp-x {
      width: 36px; height: 36px;
      border: 0; border-radius: 10px;
      background: rgba(255, 255, 255, 0.18);
      color: inherit; font-size: 22px; line-height: 1;
      cursor: pointer;
    }
    .mt-sp-x:hover { background: rgba(255, 255, 255, 0.3); }
    .mt-sp-body {
      flex: 1; overflow-y: auto;
      padding: 16px 16px calc(24px + env(safe-area-inset-bottom, 0px));
    }

    /* Settings controls (shared by the panel and the page) */
    .mt-s { color: var(--color-text, #111827); }
    .mt-s *, .mt-s *::before, .mt-s *::after { box-sizing: border-box; }
    .mt-s button:focus-visible,
    .mt-s input:focus-visible + span,
    .mt-sp-x:focus-visible {
      outline: 3px solid var(--color-primary, #16a34a);
      outline-offset: 2px;
    }

    .mt-s-card {
      background: var(--color-surface-secondary, #f4f6f5);
      border: 1px solid var(--color-border, #e2e8e4);
      border-radius: 14px;
      padding: 16px;
      margin-bottom: 14px;
    }
    .mt-s-card h3 {
      margin: 0 0 12px;
      font-size: 12px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.06em;
      color: var(--color-text-secondary, #6b7280);
    }
    .mt-s-text strong { display: block; font-size: 14px; font-weight: 700; }
    .mt-s-text small {
      display: block; margin-top: 2px;
      font-size: 13px; line-height: 1.5;
      color: var(--color-text-secondary, #6b7280);
    }
    .mt-s-gap { margin-top: 18px; }

    .mt-s-seg {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px;
      margin-top: 10px; padding: 4px;
      background: var(--color-surface, #ffffff);
      border: 1px solid var(--color-border, #e2e8e4);
      border-radius: 12px;
    }
    .mt-s-seg button {
      padding: 9px 6px; border: 0; border-radius: 9px;
      background: transparent;
      color: var(--color-text-secondary, #6b7280);
      font-family: inherit; font-size: 14px; font-weight: 600;
      cursor: pointer;
    }
    .mt-s-seg button:hover { color: var(--color-text, #111827); }
    .mt-s-seg button[aria-pressed="true"] {
      background: var(--color-primary, #16a34a);
      color: var(--color-primary-text, #ffffff);
    }

    .mt-s-swatches {
      display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
      margin-top: 12px;
    }
    .mt-s-swatch {
      width: 32px; height: 32px; padding: 0;
      border-radius: 50%;
      border: 2px solid var(--color-surface, #ffffff);
      outline: 1px solid var(--color-border, #cbd5e1);
      background: var(--swatch, #9ca3af);
      cursor: pointer;
    }
    .mt-s-swatch-default {
      background: conic-gradient(#2563eb 0 25%, #16a34a 0 50%, #ea580c 0 75%, #9333ea 0);
    }
    .mt-s-swatch[aria-pressed="true"] { outline: 2px solid var(--color-text, #111827); }

    .mt-s-custom {
      display: inline-flex; align-items: center; gap: 8px;
      margin-left: 4px;
      font-size: 13px; color: var(--color-text-secondary, #6b7280);
      cursor: pointer;
    }
    .mt-s-custom input {
      width: 40px; height: 32px; padding: 0;
      border: 0; background: none; cursor: pointer;
    }

    .mt-s-toggle {
      display: flex; align-items: center; justify-content: space-between; gap: 14px;
      cursor: pointer;
    }
    .mt-s-switch { position: relative; width: 46px; height: 26px; flex-shrink: 0; }
    .mt-s-switch input {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      margin: 0; opacity: 0; cursor: pointer; z-index: 1;
    }
    .mt-s-switch > span {
      position: absolute; inset: 0;
      border-radius: 999px;
      background: var(--color-border, #cbd5e1);
      transition: background 0.2s ease;
      pointer-events: none;
    }
    .mt-s-switch > span::before {
      content: "";
      position: absolute; left: 3px; top: 3px;
      width: 20px; height: 20px; border-radius: 50%;
      background: #ffffff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.2);
      transition: transform 0.2s ease;
    }
    .mt-s-switch input:checked + span { background: var(--color-primary, #16a34a); }
    .mt-s-switch input:checked + span::before { transform: translateX(20px); }

    .mt-s-note { margin: 0 0 12px; font-size: 13px; line-height: 1.6; color: var(--color-text-secondary, #6b7280); }
    .mt-s-btn {
      min-height: 42px; padding: 10px 16px;
      border: 1px solid var(--color-border, #e2e8e4);
      border-radius: 10px;
      background: var(--color-surface, #ffffff);
      color: var(--color-text, #111827);
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      font-size: 14px; font-weight: 600;
      cursor: pointer;
    }
    .mt-s-btn:hover { background: var(--color-surface-secondary, #f4f6f5); }

    .mt-s-status {
      min-height: 20px; margin: 6px 0 0;
      font-size: 13px; font-weight: 600;
      color: var(--color-primary, #16a34a);
      text-align: center;
    }

    /* Full settings page */
    .mt-s-page { max-width: 640px; margin: 0 auto; padding: 24px 16px 56px; }
    .mt-s-page-head { margin-bottom: 20px; }
    .mt-s-page-head h1 { margin: 0 0 6px; font-size: clamp(24px, 4vw, 32px); font-weight: 800; line-height: 1.2; }
    .mt-s-page-head p { margin: 0; font-size: 14px; line-height: 1.6; color: var(--color-text-secondary, #6b7280); }

    @media (max-width: 600px) {
      .mt-sp-panel { width: 100%; }
    }
  `;

  function injectStyles() {
    if (document.getElementById("mt-settings-style")) return;
    const style = document.createElement("style");
    style.id = "mt-settings-style";
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  /* ---------- markup ---------- */
  function toggle(key, label, help) {
    return `
      <label class="mt-s-toggle">
        <span class="mt-s-text"><strong>${label}</strong><small>${help}</small></span>
        <span class="mt-s-switch">
          <input type="checkbox" data-toggle="${key}">
          <span></span>
        </span>
      </label>`;
  }

  function swatches() {
    const defaultSwatch =
      `<button type="button" class="mt-s-swatch mt-s-swatch-default" data-accent="" ` +
      `aria-label="Site default colour" title="Site default" aria-pressed="false"></button>`;
    const others = ACCENTS.map(color =>
      `<button type="button" class="mt-s-swatch" data-accent="${color}" ` +
      `style="--swatch:${color}" aria-label="${color}" title="${color}" aria-pressed="false"></button>`
    ).join("");
    return defaultSwatch + others;
  }

  function buildUI() {
    return `
      <section class="mt-s-card" aria-labelledby="mt-s-appearance">
        <h3 id="mt-s-appearance">Appearance</h3>

        <div class="mt-s-text"><strong>Theme</strong><small>Follow your device or pick one</small></div>
        <div class="mt-s-seg" role="group" aria-label="Theme">
          <button type="button" data-theme-choice="system" aria-pressed="false">System</button>
          <button type="button" data-theme-choice="light" aria-pressed="false">Light</button>
          <button type="button" data-theme-choice="dark" aria-pressed="false">Dark</button>
        </div>

        <div class="mt-s-text mt-s-gap"><strong>Accent colour</strong><small>Used for buttons and highlights</small></div>
        <div class="mt-s-swatches" role="group" aria-label="Accent colour">
          ${swatches()}
          <label class="mt-s-custom">
            <input type="color" data-accent-custom aria-label="Custom accent colour">
            <span>Custom</span>
          </label>
        </div>

        <div class="mt-s-text mt-s-gap"><strong>Text size</strong><small>Scales text that uses rem or em units</small></div>
        <div class="mt-s-seg" role="group" aria-label="Text size">
          <button type="button" data-size-choice="small" aria-pressed="false">Small</button>
          <button type="button" data-size-choice="medium" aria-pressed="false">Medium</button>
          <button type="button" data-size-choice="large" aria-pressed="false">Large</button>
        </div>
      </section>

      <section class="mt-s-card" aria-labelledby="mt-s-access">
        <h3 id="mt-s-access">Accessibility</h3>
        ${toggle("reduceMotion", "Reduce motion", "Turn off slide and fade animations")}
      </section>

      <section class="mt-s-card" aria-labelledby="mt-s-tools">
        <h3 id="mt-s-tools">Tools</h3>
        ${toggle("bookmarkReminders", "Bookmark reminders", "Show the save-this-tool popup after a lookup")}
      </section>

      <section class="mt-s-card mt-s-account-card" aria-labelledby="mt-s-account">
        <h3 id="mt-s-account">Account</h3>
        <p class="mt-s-note">Sign in with Google to manage your MohakTools account.</p>
        <div data-mohak-account></div>
      </section>

      <section class="mt-s-card" aria-labelledby="mt-s-data">
        <h3 id="mt-s-data">Data</h3>
        <p class="mt-s-note">Settings are saved in this browser only.</p>
        <button type="button" class="mt-s-btn" data-reset>Reset to defaults</button>
      </section>

      <p class="mt-s-status" role="status" aria-live="polite"></p>
    `;
  }

  /* Updates the controls to match saved settings, without re-rendering,
     so keyboard focus and the colour picker stay where they are. */
  function syncUI() {
    const theme = getTheme();

    document.querySelectorAll("[data-theme-choice]").forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.themeChoice === theme));
    });

    document.querySelectorAll("[data-size-choice]").forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.sizeChoice === settings.textSize));
    });

    document.querySelectorAll("[data-accent]").forEach(btn => {
      const selected = isHex(settings.accent)
        ? btn.dataset.accent.toLowerCase() === settings.accent.toLowerCase()
        : btn.dataset.accent === "";
      btn.setAttribute("aria-pressed", String(selected));
    });

    document.querySelectorAll("[data-accent-custom]").forEach(input => {
      input.value = isHex(settings.accent) ? settings.accent : "#2563eb";
    });

    document.querySelectorAll("[data-toggle]").forEach(input => {
      input.checked = !!settings[input.dataset.toggle];
    });
  }

  /* ---------- event handling (shared by the page and the panel) ---------- */
  function onClick(e) {
    if (e.target.classList.contains("mt-sp-scrim")) {
      closePanel();
      return;
    }

    const btn = e.target.closest("button");
    if (!btn) return;

    if (btn.hasAttribute("data-close")) {
      closePanel();
      return;
    }

    if (btn.dataset.themeChoice) {
      setTheme(btn.dataset.themeChoice);
      syncUI();
      status("Theme updated");
      return;
    }

    if (btn.dataset.sizeChoice) {
      settings.textSize = btn.dataset.sizeChoice;
      persist();
      applyAll();
      status("Text size updated");
      return;
    }

    if (btn.hasAttribute("data-accent")) {
      settings.accent = btn.dataset.accent || null;
      persist();
      applyAll();
      status("Accent colour updated");
      return;
    }

    if (btn.hasAttribute("data-reset")) {
      if (window.confirm("Reset all settings, including the theme, to their defaults?")) {
        resetAll();
      }
    }
  }

  function onInput(e) {
    if (!e.target.matches("[data-accent-custom]")) return;
    settings.accent = e.target.value;
    persist();
    applyAll();
  }

  function onChange(e) {
    const key = e.target.dataset && e.target.dataset.toggle;
    if (!key) return;
    settings[key] = e.target.checked;
    persist();
    applyAll();
    status("Saved");
  }

  function resetAll() {
    settings = Object.assign({}, DEFAULTS);
    persist();
    setTheme("system");
    applyAll();
    status("Settings reset to defaults");
  }

  /* ---------- panel (header Settings link) ---------- */
  function openPanel() {
    if (panel) return;

    lastFocus = document.activeElement;

    panel = document.createElement("div");
    panel.className = "mt-sp";
    panel.innerHTML = `
      <div class="mt-sp-scrim"></div>
      <aside class="mt-sp-panel" role="dialog" aria-modal="true" aria-labelledby="mt-sp-title">
        <div class="mt-sp-head">
          <h2 id="mt-sp-title">Settings</h2>
          <button type="button" class="mt-sp-x" data-close aria-label="Close settings">×</button>
        </div>
        <div class="mt-sp-body mt-s">${buildUI()}</div>
      </aside>
    `;

    document.body.appendChild(panel);
    document.body.classList.add("mt-sp-lock");
    document.dispatchEvent(new CustomEvent("mohaktools:settings-account-ready"));

    panel.addEventListener("click", onClick);
    panel.addEventListener("input", onInput);
    panel.addEventListener("change", onChange);

    syncUI();

    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (panel) panel.classList.add("open");
    }));

    panel.querySelector(".mt-sp-x").focus();
  }

  function closePanel() {
    if (!panel) return;

    const el = panel;
    panel = null;

    el.classList.remove("open");
    document.body.classList.remove("mt-sp-lock");
    setTimeout(() => el.remove(), 260);

    if (lastFocus && typeof lastFocus.focus === "function") {
      lastFocus.focus();
    }
  }

  document.addEventListener("keydown", e => {
    if (!panel) return;

    if (e.key === "Escape") {
      closePanel();
      return;
    }

    if (e.key !== "Tab") return;

    // Keep keyboard focus inside the panel while it is open
    const items = [...panel.querySelectorAll("button, input, a[href]")]
      .filter(el => !el.disabled);
    if (!items.length) return;

    const first = items[0];
    const last = items[items.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  /* Clicking a Settings link in the header opens the panel instead of
     leaving the page. Normal clicks on /settings/ itself are left alone. */
  function isSettingsTrigger(el) {
    if (el.hasAttribute("data-open-settings")) return true;
    if (el.tagName !== "A") return false;

    try {
      const url = new URL(el.getAttribute("href"), location.href);
      return url.origin === location.origin &&
        url.pathname.replace(/\/+$/, "") === "/settings";
    } catch (e) {
      return false;
    }
  }

  document.addEventListener("click", e => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (panel && panel.contains(e.target)) return;

    const trigger = e.target.closest && e.target.closest("a, [data-open-settings]");
    if (!trigger || !isSettingsTrigger(trigger)) return;

    if (location.pathname.replace(/\/+$/, "") === "/settings") return;

    e.preventDefault();
    openPanel();
  });

  /* ---------- full settings page (/settings/) ---------- */
  function renderPage() {
    const mount = document.getElementById("settings-app");
    if (!mount) return;

    mount.classList.add("mt-s", "mt-s-page");
    mount.innerHTML = `
      <header class="mt-s-page-head">
        <h1>Settings</h1>
        <p>Changes apply across MohakTools on this device.</p>
      </header>
      ${buildUI()}
    `;
    document.dispatchEvent(new CustomEvent("mohaktools:settings-account-ready"));

    if (!mount.dataset.bound) {
      mount.addEventListener("click", onClick);
      mount.addEventListener("input", onInput);
      mount.addEventListener("change", onChange);
      mount.dataset.bound = "true";
    }

    syncUI();
  }

  /* ---------- public API ---------- */
  function publicState() {
    return Object.assign({}, settings, { theme: getTheme() });
  }

  window.MohakSettings = {
    get(key) {
      if (!key) return publicState();
      if (key === "theme") return getTheme();
      return settings[key];
    },

    set(key, value) {
      if (key === "theme") {
        setTheme(value);
        syncUI();
        return;
      }
      if (Object.prototype.hasOwnProperty.call(DEFAULTS, key)) {
        settings[key] = value;
        persist();
        applyAll();
      }
    },

    reset: resetAll,
    open: openPanel,
    close: closePanel
  };

  /* Stay in sync when another tab changes a setting */
  window.addEventListener("storage", e => {
    if (e.key === KEY) {
      settings = readSettings();
      applyAll();
    }
    if (e.key === THEME_KEY) syncUI();
  });

  /* ---------- start ---------- */
  function init() {
    injectStyles();
    applyAll();
    renderPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
