#!/usr/bin/env node
/* Runs the real middleware.js against a stubbed R2 state object, so the gate
   behaviour (redirects, 503s, cookies, fallback) is verified without deploying.
   Run: node tooling/maintenance-middleware-check.mjs */

import { createHmac } from "node:crypto";
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

process.env.MAINTENANCE_PASSWORD_PLACEHOLDER = "1";
process.env.MASSYNE_MAINTENANCE_PASSWORD = "maint-password-1234";
process.env.MASSYNE_WORK_ACCESS_CODE = "work-code-1234";
process.env.MASSYNE_R2_PUBLIC_URL = "https://pub-test.r2.dev";
process.env.MAINTENANCE_MODE = "false";

let storeMode = "state"; // state | down
let storeValue = { maintenance: false };

const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  const target = String(url);
  if (target.startsWith("https://pub-test.r2.dev/state/maintenance.json")) {
    if (storeMode === "down") throw new Error("network down");
    return new Response(JSON.stringify(storeValue), { status: 200, headers: { "content-type": "application/json" } });
  }
  return realFetch ? realFetch(url, init) : new Response("unexpected " + target, { status: 500 });
};

let failures = 0;
let total = 0;
function check(label, condition, detail) {
  total += 1;
  if (condition) {
    console.log("  PASS  " + label);
    return;
  }
  failures += 1;
  console.log("  FAIL  " + label + (detail === undefined ? "" : "  → " + detail));
}

let version = 0;
async function freshMiddleware() {
  version += 1;
  const mod = await import("../middleware.js?v=" + version);
  return mod.default;
}

/* work-access-config.mjs is generated from the published WORK settings, and it
   is currently disabled in this repository. To exercise the gate's real
   redirect path without editing a tracked file or faking the decision function,
   copy the real middleware next to a temporary config that enables it. */
async function freshEnabledWorkMiddleware() {
  const dir = mkdtempSync(join(tmpdir(), "massyne-work-gate-"));
  copyFileSync(join(repoRoot, "middleware.js"), join(dir, "middleware.js"));
  copyFileSync(join(repoRoot, "maintenance.js"), join(dir, "maintenance.js"));
  writeFileSync(
    join(dir, "work-access-config.mjs"),
    "export const WORK_ACCESS = Object.freeze({ schemaVersion: 1, enabled: true });\n"
  );
  const mod = await import(pathToFileURL(join(dir, "middleware.js")).href);
  return mod.default;
}

function cookie(name, secret) {
  const expires = String(Math.floor(Date.now() / 1000) + 3600);
  const signature = createHmac("sha256", secret).update(expires).digest("hex");
  return name + "=" + expires + "." + signature;
}

function request(pathname, { cookieHeader = "", method = "GET" } = {}) {
  const headers = new Headers();
  if (cookieHeader) headers.set("cookie", cookieHeader);
  return new Request("https://portfolio-massyne.vercel.app" + pathname, { method, headers });
}

console.log("maintenance ON");
storeValue = { maintenance: true };
let middleware = await freshMiddleware();

let response = await middleware(request("/"));
check("public page redirects", response.status === 307, response.status);
check("redirect targets the maintenance page", String(response.headers.get("location")).includes("/maintenance"), response.headers.get("location"));
check("redirect keeps the destination", String(response.headers.get("location")).includes("next=%2F"), response.headers.get("location"));
check("redirect is never cached", String(response.headers.get("cache-control")).includes("no-store"));

response = await middleware(request("/cases/massyne-film"));
check("deep page redirects", response.status === 307);
check("deep destination is remembered", decodeURIComponent(String(response.headers.get("location"))).includes("next=/cases/massyne-film"), response.headers.get("location"));

response = await middleware(request("/api/portfolio-stats"));
check("public API answers 503", response.status === 503, response.status);
const body = await response.json();
check("API body explains maintenance", body.maintenance === true && typeof body.message === "string");

response = await middleware(request("/studio"));
check("studio passes through", response.headers.get("x-middleware-next") === "1", response.status);

response = await middleware(request("/api/studio-publish", { method: "POST" }));
check("studio API passes through", response.headers.get("x-middleware-next") === "1", response.status);

response = await middleware(request("/maintenance"));
check("maintenance page passes through", response.headers.get("x-middleware-next") === "1", response.status);

response = await middleware(request("/images/hero.webp"));
check("static assets pass through", response.headers.get("x-middleware-next") === "1", response.status);

response = await middleware(request("/", { cookieHeader: cookie("massyne_maintenance_session", "maint-password-1234") }));
check("valid maintenance cookie opens the site", response.headers.get("x-middleware-next") === "1", response.status);

response = await middleware(request("/", { cookieHeader: cookie("massyne_maintenance_session", "wrong-secret-1234") }));
check("forged maintenance cookie is blocked", response.status === 307, response.status);

console.log("maintenance OFF, WORK gate enabled (temporary config fixture)");
storeValue = { maintenance: false };
middleware = await freshEnabledWorkMiddleware();

response = await middleware(request("/"));
check("WORK gate redirects", response.status === 307, response.status);
check("WORK gate targets /preview.html", String(response.headers.get("location")).includes("/preview.html"), response.headers.get("location"));

response = await middleware(request("/project.html"));
check("WORK gate covers the project case study", response.status === 307, response.status);

response = await middleware(request("/project-data.js"));
check("WORK gate refuses private project data", response.status === 401, response.status);

response = await middleware(request("/", { cookieHeader: cookie("massyne_work_session", "work-code-1234") }));
check("valid WORK cookie opens the page", response.headers.get("x-middleware-next") === "1", response.status);

response = await middleware(request("/api/portfolio-stats"));
check("public API is reachable again", response.headers.get("x-middleware-next") === "1", response.status);

console.log("maintenance OFF, published WORK config");
const publishedWorkEnabled = (() => {
  try {
    return JSON.parse(readFileSync(join(repoRoot, "work-access.json"), "utf8")).enabled === true;
  } catch (_) {
    return false;
  }
})();
middleware = await freshMiddleware();
response = await middleware(request("/"));
check(
  "the published WORK config decides the gate",
  (response.status === 307) === publishedWorkEnabled,
  "work-access.json enabled=" + publishedWorkEnabled + ", response " + response.status
);

console.log("store outage");
storeMode = "down";
process.env.MAINTENANCE_MODE = "true";
middleware = await freshMiddleware();
response = await middleware(request("/"));
check("env default still closes the site when the store is unreachable", response.status === 307, response.status);

process.env.MAINTENANCE_MODE = "false";
middleware = await freshMiddleware();
response = await middleware(request("/api/portfolio-stats"));
check("env default false keeps an unreachable store open", response.headers.get("x-middleware-next") === "1", response.status);

console.log("\n" + (total - failures) + "/" + total + " checks passed");
if (failures > 0) {
  process.exitCode = 1;
}
