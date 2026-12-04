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
  /* OBSIDIAN COMMAND is a private, session-gated surface like Studio: the
     maintenance gate must not redirect it or 503 its chat route. */
  "/obsidian",
  "/api/obsidian-",
  "/_vercel"
]);

export const STATIC_EXTENSIONS = Object.freeze([
  "css", "js", "mjs", "map", "json", "txt", "xml", "webmanifest",
  "png", "jpg", "jpeg", "webp", "avif", "gif", "svg", "ico",
  "woff", "woff2", "ttf", "otf", "mp4", "webm", "pdf", "mp3", "wav"
]);

/* Every page that renders private WORK content must sit behind the gate:
   the shelf, the standalone project case study and the per-project pages. */
export const WORK_GATED_PATHS = Object.freeze(["/", "/index.html", "/project", "/project.html"]);

/* Data payloads that carry the private catalogue. They look like ordinary
   static assets, so they have to be named explicitly to stay behind the gate
   instead of being served from the public static whitelist. */
export const WORK_PRIVATE_ASSETS = Object.freeze([
  "/project-data.js",
  "/studio-content.json",
  "/studio-content.js"
]);

export function normalizePath(pathname) {
  const raw = String(pathname || "/");
  if (!raw) return "/";
  /* Collapse duplicate slashes so "//project-data.js" cannot dodge an exact
     path rule. */
  const collapsed = raw.replace(/\/{2,}/g, "/");
  const withoutTrailing = collapsed.length > 1 && collapsed.endsWith("/") ? collapsed.slice(0, -1) : collapsed;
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

/* True for the private catalogue payload. Answered with a hard refusal instead
   of the gate redirect, because a redirected script would be parsed as the
   gate page's HTML. */
export function isWorkPrivateAssetPath(pathname) {
  const path = normalizePath(pathname).toLowerCase();
  return WORK_PRIVATE_ASSETS.includes(path);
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

  /* Private catalogue data is never part of the public static surface. */
  const privateAsset = isWorkPrivateAssetPath(pathname);
  if (!privateAsset && isStaticAssetPath(pathname)) {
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
    if (privateAsset) {
      return {
        decision: "block-data",
        reason: "maintenance",
        body: { message: "MASSYNE is in maintenance. Private project data is unavailable.", maintenance: true }
      };
    }
    return {
      decision: "maintenance-redirect",
      reason: "maintenance",
      page: MAINTENANCE_PAGE,
      next: pathname
    };
  }
  if (workEnabled && (isWorkGatedPath(pathname) || privateAsset)) {
    if (workSession) {
      return { decision: "allow", reason: "work-session" };
    }
    if (privateAsset) {
      return {
        decision: "block-data",
        reason: "work-access",
        body: { message: "A valid WORK session is required to open private project data.", workAccess: true }
      };
    }
    return { decision: "work-redirect", reason: "work-access", page: WORK_GATE_PAGE, next: pathname };
  }
  return { decision: "allow", reason: "public" };
}
