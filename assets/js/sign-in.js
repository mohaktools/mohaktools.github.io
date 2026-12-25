/* Google-only account controls rendered inside the Settings interface. */
(() => {
  "use strict";
  const WORKER_URL = "https://auth.mohaktools.com";
  let user = null;
  let requestPending = false;

  const escapeHtml = value => String(value || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function api(path, options = {}) {
    const response = await fetch(`${WORKER_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: { "content-type": "application/json", ...(options.headers || {}) }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Account request failed.");
    return result;
  }

  function addStyles() {
    if (document.getElementById("mohak-sign-in-style")) return;
    const style = document.createElement("style");
    style.id = "mohak-sign-in-style";
    style.textContent = `
      .mt-account-settings { display:grid; gap:10px; }
      .mt-account-profile { display:flex; align-items:center; gap:10px; min-width:0; }
      .mt-account-avatar { display:grid; width:36px; height:36px; flex:0 0 36px; place-items:center; overflow:hidden; border-radius:50%; background:var(--color-primary); color:var(--color-primary-text); font-size:14px; font-weight:800; }
      .mt-account-avatar img { width:100%; height:100%; object-fit:cover; }
      .mt-account-details { min-width:0; }
      .mt-account-details strong,.mt-account-details span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
      .mt-account-details strong { font-size:14px; }
      .mt-account-details span,.mt-account-hint { color:var(--color-text-secondary); font-size:12px; }
      .mt-account-actions { display:flex; flex-wrap:wrap; gap:8px; }
      .mt-account-actions .mt-s-btn-danger { color:var(--color-danger,#b42318); }
      .mt-account-google { display:inline-flex; align-items:center; justify-content:center; gap:9px; }
      .mt-account-google-mark { color:#4285f4; font-size:18px; font-weight:900; }
      .mt-account-status { min-height:18px; margin:0; color:var(--color-text-secondary); font-size:12px; }
      .mt-account-status[hidden] { display:none; }
      .mt-auth-modal { position:fixed; inset:0; z-index:10030; display:grid; place-items:center; padding:20px; background:rgb(15 23 42 / 55%); }
      .mt-auth-modal[hidden] { display:none; }
      .mt-auth-card { position:relative; width:min(390px,100%); padding:26px; border:1px solid var(--color-border); border-radius:18px; background:var(--color-surface); color:var(--color-text); box-shadow:0 24px 70px rgb(0 0 0 / 22%); }
      .mt-auth-card h2 { margin:0 0 8px; font-size:22px; }
      .mt-auth-card p { margin:0 0 18px; color:var(--color-text-secondary); font-size:13px; line-height:1.6; }
      .mt-auth-close { position:absolute; top:9px; right:12px; border:0; background:none; color:var(--color-text-secondary); font-size:24px; cursor:pointer; }
      .mt-auth-google { width:100%; justify-content:center; }
    `;
    document.head.appendChild(style);
  }

  function ensureModal() {
    let modal = document.getElementById("mt-auth-modal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "mt-auth-modal";
    modal.className = "mt-auth-modal";
    modal.hidden = true;
    modal.innerHTML = `<section class="mt-auth-card" role="dialog" aria-modal="true" aria-labelledby="mt-auth-title"><button class="mt-auth-close" type="button" aria-label="Close">×</button><h2 id="mt-auth-title">Sign in to MohakTools</h2><p>Continue securely with your Google account.</p><button type="button" class="mt-s-btn mt-auth-google"><span class="mt-account-google-mark" aria-hidden="true">G</span>Continue with Google</button><p class="mt-account-status" role="status" aria-live="polite" hidden></p></section>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event => {
      if (event.target === modal || event.target.closest(".mt-auth-close")) modal.hidden = true;
    });
    modal.querySelector(".mt-auth-google").addEventListener("click", async event => {
      if (requestPending) return;
      const button = event.currentTarget;
      const status = modal.querySelector(".mt-account-status");
      button.disabled = true;
      status.hidden = false;
      status.textContent = "Connecting to Google…";
      // Remember where the sign-in started, so we can come back to it.
      try {
        sessionStorage.setItem("mt-auth-return", JSON.stringify({
          path: window.location.pathname + window.location.search + window.location.hash,
          at: Date.now()
        }));
      } catch (_) {}

      // A top-level navigation lets the Worker set its OAuth state cookie
      // before Google redirects back to the Worker callback.
      window.location.assign(`${WORKER_URL}/auth/google`);
    });
    return modal;
  }

  function showSignIn() {
    ensureModal().hidden = false;
  }

  async function deleteAccount(status) {
    const typed = window.prompt('This permanently deletes your sign-in account and saved Firebase data. Type "Delete" to confirm.');
    if (typed !== "Delete") {
      if (typed !== null) window.alert('Deletion cancelled. Enter "Delete" exactly to confirm.');
      return;
    }
    try {
      await api("/account", { method: "DELETE", body: JSON.stringify({ confirm: "Delete" }) });
      ["mt-todos", "mt-habits", "mohaktools-calendar-v1", "mohaktools-plan-my-day-v5", "mt-cloud-owner-todo-list", "mt-cloud-owner-habit-tracker", "mt-cloud-owner-calendar", "mt-cloud-owner-plan-my-day"].forEach(key => localStorage.removeItem(key));
      user = null;
      render();
      document.dispatchEvent(new CustomEvent("mohaktools:account-state", { detail: { signedIn: false, user: null } }));
      window.alert("Your account has been deleted.");
    } catch (error) {
      if (status) status.textContent = error.message;
      else window.alert(error.message);
    }
  }

  function render() {
    document.querySelectorAll("[data-mohak-account]").forEach(mount => {
      if (!user) {
        mount.innerHTML = `<div class="mt-account-settings"><button type="button" class="mt-s-btn mt-account-google"><span class="mt-account-google-mark" aria-hidden="true">G</span>Sign in with Google</button><p class="mt-account-hint">Optional. Your tools remain available without signing in.</p><p class="mt-account-status" role="status" aria-live="polite" hidden></p></div>`;
        mount.querySelector("button").addEventListener("click", showSignIn);
        return;
      }
      const name = user.displayName || user.email || "Google account";
      const avatar = user.photoURL;
      mount.innerHTML = `<div class="mt-account-settings"><div class="mt-account-profile"><span class="mt-account-avatar">${avatar ? `<img src="${escapeHtml(avatar)}" alt="">` : escapeHtml(name.charAt(0).toUpperCase())}</span><span class="mt-account-details"><strong>${escapeHtml(name)}</strong><span>${escapeHtml(user.email || "Signed in with Google")}</span></span></div><div class="mt-account-actions"><button type="button" class="mt-s-btn" data-account-action="signout">Sign out</button><button type="button" class="mt-s-btn mt-s-btn-danger" data-account-action="delete">Delete all account data</button></div><p class="mt-account-status" role="status" aria-live="polite" hidden></p></div>`;
      const status = mount.querySelector(".mt-account-status");
      mount.querySelector('[data-account-action="signout"]').addEventListener("click", async event => {
        if (requestPending) return;
        requestPending = true;
        event.currentTarget.disabled = true;
        try { await api("/auth/sign-out", { method: "POST" }); user = null; render(); document.dispatchEvent(new CustomEvent("mohaktools:account-state", { detail: { signedIn: false, user: null } })); }
        catch (error) { status.hidden = false; status.textContent = error.message; event.currentTarget.disabled = false; }
        finally { requestPending = false; }
      });
      mount.querySelector('[data-account-action="delete"]').addEventListener("click", () => deleteAccount(status));
    });
  }

  /* Back from Google: the Worker sends us to the homepage, so bounce to the
     page the sign-in started on. The saved path expires after 10 minutes and
     is only used for a same-origin path. */
  function returnToSignInPage() {
    let saved = null;
    try {
      const raw = sessionStorage.getItem("mt-auth-return");
      if (raw) {
        sessionStorage.removeItem("mt-auth-return");
        saved = JSON.parse(raw);
      }
    } catch (_) { return; }

    if (!user || !saved || typeof saved.path !== "string") return;
    if (Date.now() - Number(saved.at || 0) > 10 * 60 * 1000) return;
    if (!saved.path.startsWith("/") || saved.path.startsWith("//")) return;

    const here = window.location.pathname + window.location.search + window.location.hash;
    if (saved.path === here) return;

    window.location.replace(saved.path);
  }

  async function init() {
    addStyles();
    try { const result = await api("/auth/session"); user = result.user || null; }
    catch (_) { user = null; }
    if (user) returnToSignInPage();
    render();
    document.dispatchEvent(new CustomEvent("mohaktools:account-state", { detail: { signedIn: Boolean(user), user } }));
  }

  const cloudSaveQueues = new Map();
  window.MohakAccount = Object.freeze({
    get user() { return user; },
    loadData: async key => (await api(`/data?key=${encodeURIComponent(key)}`)).value,
    saveData(key, value) {
      const previous = cloudSaveQueues.get(key) || Promise.resolve();
      const next = previous.catch(() => {}).then(() => api("/data", { method: "PUT", body: JSON.stringify({ key, value }) }));
      cloudSaveQueues.set(key, next);
      return next;
    }
  });

  document.addEventListener("mohaktools:settings-account-ready", render);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
