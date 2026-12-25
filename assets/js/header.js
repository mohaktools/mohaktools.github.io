/* =========================================
   MohakTools — Shared Header
   File: assets/js/header.js
   Version: 2.0.1

   Layout
   - One 64px row: brand · search · nav · theme · settings
   - Desktop: search always visible
   - Mobile (<=899px): search opens as a full-width row from the icon

   Features
   - Registry-driven tool search (keyboard: ↑ ↓ Enter Esc)
   - Three nav links: All tools, About, Contact
   - Correct active states from the URL path
   - Skip link wired to the page's <main>
   - Light/dark theme support
   - Responsive mobile navigation
   - Safe HTML escaping

   Requires
   - assets/css/themes.css
   - assets/css/global.css
   - assets/js/theme.js
   - assets/js/tools-registry.js
   ========================================= */

(() => {
  "use strict";

  const MT_HEADER_VERSION = "2.0.1";

  let mount = document.getElementById("site-header");
  if (!mount) {
    mount = document.createElement("div");
    mount.id = "site-header";
    document.body.prepend(mount);
  }
  if (mount.dataset.initialized === "true") return;
  mount.dataset.initialized = "true";
  mount.dataset.headerVersion = MT_HEADER_VERSION;

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);

  const normalizePath = pathname => pathname.replace(/\/+$/, "") || "/";
  const currentPath = normalizePath(window.location.pathname);

  mount.innerHTML = `
    <style>
      .mt-skip {
        position: absolute;
        left: 8px;
        top: -70px;
        z-index: 1100;
        padding: 10px 14px;
        border-radius: var(--radius-md);
        background: var(--color-primary);
        color: var(--color-primary-text);
        font-weight: 700;
        text-decoration: none;
        transition: top 160ms ease;
      }
      .mt-skip:focus {
        top: 8px;
        color: var(--color-primary-text);
        text-decoration: none;
      }
      .mt-sr {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
        white-space: nowrap;
        border: 0;
      }
      #mt-main:focus {
        outline: none;
      }

      #site-header {
        position: sticky;
        top: 0;
        z-index: 1000;
      }
      .mt-header {
        position: relative;
        width: 100%;
        background: var(--color-surface);
        border-bottom: 1px solid var(--color-border);
        color: var(--color-text);
        box-shadow: 0 2px 12px var(--color-card-shadow);
      }
      .mt-header *,
      .mt-header *::before,
      .mt-header *::after {
        box-sizing: border-box;
      }

      .mt-header-inner {
        width: min(calc(100% - 40px), 1200px);
        min-height: 64px;
        margin-inline: auto;
        display: flex;
        align-items: center;
        gap: 14px;
      }

      .mt-brand {
        display: inline-flex;
        align-items: center;
        gap: 9px;
        flex-shrink: 0;
        color: var(--color-text);
        font-size: 1.15rem;
        font-weight: 800;
        letter-spacing: -0.03em;
        text-decoration: none;
        border-radius: var(--radius-md);
      }
      .mt-brand:hover {
        color: var(--color-text);
        text-decoration: none;
      }
      .mt-brand img {
        display: block;
        width: 32px;
        height: 32px;
        object-fit: contain;
        flex-shrink: 0;
      }
      .mt-brand-mark {
        display: none;
        width: 32px;
        height: 32px;
        place-items: center;
        flex-shrink: 0;
        border-radius: 10px;
        background: var(--color-primary);
        color: var(--color-primary-text);
        font-size: 1rem;
        font-weight: 800;
      }
      .mt-brand-name {
        white-space: nowrap;
      }

      .mt-search-wrap {
        position: relative;
        flex: 1 1 auto;
        max-width: 420px;
        min-width: 0;
      }
      .mt-search-form {
        display: flex;
        align-items: center;
        gap: 8px;
        height: 40px;
        margin: 0;
        padding: 0 13px;
        border: 1px solid var(--color-border);
        border-radius: 999px;
        background: var(--color-surface);
        outline: none;
        transition: border-color 180ms ease, box-shadow 180ms ease;
      }
      .mt-search-form:focus-within {
        border-color: var(--color-primary);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--color-primary) 20%, transparent);
      }
      @supports not (color: color-mix(in srgb, red, blue)) {
        .mt-search-form:focus-within {
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
        }
      }
      .mt-search-icon {
        flex-shrink: 0;
        color: var(--color-text-secondary);
        font-size: 1rem;
        line-height: 1;
      }
      .mt-search-input {
        flex: 1 1 auto;
        min-width: 0;
        height: 100%;
        border: 0;
        border-radius: inherit;
        background: transparent;
        color: var(--color-text);
        font: inherit;
        font-size: 0.92rem;
        outline: none;
        box-shadow: none;
        -webkit-appearance: none;
        appearance: none;
      }
      /* the pill carries the focus ring, never the input inside it */
      .mt-search-input:focus,
      .mt-search-input:focus-visible {
        outline: none;
        box-shadow: none;
        border-color: transparent;
      }
      .mt-search-input::placeholder {
        color: var(--color-text-secondary);
      }
      .mt-search-input::-webkit-search-cancel-button {
        cursor: pointer;
      }

      .mt-search-results {
        position: absolute;
        top: calc(100% + 8px);
        left: 0;
        right: 0;
        z-index: 1002;
        display: none;
        max-height: min(60vh, 420px);
        overflow-y: auto;
        padding: 6px;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        box-shadow: 0 12px 32px var(--color-card-shadow);
      }
      .mt-search-results.is-open {
        display: block;
      }
      .mt-search-result {
        display: block;
        padding: 9px 10px;
        border-radius: 8px;
        color: var(--color-text);
        text-decoration: none;
      }
      .mt-search-result:hover,
      .mt-search-result.is-active {
        background: var(--color-surface-secondary);
        color: var(--color-text);
        text-decoration: none;
      }
      .mt-search-result strong {
        display: block;
        font-size: 0.92rem;
        font-weight: 700;
      }
      .mt-search-result span {
        display: block;
        margin-top: 2px;
        color: var(--color-text-secondary);
        font-size: 0.82rem;
        line-height: 1.35;
      }
      .mt-search-note {
        margin: 0;
        padding: 10px;
        color: var(--color-text-secondary);
        font-size: 0.86rem;
        line-height: 1.45;
      }
      .mt-search-note a {
        color: var(--color-primary);
        font-weight: 600;
      }

      .mt-nav {
        display: flex;
        align-items: center;
        gap: 2px;
        margin-left: auto;
        flex-shrink: 0;
      }
      .mt-nav a {
        display: inline-flex;
        align-items: center;
        min-height: 38px;
        padding: 0 11px;
        border-radius: var(--radius-md);
        color: var(--color-text-secondary);
        font-size: 0.9rem;
        font-weight: 550;
        text-decoration: none;
        white-space: nowrap;
        transition: color 180ms ease, background-color 180ms ease;
      }
      .mt-nav a:hover {
        background: var(--color-surface-secondary);
        color: var(--color-primary);
        text-decoration: none;
      }
      .mt-nav a[aria-current="page"] {
        background: var(--color-surface-secondary);
        color: var(--color-primary);
        font-weight: 700;
      }

      .mt-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-shrink: 0;
      }
      .mt-icon-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-width: 40px;
        min-height: 40px;
        padding: 0 11px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius-md);
        background: var(--color-surface);
        color: var(--color-text);
        font: inherit;
        font-size: 0.9rem;
        font-weight: 600;
        line-height: 1;
        text-decoration: none;
        cursor: pointer;
        transition:
          background-color 180ms ease,
          border-color 180ms ease,
          color 180ms ease,
          transform 180ms ease;
      }
      .mt-icon-button:hover {
        background: var(--color-surface-secondary);
        border-color: var(--color-primary);
        color: var(--color-text);
        text-decoration: none;
      }
      .mt-icon-button:active {
        transform: scale(0.97);
      }
      .mt-theme-icon {
        font-size: 1rem;
        line-height: 1;
      }

      .mt-avatar {
        display: none;
        width: 36px;
        height: 36px;
        flex: 0 0 36px;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        border: 1px solid var(--color-border);
        border-radius: 50%;
        background: var(--color-primary);
        color: var(--color-primary-text);
        font-size: 14px;
        font-weight: 800;
        line-height: 1;
        text-decoration: none;
        transition:
          border-color 180ms ease,
          transform 180ms ease;
      }
      .mt-avatar.is-on {
        display: inline-flex;
      }
      .mt-avatar:hover {
        border-color: var(--color-primary);
        text-decoration: none;
        transform: scale(1.04);
      }
      .mt-avatar:focus-visible {
        outline: 3px solid var(--color-primary);
        outline-offset: 2px;
      }
      .mt-avatar img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .mt-avatar-initial {
        display: grid;
        place-items: center;
        width: 100%;
        height: 100%;
      }

      .mt-icon-button:focus-visible,
      .mt-brand:focus-visible,
      .mt-nav a:focus-visible,
      .mt-search-result:focus-visible {
        outline: 3px solid var(--color-primary);
        outline-offset: 2px;
      }

      .mt-search-toggle,
      .mt-mobile-menu {
        display: none;
      }

      @media (max-width: 899px) {
        .mt-header-inner {
          width: calc(100% - 24px);
          min-height: 60px;
          gap: 10px;
        }
        .mt-brand {
          gap: 8px;
          font-size: 1.05rem;
        }
        .mt-brand img,
        .mt-brand-mark {
          width: 30px;
          height: 30px;
        }
        .mt-header-actions {
          margin-left: auto;
          gap: 6px;
        }
        .mt-icon-button {
          min-width: 40px;
          min-height: 40px;
          padding: 0 9px;
        }
        .mt-theme-label,
        .mt-settings-label,
        .mt-menu-label {
          display: none;
        }
        .mt-search-toggle,
        .mt-mobile-menu {
          display: inline-flex;
        }

        .mt-nav {
          display: none;
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          margin-left: 0;
          flex-direction: column;
          align-items: stretch;
          gap: 2px;
          max-height: min(65vh, 420px);
          overflow-y: auto;
          padding: 8px 12px 12px;
          background: var(--color-surface);
          border-bottom: 1px solid var(--color-border);
          box-shadow: 0 12px 24px var(--color-card-shadow);
        }
        .mt-nav.is-open {
          display: flex;
        }
        .mt-nav a {
          width: 100%;
          min-height: 44px;
          justify-content: flex-start;
          padding: 0 12px;
        }

        .mt-search-wrap {
          display: none;
          position: absolute;
          top: 100%;
          left: 0;
          right: 0;
          max-width: none;
          padding: 10px 12px;
          background: var(--color-surface);
          border-bottom: 1px solid var(--color-border);
          box-shadow: 0 12px 24px var(--color-card-shadow);
        }
        .mt-search-wrap.is-open {
          display: block;
        }
        .mt-search-results {
          position: static;
          margin-top: 8px;
          max-height: min(50vh, 340px);
          box-shadow: none;
        }
      }

      @media (max-width: 359px) {
        .mt-brand-name {
          display: none;
        }
        .mt-header-actions {
          gap: 5px;
        }
        .mt-icon-button {
          min-width: 38px;
          min-height: 38px;
          padding: 0 8px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .mt-header *,
        .mt-header *::before,
        .mt-header *::after,
        .mt-skip {
          scroll-behavior: auto !important;
          transition-duration: 0.01ms !important;
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
        }
      }
    </style>

    <a class="mt-skip" href="#mt-main">Skip to content</a>

    <header class="mt-header">
      <div class="mt-header-inner">
        <a class="mt-brand" href="/" aria-label="MohakTools home">
          <img src="/logo.webp" alt="" width="32" height="32">
          <span class="mt-brand-mark" aria-hidden="true">M</span>
          <span class="mt-brand-name">MohakTools</span>
        </a>

        <div class="mt-search-wrap" id="mt-search-wrap">
          <form class="mt-search-form" id="mt-header-search-form" role="search" aria-label="Search tools">
            <span class="mt-search-icon" aria-hidden="true">⌕</span>
            <input
              class="mt-search-input"
              id="mt-header-search"
              type="search"
              role="combobox"
              placeholder="Search tools…"
              aria-label="Search tools"
              aria-expanded="false"
              aria-controls="mt-header-search-results"
              aria-autocomplete="list"
              autocomplete="off"
              spellcheck="false"
            >
          </form>
          <div
            class="mt-search-results"
            id="mt-header-search-results"
            role="listbox"
            aria-label="Tool results"
          ></div>
          <p class="mt-sr" id="mt-header-search-status" role="status" aria-live="polite"></p>
        </div>

        <nav class="mt-nav" id="mt-navigation" aria-label="Main navigation"></nav>

        <div class="mt-header-actions">
          <button
            class="mt-icon-button mt-search-toggle"
            type="button"
            id="mt-search-toggle"
            aria-expanded="false"
            aria-controls="mt-search-wrap"
            aria-label="Search tools"
            title="Search tools"
          >
            <span aria-hidden="true">⌕</span>
          </button>

          <button
            class="mt-icon-button"
            type="button"
            data-theme-toggle
            aria-label="Toggle light and dark theme"
            title="Toggle light/dark mode"
          >
            <span class="mt-theme-icon" aria-hidden="true">◐</span>
            <span class="mt-theme-label">Theme</span>
          </button>

          <a
            class="mt-icon-button"
            href="/settings/"
            data-open-settings
            id="mt-header-settings"
            aria-label="Settings"
            title="Settings"
          >
            <span aria-hidden="true">⚙</span>
            <span class="mt-settings-label">Settings</span>
          </a>

          <a
            class="mt-avatar"
            id="mt-header-avatar"
            href="/settings/"
            data-open-settings
            aria-label="Your account"
            title="Your account"
            hidden
          >
            <img class="mt-avatar-img" alt="" referrerpolicy="no-referrer" hidden />
            <span class="mt-avatar-initial" aria-hidden="true"></span>
          </a>

          <button
            class="mt-icon-button mt-mobile-menu"
            type="button"
            id="mt-menu-toggle"
            aria-expanded="false"
            aria-controls="mt-navigation"
            aria-label="Open navigation menu"
          >
            <span class="mt-menu-label">Menu</span>
            <span aria-hidden="true">☰</span>
          </button>
        </div>
      </div>
    </header>
  `;

  /* ------------------------------------------------------------------
     Element references
  ------------------------------------------------------------------ */

  const navigation = mount.querySelector("#mt-navigation");
  const menuButton = mount.querySelector("#mt-menu-toggle");
  const searchWrap = mount.querySelector("#mt-search-wrap");
  const searchToggle = mount.querySelector("#mt-search-toggle");
  const searchForm = mount.querySelector("#mt-header-search-form");
  const searchInput = mount.querySelector("#mt-header-search");
  const resultsBox = mount.querySelector("#mt-header-search-results");
  const statusBox = mount.querySelector("#mt-header-search-status");
  const logoImage = mount.querySelector(".mt-brand img");
  const logoFallback = mount.querySelector(".mt-brand-mark");

  const avatarLink = mount.querySelector("#mt-header-avatar");
  const avatarImg = mount.querySelector(".mt-avatar-img");
  const avatarInitial = mount.querySelector(".mt-avatar-initial");

  /* ------------------------------------------------------------------
     Account avatar — the signed-in user's Google photo, or their initial
     sign-in.js announces the session with "mohaktools:account-state"
  ------------------------------------------------------------------ */

  function showAvatar(user) {
    if (!avatarLink) return;

    if (!user) {
      avatarLink.hidden = true;
      avatarLink.classList.remove("is-on");
      avatarImg.hidden = true;
      avatarImg.removeAttribute("src");
      avatarInitial.textContent = "";
      return;
    }

    const name = String(user.displayName || user.email || "").trim();
    const initial = (name.charAt(0) || "?").toUpperCase();

    avatarLink.hidden = false;
    avatarLink.classList.add("is-on");
    avatarLink.title = name || "Your account";
    avatarLink.setAttribute("aria-label", name ? "Account: " + name : "Your account");
    avatarInitial.textContent = initial;

    if (user.photoURL) {
      avatarImg.onload = () => {
        avatarImg.hidden = false;
        avatarInitial.hidden = true;
      };
      avatarImg.onerror = () => {
        avatarImg.hidden = true;
        avatarInitial.hidden = false;
      };
      avatarImg.alt = "";
      avatarImg.src = user.photoURL;
    } else {
      avatarImg.hidden = true;
      avatarInitial.hidden = false;
    }
  }

  document.addEventListener("mohaktools:account-state", event => {
    showAvatar(event.detail && event.detail.user);
  });

  /* sign-in.js may already have resolved the session before this ran */
  if (window.MohakAccount && window.MohakAccount.user) {
    showAvatar(window.MohakAccount.user);
  }

  /* ------------------------------------------------------------------
     Logo fallback
  ------------------------------------------------------------------ */

  if (logoImage && logoFallback) {
    const showLogoFallback = () => {
      logoImage.style.display = "none";
      logoFallback.style.display = "grid";
    };
    logoImage.addEventListener("error", showLogoFallback, { once: true });
    if (logoImage.complete && logoImage.naturalWidth === 0) {
      showLogoFallback();
    }
  }

  /* ------------------------------------------------------------------
     Skip link — point it at whatever <main> the page actually has
  ------------------------------------------------------------------ */

  const skipLink = mount.querySelector(".mt-skip");
  const mainElement = document.querySelector("main");
  if (skipLink && mainElement) {
    if (!mainElement.id) mainElement.id = "mt-main";
    if (!mainElement.hasAttribute("tabindex")) {
      mainElement.setAttribute("tabindex", "-1");
    }
    skipLink.setAttribute("href", `#${mainElement.id}`);
  } else if (skipLink) {
    skipLink.remove();
  }

  /* ------------------------------------------------------------------
     Navigation
  ------------------------------------------------------------------ */

  const NAV_LINKS = [
    { label: "All tools", href: "/tools/", active: currentPath === "/tools" },
    { label: "About", href: "/about/", active: currentPath === "/about" },
    { label: "Contact", href: "/contact/", active: currentPath === "/contact" }
  ];

  function renderNav() {
    navigation.innerHTML = NAV_LINKS.map(
      link => `
      <a
        href="${escapeHTML(link.href)}"
        ${link.active ? 'aria-current="page"' : ""}
      >${escapeHTML(link.label)}</a>
    `
    ).join("");

    navigation.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", closeMobileMenu);
    });
  }

  function closeMobileMenu() {
    navigation.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation menu");
  }

  menuButton.addEventListener("click", () => {
    const isOpen = navigation.classList.toggle("is-open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute(
      "aria-label",
      isOpen ? "Close navigation menu" : "Open navigation menu"
    );
    if (isOpen) {
      searchWrap.classList.remove("is-open");
      searchToggle.setAttribute("aria-expanded", "false");
      closeResults();
    }
  });

  /* ------------------------------------------------------------------
     Tool search
  ------------------------------------------------------------------ */

  let results = [];
  let activeIndex = -1;
  let searchTimer = null;

  function setStatus(message) {
    if (statusBox) statusBox.textContent = message;
  }

  function searchTools(query) {
    const registry = window.MohakToolsRegistry;
    if (!registry) return [];

    try {
      if (
        typeof registry.search === "function" &&
        (!registry.isReady || registry.isReady())
      ) {
        const found = registry.search(query);
        if (Array.isArray(found)) return found.slice(0, 8);
      }

      if (typeof registry.getAll === "function") {
        return registry
          .getAll()
          .filter(tool => {
            const keywords = Array.isArray(tool.keywords)
              ? tool.keywords.join(" ")
              : tool.keywords;
            return [tool.name, tool.description, keywords]
              .join(" ")
              .toLowerCase()
              .includes(query);
          })
          .slice(0, 8);
      }
    } catch (error) {
      console.warn("[header] tool search failed:", error);
    }
    return [];
  }

  function setActive(index) {
    const nodes = resultsBox.querySelectorAll(".mt-search-result");
    nodes.forEach((node, i) => {
      const isActive = i === index;
      node.classList.toggle("is-active", isActive);
      node.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    activeIndex = index;
    if (index >= 0 && nodes[index]) {
      searchInput.setAttribute("aria-activedescendant", nodes[index].id);
    } else {
      searchInput.removeAttribute("aria-activedescendant");
    }
  }

  function closeResults() {
    resultsBox.classList.remove("is-open");
    resultsBox.replaceChildren();
    searchInput.setAttribute("aria-expanded", "false");
    searchInput.removeAttribute("aria-activedescendant");
    results = [];
    activeIndex = -1;
  }

  function goTo(tool) {
    window.location.href = (tool && tool.url) || "/tools/";
  }

  function renderResults(rawQuery) {
    const query = rawQuery.trim();
    if (!query) {
      closeResults();
      return;
    }

    const normalized = query.toLowerCase();
    results = searchTools(normalized);
    activeIndex = -1;
    resultsBox.replaceChildren();

    if (results.length === 0) {
      const note = document.createElement("p");
      note.className = "mt-search-note";
      note.innerHTML =
        `No tool matches &ldquo;${escapeHTML(query)}&rdquo;. ` +
        `<a href="/tools/">Browse all tools &rarr;</a>`;
      resultsBox.appendChild(note);
      setStatus(`No tools match ${query}`);
    } else {
      results.forEach((tool, index) => {
        const link = document.createElement("a");
        link.className = "mt-search-result";
        link.href = tool.url || "/tools/";
        link.id = `mt-opt-${index}`;
        link.setAttribute("role", "option");
        link.setAttribute("aria-selected", "false");

        const title = document.createElement("strong");
        title.textContent = tool.name || "Tool";

        const description = document.createElement("span");
        description.textContent = tool.description || "";

        link.append(title, description);
        link.addEventListener("mouseenter", () => setActive(index));
        resultsBox.appendChild(link);
      });
      setStatus(
        `${results.length} tool${results.length === 1 ? "" : "s"} found`
      );
    }

    resultsBox.classList.add("is-open");
    searchInput.setAttribute("aria-expanded", "true");
  }

  searchInput.addEventListener("input", () => {
    const value = searchInput.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderResults(value), 120);
  });

  searchInput.addEventListener("keydown", event => {
    if (event.key === "ArrowDown") {
      if (results.length === 0) return;
      event.preventDefault();
      setActive((activeIndex + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      setActive(activeIndex <= 0 ? results.length - 1 : activeIndex - 1);
    } else if (event.key === "Enter") {
      const target = results[activeIndex] || results[0];
      if (target) {
        event.preventDefault();
        goTo(target);
      }
    } else if (event.key === "Escape") {
      closeResults();
      searchInput.blur();
    }
  });

  searchForm.addEventListener("submit", event => {
    event.preventDefault();
    const target = results[activeIndex] || results[0];
    if (target) {
      goTo(target);
    } else {
      window.location.href = "/tools/";
    }
  });

  searchToggle.addEventListener("click", () => {
    const isOpen = searchWrap.classList.toggle("is-open");
    searchToggle.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      closeMobileMenu();
      searchInput.focus();
    } else {
      closeResults();
    }
  });

  /* ------------------------------------------------------------------
     Dismissal
  ------------------------------------------------------------------ */

  document.addEventListener("click", event => {
    if (
      !searchWrap.contains(event.target) &&
      !searchToggle.contains(event.target)
    ) {
      closeResults();
    }
    if (
      navigation.classList.contains("is-open") &&
      !mount.contains(event.target)
    ) {
      closeMobileMenu();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (navigation.classList.contains("is-open")) {
      closeMobileMenu();
      menuButton.focus();
    }
  });

  /* ------------------------------------------------------------------
     Responsive reset — matchMedia instead of a resize handler
  ------------------------------------------------------------------ */

  const desktopQuery = window.matchMedia("(min-width: 900px)");
  const handleDesktopChange = event => {
    if (!event.matches) return;
    closeMobileMenu();
    searchWrap.classList.remove("is-open");
    searchToggle.setAttribute("aria-expanded", "false");
    closeResults();
  };
  if (typeof desktopQuery.addEventListener === "function") {
    desktopQuery.addEventListener("change", handleDesktopChange);
  } else if (typeof desktopQuery.addListener === "function") {
    desktopQuery.addListener(handleDesktopChange);
  }

  /* ------------------------------------------------------------------
     Shared scripts
  ------------------------------------------------------------------ */

  function loadSharedScript(src) {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) return existing;
    const script = document.createElement("script");
    script.src = src;
    script.async = false; // keeps the scripts running in this order
    document.head.appendChild(script);
    return script;
  }

  loadSharedScript("/assets/js/theme.js");
  const settingsScript = loadSharedScript("/assets/js/settings.js");
  loadSharedScript("/assets/js/sign-in.js");
  loadSharedScript("/assets/js/bookmark.js");

  // The bookmark prompt is not needed for the header to work; load it
  // once the page is idle so it stops competing with the first paint.
  const whenIdle =
    typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback
      : callback => setTimeout(callback, 400);
  whenIdle(() => loadSharedScript("/assets/js/bookmark-prompt.js"));

  // Intercept the header link immediately, even if settings.js is still loading.
  // This avoids a fast click navigating away to /settings/ before its handler exists.
  let settingsOpenQueued = false;

  function openSettingsFromHeader(event) {
    const trigger =
      event.target.closest &&
      event.target.closest("#mt-header-settings, #mt-header-avatar");
    if (
      !trigger ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    if (window.location.pathname.replace(/\/+$/, "") === "/settings") return;
    event.preventDefault();

    if (
      window.MohakSettings &&
      typeof window.MohakSettings.open === "function"
    ) {
      window.MohakSettings.open();
    } else {
      settingsOpenQueued = true;
    }
  }

  mount.addEventListener("click", openSettingsFromHeader);

  if (settingsScript) {
    settingsScript.addEventListener("load", () => {
      if (
        settingsOpenQueued &&
        window.MohakSettings &&
        typeof window.MohakSettings.open === "function"
      ) {
        settingsOpenQueued = false;
        window.MohakSettings.open();
      }
    });
  }

  /* ------------------------------------------------------------------
     Start
  ------------------------------------------------------------------ */

  renderNav();
})();
