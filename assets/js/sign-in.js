/* MohakTools Google-only account controls. Cloudflare Worker owns auth and session. */
(() => {
  "use strict";
  const WORKER_URL = "https://sign-in-mohaktools.mohakchoubey.workers.dev";
  let user = null;

  const esc = value => String(value || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  async function api(path, options = {}) {
    const response = await fetch(`${WORKER_URL}${path}`, { ...options, credentials: "include", headers: { "content-type": "application/json", ...(options.headers || {}) } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Account request failed.");
    return result;
  }
  function styles() {
    if (document.getElementById("mohak-sign-in-style")) return;
    const style = document.createElement("style"); style.id = "mohak-sign-in-style";
    style.textContent = `.mt-account-slot{position:relative;display:flex;align-items:center;margin-left:8px}.mt-account-button{display:inline-flex;align-items:center;gap:7px;min-height:36px;padding:7px 11px;border:1px solid var(--color-border);border-radius:999px;background:var(--color-surface);color:var(--color-text);font:650 12px system-ui,sans-serif;cursor:pointer}.mt-account-avatar{display:grid;width:22px;height:22px;place-items:center;overflow:hidden;border-radius:50%;background:var(--color-primary);color:var(--color-primary-text);font-size:10px;font-weight:800}.mt-account-avatar img{width:100%;height:100%;object-fit:cover}.mt-account-menu{position:absolute;top:calc(100% + 9px);right:0;z-index:10020;display:grid;min-width:220px;padding:8px;border:1px solid var(--color-border);border-radius:14px;background:var(--color-surface);box-shadow:0 18px 45px #0002}.mt-account-menu[hidden],.mt-auth-modal[hidden]{display:none}.mt-account-identity{padding:10px;border-bottom:1px solid var(--color-border)}.mt-account-identity strong,.mt-account-identity span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mt-account-identity span{margin-top:3px;color:var(--color-text-secondary);font-size:11px}.mt-account-menu button{padding:10px;border:0;border-radius:8px;background:transparent;color:var(--color-text);text-align:left;font:600 12px system-ui,sans-serif;cursor:pointer}.mt-account-menu button:hover{background:var(--color-surface-secondary)}.mt-account-menu .mt-account-danger{color:var(--color-danger,#c2413b)}.mt-auth-modal{position:fixed;inset:0;z-index:10030;display:grid;place-items:center;padding:20px;background:#0f172a85}.mt-auth-card{position:relative;width:min(390px,100%);padding:28px;border:1px solid var(--color-border);border-radius:18px;background:var(--color-surface);color:var(--color-text);box-shadow:0 24px 70px #0004}.mt-auth-card h2{margin:0 0 8px;font-size:23px}.mt-auth-card p{margin:0 0 20px;color:var(--color-text-secondary);font-size:13px;line-height:1.6}.mt-auth-close{position:absolute;top:10px;right:12px;border:0;background:none;color:var(--color-text-secondary);font-size:24px;cursor:pointer}.mt-google-button{display:flex;width:100%;align-items:center;justify-content:center;gap:10px;min-height:46px;border:1px solid var(--color-border);border-radius:10px;background:var(--color-surface);color:var(--color-text);font:700 13px system-ui,sans-serif;cursor:pointer}.mt-google-mark{color:#4285f4;font-size:19px;font-weight:900}.mt-auth-status{min-height:20px;margin-top:12px;color:var(--color-text-secondary);font-size:12px;text-align:center}`;
    document.head.appendChild(style);
  }
  function mountPoint() {
    const header = document.getElementById("site-header"); if (!header) return null;
    let slot = header.querySelector(".mt-account-slot");
    if (!slot) { slot = document.createElement("div"); slot.className = "mt-account-slot"; header.appendChild(slot); }
    return slot;
  }
  function openSignIn() {
    let modal = document.getElementById("mt-auth-modal");
    if (!modal) {
      modal = document.createElement("div"); modal.id = "mt-auth-modal"; modal.className = "mt-auth-modal";
      modal.innerHTML = `<section class="mt-auth-card" role="dialog" aria-modal="true" aria-labelledby="mt-auth-title"><button class="mt-auth-close" type="button" aria-label="Close">×</button><h2 id="mt-auth-title">Sign in to MohakTools</h2><p>Use Google to sign in and access account features.</p><button class="mt-google-button" type="button"><span class="mt-google-mark" aria-hidden="true">G</span>Continue with Google</button><div class="mt-auth-status" role="status"></div></section>`;
      document.body.appendChild(modal);
      modal.addEventListener("click", e => { if (e.target === modal || e.target.closest(".mt-auth-close")) modal.hidden = true; });
      modal.querySelector(".mt-google-button").addEventListener("click", async () => {
        const status = modal.querySelector(".mt-auth-status"); status.textContent = "Connecting to Google…";
        try { const result = await api("/auth/google"); if (!result.url) throw new Error("Sign-in link unavailable."); window.location.assign(result.url); }
        catch (error) { status.textContent = error.message; }
      });
    }
    modal.hidden = false;
  }
  function render() {
    const slot = mountPoint(); if (!slot) return;
    if (!user) {
      slot.innerHTML = `<button class="mt-account-button" type="button">Sign in</button>`;
      slot.querySelector("button").addEventListener("click", openSignIn); return;
    }
    const name = user.displayName || user.email || "Account", avatar = user.photoURL;
    slot.innerHTML = `<button class="mt-account-button" type="button" aria-expanded="false"><span class="mt-account-avatar">${avatar ? `<img src="${esc(avatar)}" alt="">` : esc(name[0].toUpperCase())}</span><span>${esc(name.split(" ")[0])}</span></button><div class="mt-account-menu" hidden><div class="mt-account-identity"><strong>${esc(name)}</strong><span>${esc(user.email)}</span></div><button type="button" data-action="manage">Manage account</button><button type="button" data-action="out">Sign out</button><button type="button" class="mt-account-danger" data-action="delete">Delete all account data</button></div>`;
    const button = slot.querySelector(".mt-account-button"), menu = slot.querySelector(".mt-account-menu");
    button.addEventListener("click", e => { e.stopPropagation(); menu.hidden = !menu.hidden; button.setAttribute("aria-expanded", String(!menu.hidden)); });
    slot.querySelector('[data-action="manage"]').addEventListener("click", () => { window.location.href = "/settings/"; });
    slot.querySelector('[data-action="out"]').addEventListener("click", async () => { try { await api("/auth/sign-out", { method: "POST" }); user = null; render(); } catch (e) { window.alert(e.message); } });
    slot.querySelector('[data-action="delete"]').addEventListener("click", deleteAccount);
    document.addEventListener("click", () => { menu.hidden = true; }, { once: true });
  }
  async function deleteAccount() {
    const typed = window.prompt("This permanently deletes your MohakTools sign-in account and associated Firebase account data. Type DELETE to confirm.");
    if (typed !== "DELETE") { if (typed !== null) window.alert("Deletion cancelled. Enter DELETE exactly to confirm."); return; }
    try { await api("/account", { method: "DELETE", body: JSON.stringify({ confirm: "DELETE" }) }); user = null; render(); window.alert("Your account has been deleted."); }
    catch (error) { window.alert(error.message); }
  }
  async function init() {
    styles();
    try { const result = await api("/auth/session"); user = result.user || null; } catch { user = null; }
    render();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true }); else init();
})();
