#!/usr/bin/env node
/* Local harness for /api/maintenance-state.
   Exercises the real handler with a stubbed R2 (fetch) so the auth, origin and
   write rules are checked without touching the network, credentials or prod.
   Run: node tooling/maintenance-api-check.mjs */

import { createHmac } from "node:crypto";

const STUDIO_CODE = "studio-test-code-123456";
process.env.MASSYNE_STUDIO_ACCESS_CODE = STUDIO_CODE;
process.env.MASSYNE_R2_ACCOUNT_ID = "test-account";
process.env.MASSYNE_R2_ACCESS_KEY_ID = "test-key-id";
process.env.MASSYNE_R2_SECRET_ACCESS_KEY = "test-secret";
process.env.MASSYNE_R2_BUCKET = "massyne-bucket";
process.env.MASSYNE_R2_PUBLIC_URL = "https://pub-test.r2.dev";
process.env.MAINTENANCE_MODE = "false";

/* ---- stubbed R2 ---- */
let stored = null;
let putCount = 0;
let putFail = false;
let lastPutUrl = "";

globalThis.fetch = async (url, init = {}) => {
  const target = String(url);
  if (target.includes("r2.cloudflarestorage.com")) {
    putCount += 1;
    lastPutUrl = target;
    if (putFail) return new Response("rejected", { status: 500 });
    if (init.method !== "PUT") return new Response("bad method", { status: 405 });
    stored = String(init.body ?? "");
    return new Response("", { status: 200 });
  }
  if (target.includes("/state/maintenance.json")) {
    if (stored === null) return new Response("missing", { status: 404 });
    return new Response(stored, { status: 200, headers: { "content-type": "application/json" } });
  }
  return new Response("unexpected url " + target, { status: 500 });
};

const { default: handler } = await import("../api/maintenance-state.mjs");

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

function studioCookie(code = STUDIO_CODE) {
  const expires = String(Math.floor(Date.now() / 1000) + 3600);
  const signature = createHmac("sha256", code).update(expires).digest("hex");
  return "massyne_studio_session=" + expires + "." + signature;
}

function req({ method = "GET", cookie = "", origin, host = "portfolio-massyne.vercel.app", body } = {}) {
  const headers = { host };
  if (cookie) headers.cookie = cookie;
  if (origin) headers.origin = origin;
  return { method, headers, body };
}

function res() {
  const out = { statusCode: 0, headers: {}, body: null };
  out.setHeader = (name, value) => { out.headers[String(name).toLowerCase()] = value; };
  out.status = code => { out.statusCode = code; return out; };
  out.json = payload => { out.body = payload; return out; };
  return out;
}

async function call(request) {
  const response = res();
  await handler(request, response);
  return response;
}

console.log("GET status");
let r = await call(req());
check("unauthenticated GET is 200", r.statusCode === 200, r.statusCode);
check("default state is public", r.body.maintenance === false, JSON.stringify(r.body));
check("state reports R2 configured", r.body.configured === true);
check("state reports no studio session", r.body.studio === false);
check("first read seeds the object", putCount === 1, "puts=" + putCount);
check("seed is a valid JSON document", (() => { try { return typeof JSON.parse(stored).maintenance === "boolean"; } catch (_) { return false; } })());
check("seed keeps the site public by default", JSON.parse(stored).maintenance === false);
check("seeded read reports the studio source", r.body.source === "studio", r.body.source);

console.log("GET with an admin session");
r = await call(req({ cookie: studioCookie() }));
check("admin GET succeeds", r.statusCode === 200);
check("an existing object is never rewritten by a read", putCount === 1, "puts=" + putCount);
check("state still reports the studio source", r.body.source === "studio", r.body.source);
check("presigned URL is a signed R2 PUT", lastPutUrl.includes("X-Amz-Signature=") && lastPutUrl.includes("/massyne-bucket/state/maintenance.json"));
check("presigned URL is time limited", lastPutUrl.includes("X-Amz-Expires="));

console.log("POST authorisation");
r = await call(req({ method: "POST", body: { maintenance: true } }));
check("anonymous POST is refused", r.statusCode === 401, r.statusCode);
check("anonymous POST does not write", putCount === 1, "puts=" + putCount);

r = await call(req({ method: "POST", cookie: studioCookie("wrong-code-1234567890"), body: { maintenance: true } }));
check("forged session cookie is refused", r.statusCode === 401, r.statusCode);

r = await call(req({ method: "POST", cookie: studioCookie(), origin: "https://evil.example", body: { maintenance: true } }));
check("cross-origin POST is refused", r.statusCode === 403, r.statusCode);

r = await call(req({ method: "POST", cookie: studioCookie(), body: { maintenance: "yes" } }));
check("non-boolean payload is refused", r.statusCode === 400, r.statusCode);

r = await call(req({ method: "PUT", cookie: studioCookie(), body: { maintenance: true } }));
check("unsupported method is refused", r.statusCode === 405, r.statusCode);
check("405 advertises allowed methods", String(r.headers.allow || "").includes("POST"), r.headers.allow);

console.log("POST activation");
r = await call(req({ method: "POST", cookie: studioCookie(), origin: "https://portfolio-massyne.vercel.app", body: { maintenance: true } }));
check("admin activation succeeds", r.statusCode === 200, r.statusCode);
check("activation is stored", JSON.parse(stored).maintenance === true);
check("activation records a timestamp", typeof JSON.parse(stored).updatedAt === "string");
check("activation is attributed to studio", JSON.parse(stored).updatedBy === "studio");
check("response reports the new state", r.body.maintenance === true && r.body.saved === true);
check("response advertises propagation delay", typeof r.body.propagationSeconds === "number");

r = await call(req());
check("public GET now reports maintenance", r.body.maintenance === true, JSON.stringify(r.body));
check("public GET reports the studio source", r.body.source === "studio", r.body.source);

console.log("POST deactivation");
r = await call(req({ method: "POST", cookie: studioCookie(), body: { maintenance: false } }));
check("admin deactivation succeeds", r.statusCode === 200, r.statusCode);
check("deactivation is stored", JSON.parse(stored).maintenance === false);
r = await call(req());
check("public GET reports the restored state", r.body.maintenance === false);

console.log("write failures are surfaced");
putFail = true;
r = await call(req({ method: "POST", cookie: studioCookie(), body: { maintenance: true } }));
check("failed write returns 502", r.statusCode === 502, r.statusCode);
check("failed write reports a code", r.body.code === "WRITE_FAILED", r.body.code);
check("failed write does not claim success", r.body.saved !== true);
putFail = false;

console.log("unconfigured storage");
delete process.env.MASSYNE_R2_BUCKET;
r = await call(req());
check("status still answers", r.statusCode === 200);
check("status reports unconfigured storage", r.body.configured === false);
r = await call(req({ method: "POST", cookie: studioCookie(), body: { maintenance: true } }));
check("toggle is refused without storage", r.statusCode === 503, r.statusCode);

console.log("\n" + (total - failures) + "/" + total + " checks passed");
if (failures > 0) {
  process.exitCode = 1;
}
