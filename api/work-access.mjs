/* MASSYNE — WORK session access gate.
   Verifies the access code on the server, then issues a short-lived,
   HttpOnly, signed session cookie. No secret ever reaches the browser. */

import { createHmac, timingSafeEqual } from "node:crypto";
import { WORK_ACCESS } from "../work-access-config.mjs";

const COOKIE_NAME = "massyne_work_session";
const DEFAULT_SESSION_HOURS = 24;
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_LOCKOUT_MINUTES = 15;
const MAX_SESSION_HOURS = 168;

/* Per-instance rate limiting. The deployed runtime may serve several
   instances, so this is a speed bump rather than a hard guarantee. */
const attempts = new Map();

function send(res, status, body) {
  res.status(status).json(body);
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  return {};
}

function config() {
  const source = WORK_ACCESS && typeof WORK_ACCESS === "object" ? WORK_ACCESS : {};
  const access = source.access && typeof source.access === "object" ? source.access : {};
  const hours = Number(access.sessionHours);
  const maxAttempts = Number(access.maxAttempts);
  const lockout = Number(access.lockoutMinutes);
  return {
    enabled: source.enabled === true,
    sessionHours: Number.isFinite(hours) ? Math.min(MAX_SESSION_HOURS, Math.max(1, Math.round(hours))) : DEFAULT_SESSION_HOURS,
    maxAttempts: Number.isFinite(maxAttempts) ? Math.min(10, Math.max(3, Math.round(maxAttempts))) : DEFAULT_MAX_ATTEMPTS,
    lockoutMinutes: Number.isFinite(lockout) ? Math.min(60, Math.max(1, Math.round(lockout))) : DEFAULT_LOCKOUT_MINUTES
  };
}

/* The access code lives only in the server environment. Rotating it is a
   Vercel variable change; nothing about it is stored in the repository. */
export function accessCode() {
  const dedicated = String(process.env.MASSYNE_WORK_ACCESS_CODE || "").trim();
  if (dedicated.length >= 4) return dedicated;
  return String(process.env.MASSYNE_MAINTENANCE_PASSWORD || "").trim();
}

export function isWorkAccessCodeConfigured() {
  return accessCode().length >= 4;
}

function secureEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

function signatureFor(expires, code) {
  return createHmac("sha256", code).update(expires).digest("hex");
}

export function isWorkSessionAuthenticated(req) {
  const code = accessCode();
  if (code.length < 4) return false;
  const rawCookie = String(req.headers?.cookie || "");
  const found = rawCookie.split(";").map(part => part.trim()).find(part => part.startsWith(`${COOKIE_NAME}=`));
  if (!found) return false;
  const [expires, signature, extra] = found.slice(COOKIE_NAME.length + 1).split(".");
  if (extra || !/^\d+$/.test(expires || "") || !/^[a-f0-9]{64}$/i.test(signature || "")) return false;
  if (Number(expires) * 1000 <= Date.now()) return false;
  return secureEqual(signature.toLowerCase(), signatureFor(expires, code));
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) return String(forwarded).split(",")[0].trim();
  return req.headers["x-real-ip"] || req.socket?.remoteAddress || "unknown";
}

function checkAttempts(ip, maxAttempts, lockoutMinutes) {
  const now = Date.now();
  const record = attempts.get(ip) || { count: 0, lockedUntil: 0 };
  if (record.lockedUntil && now >= record.lockedUntil) {
    record.count = 0;
    record.lockedUntil = 0;
  }
  if (record.lockedUntil && now < record.lockedUntil) {
    return { allowed: false, retryAfter: Math.ceil((record.lockedUntil - now) / 1000) };
  }
  if (record.count >= maxAttempts) {
    record.lockedUntil = now + lockoutMinutes * 60 * 1000;
    attempts.set(ip, record);
    return { allowed: false, retryAfter: lockoutMinutes * 60 };
  }
  record.count += 1;
  attempts.set(ip, record);
  return { allowed: true, remaining: Math.max(0, maxAttempts - record.count) };
}

export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

  const settings = config();
  const configured = isWorkAccessCodeConfigured();

  if (req.method === "GET") {
    return send(res, 200, {
      enabled: settings.enabled,
      configured,
      authenticated: settings.enabled && configured && isWorkSessionAuthenticated(req),
      sessionHours: settings.sessionHours
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return send(res, 405, { message: "Method not allowed." });
  }

  const body = readBody(req);
  const clearCookie = `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${process.env.VERCEL_ENV === "production" ? "; Secure" : ""}`;

  if (body.action === "logout") {
    res.setHeader("Set-Cookie", clearCookie);
    return send(res, 200, { authenticated: false, enabled: settings.enabled });
  }

  if (!settings.enabled) {
    return send(res, 409, { enabled: false, configured, message: "Work session access is turned off." });
  }
  if (!configured) {
    return send(res, 503, { enabled: true, configured: false, message: "Work session access is not configured yet." });
  }

  const origin = String(req.headers.origin || "");
  const host = String(req.headers.host || "");
  if (origin && host) {
    try {
      if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) {
        return send(res, 403, { message: "Access denied." });
      }
    } catch (_) {
      return send(res, 403, { message: "Access denied." });
    }
  }

  const ip = clientIp(req);
  const limit = checkAttempts(ip, settings.maxAttempts, settings.lockoutMinutes);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfter));
    return send(res, 429, { locked: true, retryAfter: limit.retryAfter, message: "Too many attempts." });
  }

  const submitted = typeof body.code === "string" && Buffer.byteLength(body.code) <= 256
    ? body.code.trim()
    : "";

  if (!submitted || !secureEqual(submitted, accessCode())) {
    return send(res, 401, { message: "That code did not match.", remaining: limit.remaining ?? 0 });
  }

  attempts.delete(ip);
  const expires = String(Math.floor(Date.now() / 1000) + settings.sessionHours * 3600);
  const signature = signatureFor(expires, accessCode());
  const cookieOptions = [
    `${COOKIE_NAME}=${expires}.${signature}`,
    "Path=/",
    `Max-Age=${settings.sessionHours * 3600}`,
    "HttpOnly",
    process.env.VERCEL_ENV === "production" ? "Secure" : "",
    "SameSite=Strict"
  ].filter(Boolean).join("; ");

  res.setHeader("Set-Cookie", cookieOptions);
  return send(res, 200, { authenticated: true, enabled: true, sessionHours: settings.sessionHours });
}
