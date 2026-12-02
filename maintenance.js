/* MASSYNE — maintenance decision core.

   Pure, edge-safe helpers shared by middleware.js (the gate), the
   /api/maintenance-state endpoint and the local test harness. Keeping the
   decision here means the rules that protect the site can be tested without
   a deployment, and the middleware stays a thin shell around them.

   Order of precedence: the Studio-managed runtime state wins; the
   MAINTENANCE_MODE environment variable is only the initial default used
   while no state has been written yet. */

export const MAINTENANCE_COOKIE = "massyne_maintenance_session";
export const WORK_COOKIE = "massyne_work_session";
export const MAINTENANCE_PAGE = "/maintenance";
export const WORK_GATE_PAGE = "/preview.html";
export const STATE_KEY = "state/maintenance.json";
export const STATE_CACHE_MS = 4000;

/* Studio surfaces that must stay reachable while the public site is closed.
   They carry their own session checks; the maintenance gate never blocks them. */
export const ADMIN_PREFIXES = Object.freeze([
  "/studio",
  "/studio.",
  "/api/studio-",
  "/api/work-access-publish",
  "/api/maintenance-",
  "/_vercel"
]);

export const STATIC_EXTENSIONS = Object.freeze([
  "css", "js", "mjs", "map", "json", "txt", "xml", "webmanifest",
  "png", "jpg", "jpeg", "webp", "avif", "gif", "svg", "ico",
  "woff", "woff2", "ttf", "otf", "mp4", "webm", "pdf", "mp3", "wav"
]);

export const WORK_GATED_PATHS = Object.freeze(["/", "/index.html"]);

export function normalizePath(pathname) {
  const raw = String(pathname || "/");
  if (!raw) return "/";
  const withoutTrailing = raw.length > 1 && raw.endsWith("/") ? raw.slice(0, -1) : raw;
  return withoutTrailing || "/";
}

export function isAdminPath(pathname) {
  const path = normalizePath(pathname).toLowerCase();
  return ADMIN_PREFIXES.some(prefix =>
    prefix.endsWith("-") || prefix.endsWith(".")
      ? path.startsWith(prefix)
      : path === prefix || path.startsWith(prefix + "/")
  );
}

export function isMaintenancePagePath(pathname) {
  const path = normalizePath(pathname).toLowerCase();
  return path === "/maintenance" || path === "/maintenance.html";
}

export function isStaticAssetPath(pathname) {
  const path = normalizePath(pathname).toLowerCase();
  const lastSegment = path.slice(path.lastIndexOf("/") + 1);
  const dot = lastSegment.lastIndexOf(".");
  if (dot <= 0) return false;
  return STATIC_EXTENSIONS.includes(lastSegment.slice(dot + 1));
}

export function isApiPath(pathname) {
  return normalizePath(pathname).toLowerCase().startsWith("/api/");
}

export function isWorkGatedPath(pathname) {
  const path = normalizePath(pathname).toLowerCase();
  if (path === "/preview" || path === WORK_GATE_PAGE) return false;
  return WORK_GATED_PATHS.includes(path) || path.startsWith("/projects/") || path === "/projects";
}

/* Accepts whatever the store returned (object, JSON string or junk) and always
   returns a usable record. Unknown input never turns maintenance on. */
export function normalizeState(raw) {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch (_) {
      value = null;
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { maintenance: false, updatedAt: null, updatedBy: null, note: "", valid: false };
  }
  return {
    maintenance: value.maintenance === true,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : null,
    updatedBy: typeof value.updatedBy === "string" ? value.updatedBy : null,
    note: typeof value.note === "string" ? value.note.slice(0, 240) : "",
    valid: true
  };
}

export function envMaintenanceDefault(env) {
  const source = env || {};
  const raw = String(source.MAINTENANCE_MODE || "").trim().toLowerCase();
  return raw === "true" || raw === "1" || raw === "on";
}

export function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader) return cookies;
  for (const part of String(cookieHeader).split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = val;
  }
  return cookies;
}

/* The single decision the gate makes. Everything it needs is passed in, so the
   harness can exercise every combination without network access. */
export function evaluateRequest(options) {
  const opts = options || {};
  const pathname = normalizePath(opts.pathname);
  const maintenance = opts.maintenance === true;
  const workEnabled = opts.workEnabled === true;
  const maintenanceSession = opts.maintenanceSession === true;
  const workSession = opts.workSession === true;

  if (opts.method === "OPTIONS") {
    return { decision: "allow", reason: "preflight" };
  }
  if (isAdminPath(pathname)) {
    return { decision: "allow", reason: "studio-surface" };
  }
  if (isMaintenancePagePath(pathname)) {
    return { decision: "allow", reason: "maintenance-page" };
  }
  if (isStaticAssetPath(pathname)) {
    return { decision: "allow", reason: "static-asset" };
  }
  if (maintenance) {
    if (maintenanceSession) {
      return { decision: "allow", reason: "maintenance-session" };
    }
    if (isApiPath(pathname)) {
      return {
        decision: "block-api",
        reason: "maintenance",
        body: { message: "MASSYNE is in maintenance. Public API access is paused.", maintenance: true }
      };
    }
    return {
      decision: "maintenance-redirect",
      reason: "maintenance",
      page: MAINTENANCE_PAGE,
      next: pathname
    };
  }
  if (workEnabled && isWorkGatedPath(pathname)) {
    if (workSession) {
      return { decision: "allow", reason: "work-session" };
    }
    return { decision: "work-redirect", reason: "work-access", page: WORK_GATE_PAGE, next: pathname };
  }
  return { decision: "allow", reason: "public" };
}
