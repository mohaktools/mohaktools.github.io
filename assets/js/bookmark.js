/* =========================================================
   MohakTools: shared bookmark prompt
   File: /assets/js/bookmark.js

   Loaded by header.js on every page.
   - Bookmark button in the header (any element with data-bookmark-open)
   - Automatic prompt on tool pages (/tools/<slug>/) only
       after the 2nd visit, after 30 seconds, at most once every 7 days
   - Respects the "Bookmark reminders" setting from settings.js
   - Copies the current page URL, not a hard-coded one
   ========================================================= */
(function () {
  "use strict";

  if (window.MohakBookmark) return;

  const VISITS_KEY = "mohaktools-tool-visits";
  const LAST_PROMPT_KEY = "mohaktools-bookmark-last-prompt";
  const OFF_FALLBACK_KEY = "mohaktools-bookmark-off";
  const MIN_VISITS = 2;
  const PROMPT_DELAY_MS = 30000;
  const REPROMPT_MS = 7 * 24 * 60 * 60 * 1000;

  const isToolPage = /^\/tools\/[^\/]+\/?$/.test(location.pathname);
  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  const isMac = /Mac/i.test(navigator.platform || navigator.userAgent);

  let dialog = null;

  /* ---------- storage helpers ---------- */
  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function safeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  function remindersEnabled() {
    if (window.MohakSettings) return MohakSettings.get("bookmarkReminders") !== false;
    return safeGet(OFF_FALLBACK_KEY) !== "1";
  }

  function disableReminders() {
    if (window.MohakSettings) MohakSettings.set("bookmarkReminders", false);
    else safeSet(OFF_FALLBACK_KEY, "1");
  }

  /* Count one visit per browser session to a tool page */
  function countVisit() {
    if (!isToolPage) return;
    try {
      if (sessionStorage.getItem("mt-bookmark-counted")) return;
      sessionStorage.setItem("mt-bookmark-counted", "1");
    } catch (e) {}
    safeSet(VISITS_KEY, String(Number(safeGet(VISITS_KEY) || 0) + 1));
  }

  /* ---------- styles ---------- */
  const STYLE = `
    .mt-bm {
      --bm-primary: var(--color-primary, #16a34a);
      --bm-primary-text: var(--color-primary-text, #ffffff);
      --bm-surface: var(--color-surface, #ffffff);
      --bm-surface-2: var(--color-surface-secondary, #f4f6f5);
      --bm-border: var(--color-border, #e2e8e4);
      --bm-text: var(--color-text, #111827);
      --bm-muted: var(--color-text-secondary, #6b7280);

      width: min(440px, calc(100% - 32px));
      max-width: 440px;
      padding: 0;
      border: 1px solid var(--bm-border);
      border-radius: 20px;
      background: var(--bm-surface);
      color: var(--bm-text);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
      overflow: hidden;
    }
    .mt-bm::backdrop { background: rgba(0, 0, 0, 0.55); }
    .mt-bm[open] { animation: mt-bm-in 0.22s ease-out; }
    @keyframes mt-bm-in {
      from { opacity: 0; transform: translateY(8px) scale(0.98); }
      to   { opacity: 1; transform: none; }
    }
    html[data-reduced-motion="true"] .mt-bm[open] { animation: none; }

    .mt-bm-head {
      display: flex; align-items: center; gap: 12px;
      padding: 18px 20px;
      background: var(--bm-primary);
      color: var(--bm-primary-text);
    }
    .mt-bm-head h2 { margin: 0; flex: 1; font-size: 18px; font-weight: 700; line-height: 1.25; }
    .mt-bm-x {
      width: 34px; height: 34px; flex-shrink: 0;
      border: 0; border-radius: 10px;
      background: rgba(255, 255, 255, 0.18);
      color: inherit; font-size: 20px; line-height: 1; cursor: pointer;
    }
    .mt-bm-x:hover { background: rgba(255, 255, 255, 0.3); }

    .mt-bm-body { padding: 20px; }
    .mt-bm-body > p { margin: 0 0 16px; font-size: 14px; line-height: 1.6; color: var(--bm-muted); }

    .mt-bm-tip {
      display: flex; gap: 12px; align-items: flex-start;
      margin: 0 0 10px; padding: 12px 14px;
      background: var(--bm-surface-2);
      border: 1px solid var(--bm-border);
      border-radius: 12px;
    }
    .mt-bm-tip.is-current { border-color: var(--bm-primary); box-shadow: inset 3px 0 0 var(--bm-primary); }
    .mt-bm-num {
      width: 26px; height: 26px; flex-shrink: 0;
      display: grid; place-items: center;
      border-radius: 50%;
      background: var(--bm-primary); color: var(--bm-primary-text);
      font-size: 13px; font-weight: 700;
    }
    .mt-bm-tip strong { display: block; margin: 0 0 3px; font-size: 14px; }
    .mt-bm-tip span { display: block; font-size: 13px; line-height: 1.5; color: var(--bm-muted); }
    .mt-bm kbd {
      font: 600 12px ui-monospace, SFMono-Regular, Menlo, monospace;
      color: var(--bm-text);
      background: var(--bm-surface);
      border: 1px solid var(--bm-border);
      border-bottom-width: 2px;
      border-radius: 5px;
      padding: 1px 6px;
    }

    .mt-bm-actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; margin-top: 18px; }
    .mt-bm-btn {
      min-height: 42px; padding: 10px 16px;
      border: 1px solid var(--bm-border);
      border-radius: 10px;
      background: var(--bm-surface-2);
      color: var(--bm-text);
      font: 600 14px/1.2 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      cursor: pointer;
    }
    .mt-bm-btn:hover { background: var(--bm-border); }
    .mt-bm-btn.is-primary {
      background: var(--bm-primary);
      border-color: var(--bm-primary);
      color: var(--bm-primary-text);
    }
    .mt-bm-btn:focus-visible,
    .mt-bm-x:focus-visible {
      outline: 3px solid var(--bm-primary);
      outline-offset: 2px;
    }

    @media (max-width: 420px) {
      .mt-bm-body { padding: 16px; }
      .mt-bm-actions .mt-bm-btn { flex: 1 1 100%; }
    }
  `;

  function injectStyles() {
    if (document.getElementById("mt-bm-style")) return;
    const style = document.createElement("style");
    style.id = "mt-bm-style";
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  /* ---------- dialog ---------- */
  function fallbackCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(area);
    return ok;
  }

  async function copyPageLink(button) {
    // The page's own URL without the hash, so it works on all 171 tools
    const url = location.origin + location.pathname;
    let ok = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        ok = true;
      } else {
        ok = fallbackCopy(url);
      }
    } catch (e) {
      ok = fallbackCopy(url);
    }

    const original = button.textContent;
    button.textContent = ok ? "Link copied" : "Copy failed";
    setTimeout(() => { button.textContent = original; }, 1600);
  }

  function ensureDialog() {
    if (dialog) return dialog;

    injectStyles();

    dialog = document.createElement("dialog");
    dialog.className = "mt-bm";
    dialog.setAttribute("aria-labelledby", "mt-bm-title");
    dialog.innerHTML = `
      <div class="mt-bm-head">
        <h2 id="mt-bm-title">Bookmark this page</h2>
        <button type="button" class="mt-bm-x" data-bm-close aria-label="Close">×</button>
      </div>

      <div class="mt-bm-body">
        <p>Save this tool so you can open it again in one click.</p>

        <div class="mt-bm-tip" data-tip="desktop">
          <span class="mt-bm-num" aria-hidden="true">1</span>
          <div>
            <strong>On a computer</strong>
            <span>Press <kbd data-kbd>Ctrl+D</kbd> to save this page.</span>
          </div>
        </div>

        <div class="mt-bm-tip" data-tip="mobile">
          <span class="mt-bm-num" aria-hidden="true">2</span>
          <div>
            <strong>On a phone or tablet</strong>
            <span>Tap your browser's share or menu button, then choose <em>Add to Home Screen</em> or <em>Bookmark</em>.</span>
          </div>
        </div>

        <div class="mt-bm-actions">
          <button type="button" class="mt-bm-btn" data-bm-copy>Copy page link</button>
          <button type="button" class="mt-bm-btn" data-bm-close>Maybe later</button>
          <button type="button" class="mt-bm-btn is-primary" data-bm-never>Don't show again</button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);

    // Clicking the backdrop closes the dialog
    dialog.addEventListener("click", e => {
      if (e.target === dialog) close();
    });

    dialog.querySelectorAll("[data-bm-close]").forEach(btn => {
      btn.addEventListener("click", close);
    });

    dialog.querySelector("[data-bm-copy]").addEventListener("click", e => {
      copyPageLink(e.currentTarget);
    });

    dialog.querySelector("[data-bm-never]").addEventListener("click", () => {
      disableReminders();
      close();
    });

    // Remember that the popup was shown, whatever closed it (including Escape)
    dialog.addEventListener("close", () => safeSet(LAST_PROMPT_KEY, String(Date.now())));

    return dialog;
  }

  function open() {
    const el = ensureDialog();

    el.querySelector("[data-kbd]").textContent = isMac ? "⌘ D" : "Ctrl+D";
    el.querySelector('[data-tip="desktop"]').classList.toggle("is-current", !isMobile);
    el.querySelector('[data-tip="mobile"]').classList.toggle("is-current", isMobile);

    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
  }

  function close() {
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  /* ---------- automatic prompt ---------- */
  function scheduleAutoPrompt() {
    if (!isToolPage || !remindersEnabled()) return;

    const lastShown = Number(safeGet(LAST_PROMPT_KEY) || 0);
    if (Date.now() - lastShown < REPROMPT_MS) return;

    const visits = Number(safeGet(VISITS_KEY) || 0);
    if (visits < MIN_VISITS) return;

    setTimeout(() => {
      const isOpen = dialog && dialog.open;
      if (!document.hidden && !isOpen && remindersEnabled()) open();
    }, PROMPT_DELAY_MS);
  }

  /* ---------- header and link buttons ---------- */
  document.addEventListener("click", e => {
    const trigger = e.target.closest && e.target.closest("[data-bookmark-open]");
    if (!trigger) return;
    e.preventDefault();
    open();
  });

  /* ---------- public API ---------- */
  window.MohakBookmark = { open, close };

  /* ---------- start ---------- */
  function init() {
    countVisit();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();