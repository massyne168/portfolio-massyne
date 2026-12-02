/* MASSYNE — edge gate for the private WORK session.
   Reads the Studio-published work-access-config.mjs at build time, so
   activating or deactivating access in Studio takes effect on the next
   deployment without touching this file. Access is enforced here, on the
   server, never with client-side visibility tricks. */

import { WORK_ACCESS } from "./work-access-config.mjs";

const MAINTENANCE_COOKIE = "massyne_maintenance_session";
const WORK_COOKIE = "massyne_work_session";
const GATE_PATH = "/preview.html";

export const config = {
  matcher: ["/", "/index.html", "/maintenance", "/maintenance.html", "/projects/:path*"]
};

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = val;
  }
  return cookies;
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

  const parts = raw.split(".");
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

function workAccessSecret() {
  const dedicated = String(process.env.MASSYNE_WORK_ACCESS_CODE || "").trim();
  if (dedicated.length >= 4) return dedicated;
  return String(process.env.MASSYNE_MAINTENANCE_PASSWORD || "").trim();
}

/* Fail closed: an enabled gate with no code configured still blocks the site
   and shows the gate, instead of silently exposing the portfolio. */
function workAccessEnabled() {
  return Boolean(WORK_ACCESS && WORK_ACCESS.enabled === true);
}

function passThrough(cacheable) {
  return new Response(null, {
    headers: cacheable
      ? { "x-middleware-next": "1" }
      : { "x-middleware-next": "1", "Cache-Control": "no-store, no-cache, must-revalidate" }
  });
}

export default async function middleware(request) {
  const maintenanceEnabled =
    String(process.env.MAINTENANCE_MODE || "").trim().toLowerCase() === "true";
  const workEnabled = workAccessEnabled();

  if (!maintenanceEnabled && !workEnabled) {
    return passThrough(false);
  }

  const cookieHeader = request.headers.get("cookie") || "";

  if (maintenanceEnabled) {
    const secret = String(process.env.MASSYNE_MAINTENANCE_PASSWORD || "").trim();
    if (await isValidSession(cookieHeader, secret, MAINTENANCE_COOKIE)) {
      return passThrough(false);
    }
  }

  if (workEnabled && await isValidSession(cookieHeader, workAccessSecret(), WORK_COOKIE)) {
    return passThrough(false);
  }

  const target = new URL(GATE_PATH, request.url);
  const requested = new URL(request.url);
  /* Remember where the visitor was heading so the gate can return them there. */
  if (requested.pathname !== GATE_PATH) {
    target.searchParams.set("next", requested.pathname + requested.search);
  }
  return new Response(null, {
    status: 307,
    headers: {
      Location: target.toString(),
      "Cache-Control": "no-store, no-cache, must-revalidate"
    }
  });
}
