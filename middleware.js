/* MASSYNE — edge gate.

   Two server-enforced gates live here, evaluated in this order:

   1. GLOBAL MAINTENANCE. The state is read at request time from the R2 object
      that Studio writes, so the switch takes effect within seconds and needs
      no environment change or redeploy. STUDIO stays reachable (it carries its
      own session), the maintenance page stays reachable, and public APIs
      answer 503 instead of leaking data.
   2. WORK SESSION. The Studio-published work-access config decides whether the
      private WORK entry is on; it is enforced here, never with client-side
      visibility tricks.

   The decision rules themselves live in maintenance.js so they can be tested
   without a deployment. */

import { WORK_ACCESS } from "./work-access-config.mjs";
import {
  MAINTENANCE_COOKIE,
  STATE_CACHE_MS,
  STATE_KEY,
  WORK_COOKIE,
  envMaintenanceDefault,
  evaluateRequest,
  isAdminPath,
  isMaintenancePagePath,
  isStaticAssetPath,
  isWorkPrivateAssetPath,
  normalizeState,
  parseCookies
} from "./maintenance.js";

export const config = {
  matcher: ["/((?!_vercel).*)"]
};

let stateCache = { at: 0, value: null };

function stateObjectUrl() {
  const base = String(process.env.MASSYNE_R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  return base ? base + "/" + STATE_KEY : "";
}

/* Short in-isolate cache: keeps R2 traffic tiny while staying responsive, so a
   Studio toggle is visible on the site within a few seconds. */
async function currentMaintenanceState() {
  const now = Date.now();
  if (stateCache.value && now - stateCache.at < STATE_CACHE_MS) {
    return stateCache.value;
  }
  const fallback = { maintenance: envMaintenanceDefault(process.env), source: "env-default" };
  const url = stateObjectUrl();
  let value = null;

  if (url) {
    try {
      const response = await fetch(url + "?ts=" + now, {
        headers: { "cache-control": "no-cache", pragma: "no-cache" }
      });
      if (response.ok) {
        const parsed = normalizeState(await response.text());
        if (parsed.valid) {
          value = { maintenance: parsed.maintenance, source: "studio", updatedAt: parsed.updatedAt };
        }
      }
    } catch (_) {
      /* Handled below: keep the last known Studio state. */
    }
  }

  if (!value) {
    /* Never let a transient store error silently open a closed site. */
    value = stateCache.value && stateCache.value.source === "studio" ? stateCache.value : fallback;
  }

  stateCache = { at: now, value };
  return value;
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function isValidSession(cookieHeader, secret, cookieName) {
  if (!secret || secret.length < 4) return false;
  const raw = parseCookies(cookieHeader)[cookieName];
  if (!raw) return false;

  const parts = String(raw).split(".");
  if (parts.length !== 2) return false;

  const [expires, signature] = parts;
  if (!/^\d+$/.test(expires) || !/^[a-f0-9]{64}$/i.test(signature)) {
    return false;
  }

  if (Number(expires) * 1000 <= Date.now()) {
    return false;
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(expires));
  const expectedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return timingSafeEqualHex(signature.toLowerCase(), expectedHex);
}

function maintenanceSecret() {
  return String(process.env.MASSYNE_MAINTENANCE_PASSWORD || "").trim();
}

function workAccessSecret() {
  const dedicated = String(process.env.MASSYNE_WORK_ACCESS_CODE || "").trim();
  if (dedicated.length >= 4) return dedicated;
  return String(process.env.MASSYNE_MAINTENANCE_PASSWORD || "").trim();
}

function passThrough(extra) {
  return new Response(null, {
    headers: Object.assign(
      { "x-middleware-next": "1", "Cache-Control": "no-store, no-cache, must-revalidate" },
      extra || {}
    )
  });
}

/* Public, secret-free diagnostics: which state the gate used for this request.
   Handy for confirming the runtime store is being read instead of a default. */
function stateHeaders(state) {
  return {
    "x-massyne-maintenance": state.maintenance ? "on" : "off",
    "x-massyne-maintenance-source": state.source || "unknown"
  };
}

export default async function middleware(request) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method || "GET";

  /* Studio surfaces, the maintenance page and static assets are never gated:
     the first two carry their own protection, the last one is what renders
     those pages. Private catalogue data is the exception: it carries a .js
     name but it is content, so it is always evaluated below. */
  const privateAsset = isWorkPrivateAssetPath(pathname);
  if (
    isAdminPath(pathname) ||
    isMaintenancePagePath(pathname) ||
    (!privateAsset && isStaticAssetPath(pathname))
  ) {
    return passThrough();
  }

  const state = await currentMaintenanceState();
  const diagnostics = stateHeaders(state);
  const workEnabled = Boolean(WORK_ACCESS && WORK_ACCESS.enabled === true);
  if (!state.maintenance && !workEnabled) {
    return passThrough(diagnostics);
  }

  const cookieHeader = request.headers.get("cookie") || "";
  const cookies = parseCookies(cookieHeader);
  let maintenanceSession = false;
  let workSession = false;

  if (state.maintenance && cookies[MAINTENANCE_COOKIE]) {
    maintenanceSession = await isValidSession(cookieHeader, maintenanceSecret(), MAINTENANCE_COOKIE);
  }
  if (!state.maintenance && workEnabled && cookies[WORK_COOKIE]) {
    workSession = await isValidSession(cookieHeader, workAccessSecret(), WORK_COOKIE);
  }

  const verdict = evaluateRequest({
    pathname,
    method,
    maintenance: state.maintenance,
    workEnabled,
    maintenanceSession,
    workSession
  });

  if (verdict.decision === "allow") {
    return passThrough(diagnostics);
  }

  if (verdict.decision === "block-api") {
    return new Response(JSON.stringify(verdict.body), {
      status: 503,
      headers: Object.assign(
        {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store, no-cache, must-revalidate",
          "retry-after": "3600"
        },
        diagnostics
      )
    });
  }

  /* Private catalogue data answers with a refusal, never a redirect: a script
     fetch follows redirects and would execute the gate page as JavaScript. */
  if (verdict.decision === "block-data") {
    return new Response(JSON.stringify(verdict.body), {
      status: 401,
      headers: Object.assign(
        {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store, no-cache, must-revalidate",
          "x-content-type-options": "nosniff",
          "x-massyne-work-access": verdict.reason === "work-access" ? "required" : "unavailable"
        },
        diagnostics
      )
    });
  }

  const target = new URL(verdict.page, request.url);
  if (verdict.next) {
    target.searchParams.set("next", verdict.next);
  }
  return new Response(null, {
    status: 307,
    headers: Object.assign(
      {
        Location: target.toString(),
        "Cache-Control": "no-store, no-cache, must-revalidate"
      },
      diagnostics
    )
  });
}
