/* Local verification harness for the WORK session access endpoints.
   Run: node tooling/work-access-check.mjs
   Exercises the real handlers with fake req/res and a stubbed GitHub API. */

import { createHmac } from "node:crypto";

process.env.MASSYNE_WORK_ACCESS_CODE = "MASSYNE-TEST-CODE";
process.env.MASSYNE_STUDIO_ACCESS_CODE = "STUDIO-TEST-CODE-12";
process.env.MASSYNE_STUDIO_GITHUB_TOKEN = "gh_test_token";
process.env.MASSYNE_STUDIO_GITHUB_BRANCH = "main";

const { default: workAccess } = await import("../api/work-access.mjs");
const { default: publish } = await import("../api/work-access-publish.mjs");
const { WORK_ACCESS } = await import("../work-access-config.mjs");

let failures = 0;
function check(name, condition, detail) {
  if (condition) {
    console.log("PASS  " + name);
  } else {
    failures += 1;
    console.log("FAIL  " + name + (detail ? "  → " + detail : ""));
  }
}

function mockResponse() {
  const res = {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.payload = body; return this; }
  };
  return res;
}

const request = (method, body = {}, headers = {}) => ({
  method,
  body,
  headers: { host: "studio.example.com", ...headers }
});

/* ---------- gate endpoint ---------- */
/* The published config can legitimately be enabled or disabled; force OFF for
   this block so the check never depends on what is currently published. */
WORK_ACCESS.enabled = false;
let res = mockResponse();
workAccess(request("GET", {}, {}), res);
check("GET reports disabled config", res.statusCode === 200 && res.payload.enabled === false, JSON.stringify(res.payload));

res = mockResponse();
workAccess(request("POST", { code: "nope" }), res);
check("POST is refused while access is OFF", res.statusCode === 409, String(res.statusCode));

/* Force the gate on for this process only. */
WORK_ACCESS.enabled = true;

res = mockResponse();
workAccess(request("GET"), res);
check("GET reports enabled + configured", res.payload.enabled === true && res.payload.configured === true, JSON.stringify(res.payload));

res = mockResponse();
workAccess(request("POST", { code: "WRONG" }), res);
check("wrong code returns 401", res.statusCode === 401, String(res.statusCode));

res = mockResponse();
workAccess(request("POST", { code: "MASSYNE-TEST-CODE" }), res);
const cookie = String(res.headers["set-cookie"] || "");
check("right code returns 200 + signed cookie",
  res.statusCode === 200 && res.payload.authenticated === true && /massyne_work_session=\d+\.[a-f0-9]{64}/.test(cookie) && /HttpOnly/.test(cookie),
  cookie);

const cookieHeader = cookie.split(";")[0];
res = mockResponse();
workAccess(request("GET", {}, { cookie: cookieHeader }), res);
check("valid cookie authenticates", res.payload.authenticated === true, JSON.stringify(res.payload));

const tampered = cookieHeader.replace(/\.([a-f0-9])/, (m, c) => "." + (c === "a" ? "b" : "a"));
res = mockResponse();
workAccess(request("GET", {}, { cookie: tampered }), res);
check("tampered cookie is rejected", res.payload.authenticated === false, JSON.stringify(res.payload));

res = mockResponse();
workAccess(request("POST", { action: "logout" }, { cookie: cookieHeader }), res);
check("logout clears the cookie", res.statusCode === 200 && /Max-Age=0/.test(String(res.headers["set-cookie"])), String(res.headers["set-cookie"]));

res = mockResponse();
workAccess(request("POST", { code: "MASSYNE-TEST-CODE" }, { origin: "https://evil.example", host: "studio.example.com" }), res);
check("foreign origin is refused", res.statusCode === 403, String(res.statusCode));

/* ---------- publish endpoint ---------- */
const expires = String(Math.floor(Date.now() / 1000) + 600);
const studioCookie = `massyne_studio_session=${expires}.${createHmac("sha256", process.env.MASSYNE_STUDIO_ACCESS_CODE).update(expires).digest("hex")}`;

res = mockResponse();
await publish(request("POST", { config: {} }, {}), res);
check("publish requires a Studio session", res.statusCode === 401, String(res.statusCode));

const commits = [];
globalThis.fetch = async (url, options = {}) => {
  const path = String(url).replace("https://api.github.com", "");
  const json = body => ({ ok: true, status: 200, json: async () => body });
  if (path === "/repos/massyne168/portfolio-massyne") return json({ full_name: "massyne168/portfolio-massyne" });
  if (path.startsWith("/repos/massyne168/portfolio-massyne/git/ref/heads/")) return json({ object: { sha: "parent-sha" } });
  if (path.startsWith("/repos/massyne168/portfolio-massyne/git/commits/parent-sha")) return json({ tree: { sha: "base-tree" } });
  if (path === "/repos/massyne168/portfolio-massyne/git/blobs") {
    const payload = JSON.parse(options.body || "{}");
    return json({ sha: "blob-" + payload.content.length });
  }
  if (path === "/repos/massyne168/portfolio-massyne/git/trees") return json({ sha: "new-tree" });
  if (path === "/repos/massyne168/portfolio-massyne/git/commits") {
    const payload = JSON.parse(options.body || "{}");
    commits.push(payload);
    return json({ sha: "commit-sha" });
  }
  if (path === "/repos/massyne168/portfolio-massyne/git/refs/heads/main") return json({ ok: true });
  throw new Error("Unexpected GitHub call: " + path);
};

res = mockResponse();
await publish(request("GET", {}, { cookie: studioCookie }), res);
check("GET reports GitHub connected", res.statusCode === 200 && res.payload.connected === true && res.payload.codeConfigured === true, JSON.stringify(res.payload));

res = mockResponse();
await publish(request("POST", {
  config: {
    enabled: true,
    texts: { title: "<script>alert(1)</script>", buttonLabel: "" },
    logo: { src: "javascript:alert(1)", size: 999 },
    colors: { primary: "red", accent: "#00ff00" },
    visual: { alignment: "diagonal", effect: "sparkles", titleSize: 500 },
    access: { sessionHours: 9999, maxAttempts: 1, lockoutMinutes: 0 }
  }
}, { cookie: studioCookie }), res);

check("publish succeeds for a signed-in admin", res.statusCode === 200 && res.payload.ok === true, JSON.stringify(res.payload));
check("publish created exactly one commit", commits.length === 1, String(commits.length));
const committed = res.payload.config || {};
check("hostile color falls back", committed.colors?.primary === "#C81024", committed.colors?.primary);
check("valid color is kept", committed.colors?.accent === "#00FF00", committed.colors?.accent);
check("logo protocol is stripped", committed.logo?.src === "", String(committed.logo?.src));
check("logo size is clamped", committed.logo?.size === 320, String(committed.logo?.size));
check("unknown enums fall back", committed.visual?.alignment === "center" && committed.visual?.effect === "glow", JSON.stringify(committed.visual));
check("title size is clamped", committed.visual?.titleSize === 80, String(committed.visual?.titleSize));
check("session hours are clamped", committed.access?.sessionHours === 168, String(committed.access?.sessionHours));
check("attempts are clamped to the safe minimum", committed.access?.maxAttempts === 3, String(committed.access?.maxAttempts));
check("empty button label gets the default", committed.texts?.buttonLabel === "UNLOCK WORK", String(committed.texts?.buttonLabel));
check("enabled flag is respected", committed.enabled === true, String(committed.enabled));

res = mockResponse();
await publish(request("POST", { config: {} }, { cookie: studioCookie, origin: "https://evil.example" }), res);
check("publish refuses a foreign origin", res.statusCode === 403, String(res.statusCode));

console.log(failures === 0 ? "\nAll WORK access checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
