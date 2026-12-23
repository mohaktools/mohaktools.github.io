/**
 * MohakTools Google sign-in Cloudflare Worker.
 * Upload this file as the Worker entry point. Configure the environment values
 * listed below in Cloudflare; never commit OAuth secrets to the website repo.
 *
 * Required Worker variables/secrets:
 *   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, SESSION_SECRET
 * Optional variable:
 *   SITE_ORIGIN (defaults to https://mohaktools.com)
 *
 * Firebase Web configuration is public project configuration, not a secret.
 * Firebase authentication and database access are performed server-side here.
 */
const FIREBASE = Object.freeze({
  apiKey: "AIzaSyAeHDhdiTRwftUGYgrb1m19v7hm2R5rb-Y",
  authDomain: "toolbox-hub-98c03.firebaseapp.com",
  databaseURL: "https://toolbox-hub-98c03-default-rtdb.firebaseio.com",
  projectId: "toolbox-hub-98c03",
  storageBucket: "toolbox-hub-98c03.firebasestorage.app",
  messagingSenderId: "321020105472",
  appId: "1:321020105472:web:356e7c2903def7b9d859e5",
  measurementId: "G-TVYK81S2WR"
});

const COOKIE = "__Host-mohak_session";
const STATE_COOKIE = "__Host-mohak_oauth_state";
const MAX_AGE = 60 * 60;
const DATA_KEYS = new Set(["todo-list", "calendar", "plan-my-day", "habit-tracker"]);

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    ...headers
  }});
}

function corsHeaders(origin, env) {
  const allowed = env.SITE_ORIGIN || "https://mohaktools.com";
  if (origin !== allowed) return {};
  return {
    "access-control-allow-origin": allowed,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
    "access-control-allow-headers": "content-type",
    "vary": "Origin"
  };
}

function cookieValue(request) {
  const raw = request.headers.get("cookie") || "";
  const entry = raw.split(";").map(v => v.trim()).find(v => v.startsWith(`${COOKIE}=`));
  if (!entry) return null;
  try { return JSON.parse(atob(entry.slice(COOKIE.length + 1))); } catch { return null; }
}

function readCookie(request, name) {
  const entry = (request.headers.get("cookie") || "").split(";").map(v => v.trim()).find(v => v.startsWith(`${name}=`));
  return entry ? entry.slice(name.length + 1) : "";
}

function sessionCookie(value, maxAge = MAX_AGE) {
  const encoded = btoa(JSON.stringify(value));
  return `${COOKIE}=${encoded}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None`;
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error?.message || body.message || "Authentication request failed.");
  return body;
}

async function firebaseUser(idToken) {
  const body = await fetchJson(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE.apiKey}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ idToken })
  });
  return body.users?.[0] || null;
}

function siteOrigin(env) { return env.SITE_ORIGIN || "https://mohaktools.com"; }

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin") || "";
    const cors = corsHeaders(origin, env);
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (origin && !cors["access-control-allow-origin"]) return json({ error: "Origin not allowed." }, 403);

    try {
      if (url.pathname === "/auth/google" && request.method === "GET") {
        if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || !env.SESSION_SECRET) return json({ error: "Worker OAuth settings are incomplete." }, 503, cors);
        const state = crypto.randomUUID();
        const statePayload = `${state}.${Date.now()}`;
        const stateSignature = await sign(statePayload, env.SESSION_SECRET);
        const oauthState = `${statePayload}.${stateSignature}`;
        const callback = `${url.origin}/auth/callback`;
        const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        authUrl.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: callback, response_type: "code", scope: "openid email profile", state: oauthState, prompt: "select_account" });
        // Start OAuth as a top-level navigation so the browser stores this
        // Worker-origin cookie reliably before Google redirects back here.
        return new Response(null, { status: 302, headers: {
          location: authUrl.toString(),
          "set-cookie": `${STATE_COOKIE}=${state}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`,
          "cache-control": "no-store"
        }});
      }

      if (url.pathname === "/auth/callback" && request.method === "GET") {
        const parts = (url.searchParams.get("state") || "").split(".");
        if (parts.length !== 3 || parts[0] !== readCookie(request, STATE_COOKIE) || Date.now() - Number(parts[1]) > 10 * 60 * 1000 || !(await verify(`${parts[0]}.${parts[1]}`, parts[2], env.SESSION_SECRET))) return new Response("Invalid or expired sign-in state.", { status: 400 });
        const callback = `${url.origin}/auth/callback`;
        const tokens = await fetchJson("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code: url.searchParams.get("code") || "", client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: callback, grant_type: "authorization_code" }) });
        const firebase = await fetchJson(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${FIREBASE.apiKey}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ postBody: `id_token=${encodeURIComponent(tokens.id_token)}&providerId=google.com`, requestUri: siteOrigin(env), returnSecureToken: true, returnIdpCredential: false }) });
        const headers = new Headers({ location: `${siteOrigin(env)}/?account=connected`, "cache-control": "no-store" });
        headers.append("set-cookie", sessionCookie({ idToken: firebase.idToken, refreshToken: firebase.refreshToken, expiresAt: Date.now() + Number(firebase.expiresIn || 3600) * 1000, uid: firebase.localId }));
        headers.append("set-cookie", `${STATE_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None`);
        return new Response(null, { status: 302, headers });
      }

      if (url.pathname === "/auth/session" && request.method === "GET") {
        const session = cookieValue(request);
        if (!session?.idToken) return json({ user: null }, 200, cors);
        try {
          const record = await firebaseUser(session.idToken);
          return json({ user: record ? { uid: record.localId, email: record.email, displayName: record.displayName, photoURL: record.photoUrl } : null }, 200, cors);
        } catch { return json({ user: null }, 200, { ...cors, "set-cookie": sessionCookie({}, 0) }); }
      }

      if (url.pathname === "/auth/sign-out" && request.method === "POST") return json({ ok: true }, 200, { ...cors, "set-cookie": sessionCookie({}, 0) });

      if (url.pathname === "/data" && (request.method === "GET" || request.method === "PUT")) {
        const session = cookieValue(request);
        if (!session?.idToken || !session.uid) return json({ error: "Sign in is required to sync tool data." }, 401, cors);
        const account = await firebaseUser(session.idToken);
        if (!account || account.localId !== session.uid) return json({ error: "Your sign-in session has expired. Sign in again." }, 401, cors);
        const body = request.method === "PUT" ? await request.json().catch(() => ({})) : null;
        const key = request.method === "GET" ? url.searchParams.get("key") : body?.key;
        if (!DATA_KEYS.has(key)) return json({ error: "This tool is not enabled for cloud sync." }, 400, cors);
        const endpoint = `${FIREBASE.databaseURL}/users/${encodeURIComponent(session.uid)}/tools/${key}.json?auth=${encodeURIComponent(session.idToken)}`;
        if (request.method === "GET") {
          const response = await fetch(endpoint, { headers: { accept: "application/json" } });
          if (!response.ok) return json({ error: "Could not read saved tool data. Check your Realtime Database rules." }, 502, cors);
          const stored = await response.json();
          if (stored === null) return json({ value: null }, 200, cors);
          try { return json({ value: JSON.parse(stored) }, 200, cors); }
          catch { return json({ error: "Saved tool data could not be decoded." }, 500, cors); }
        }
        let encoded;
        try { encoded = JSON.stringify(body.value); }
        catch { return json({ error: "Tool data must be valid JSON." }, 400, cors); }
        if (typeof encoded !== "string" || encoded.length > 250000) return json({ error: "Tool data is empty or exceeds the 250 KB limit." }, 413, cors);
        const response = await fetch(endpoint, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(encoded) });
        if (!response.ok) return json({ error: "Could not save tool data. Check your Realtime Database rules." }, 502, cors);
        return json({ ok: true }, 200, cors);
      }

      if (url.pathname === "/account" && request.method === "DELETE") {
        const session = cookieValue(request);
        if (!session?.idToken) return json({ error: "Sign in is required." }, 401, cors);
        const body = await request.json().catch(() => ({}));
        if (body.confirm !== "Delete") return json({ error: "Type Delete to confirm account removal." }, 400, cors);
        // Remove this user's entire Realtime Database branch before deleting
        // the identity. Firebase rules must restrict /users/$uid to that uid.
        const dataResponse = await fetch(`${FIREBASE.databaseURL}/users/${encodeURIComponent(session.uid)}.json?auth=${encodeURIComponent(session.idToken)}`, { method: "DELETE" });
        if (!dataResponse.ok) throw new Error("Could not remove saved account data. Check the Realtime Database rules for /users/$uid.");
        await fetchJson(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${FIREBASE.apiKey}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: session.idToken }) });
        return json({ ok: true }, 200, { ...cors, "set-cookie": sessionCookie({}, 0) });
      }

      return json({ error: "Not found." }, 404, cors);
    } catch (error) {
      return json({ error: error.message || "Request failed." }, 400, cors);
    }
  }
};

async function sign(value, secret) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function verify(value, signature, secret) {
  if (!secret) return false;
  const expected = await sign(value, secret);
  return expected === signature;
}
