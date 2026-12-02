/* MASSYNE — global maintenance state endpoint.

   GET  : public, read-only status for Studio and the maintenance page.
   POST : admin only. Flips the global maintenance state by writing the object
          that middleware.js reads on every request, so the switch takes effect
          within seconds without an environment change or a redeploy.

   Authorisation is the Studio session cookie plus a same-origin check. The
   endpoint never accepts an anonymous toggle and never returns secrets. */

import { isStudioSessionAuthenticated } from "./studio-access.mjs";
import { envMaintenanceDefault, normalizeState } from "../maintenance.js";
import { r2Config, readStateObject, writeStateObject } from "./_r2.mjs";

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(status).json(body);
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch (_) {
      return {};
    }
  }
  return {};
}

function originAllowed(req) {
  const origin = String(req.headers?.origin || "").trim();
  const host = String(req.headers?.host || "").trim();
  if (!origin) return true;
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    const isLocal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    const isHttps = parsed.protocol === "https:" || (isLocal && parsed.protocol === "http:");
    return isHttps && parsed.host.toLowerCase() === host.toLowerCase();
  } catch (_) {
    return false;
  }
}

async function currentState(config) {
  const read = await readStateObject(config);
  if (read.valid) {
    const normalized = normalizeState(read.state);
    return { maintenance: normalized.maintenance, updatedAt: normalized.updatedAt, updatedBy: normalized.updatedBy, note: normalized.note, source: "studio" };
  }
  return {
    maintenance: envMaintenanceDefault(process.env),
    updatedAt: null,
    updatedBy: null,
    note: "",
    source: read.reason === "missing" ? "default" : "fallback",
    reason: read.reason || ""
  };
}

export default async function handler(req, res) {
  const config = r2Config();
  const studio = isStudioSessionAuthenticated(req);

  if (req.method === "GET" || req.method === "HEAD") {
    const state = await currentState(config);
    /* The first read seeds the object so the gate and the page agree from then
       on and the middleware stops depending on the environment default. Later
       reads never rewrite it; only the authenticated toggle does. */
    let seeded = false;
    if (!config.configured) {
      return send(res, 200, { ...state, configured: false, studio, envDefault: envMaintenanceDefault(process.env), seeded });
    }
    if (state.updatedAt === null && state.source === "default") {
      try {
        const seededState = {
          maintenance: envMaintenanceDefault(process.env),
          updatedAt: new Date().toISOString(),
          updatedBy: "studio:seed",
          note: "Initialised from the MAINTENANCE_MODE default."
        };
        await writeStateObject(config, seededState);
        seeded = true;
        Object.assign(state, seededState, { source: "studio" });
      } catch (_) {
        /* Seeding is best effort; the environment default still answers. */
      }
    }
    return send(res, 200, { ...state, configured: true, studio, envDefault: envMaintenanceDefault(process.env), seeded, propagationSeconds: 5 });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, HEAD, POST");
    return send(res, 405, { message: "Method not allowed." });
  }

  if (!studio) {
    return send(res, 401, { message: "Authorise in MASSYNE Studio before changing the maintenance state." });
  }
  if (!originAllowed(req)) {
    return send(res, 403, { message: "Cross-origin request blocked." });
  }
  if (!config.configured) {
    return send(res, 503, { message: "Cloudflare R2 is not configured, so the maintenance state cannot be stored." });
  }

  const body = readBody(req);
  if (typeof body.maintenance !== "boolean") {
    return send(res, 400, { message: "Send { maintenance: true } or { maintenance: false }." });
  }
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 240) : "";
  const next = {
    maintenance: body.maintenance,
    updatedAt: new Date().toISOString(),
    updatedBy: "studio",
    note
  };

  try {
    await writeStateObject(config, next);
  } catch (error) {
    return send(res, 502, {
      message: "The maintenance state could not be saved to R2.",
      code: error?.code || "WRITE_FAILED"
    });
  }

  return send(res, 200, {
    ...next,
    source: "studio",
    configured: true,
    studio: true,
    saved: true,
    propagationSeconds: 5
  });
}
