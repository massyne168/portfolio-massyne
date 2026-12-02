/* Verifies the edge middleware gate for the WORK session.
   Run: node tooling/work-access-gate-check.mjs */

import { createHmac } from "node:crypto";

process.env.MASSYNE_WORK_ACCESS_CODE = "MASSYNE-TEST-CODE";
delete process.env.MAINTENANCE_MODE;

const { default: middleware } = await import("../middleware.js");
const { WORK_ACCESS } = await import("../work-access-config.mjs");

let failures = 0;
const check = (name, ok, detail) => {
  if (ok) console.log("PASS  " + name);
  else { failures += 1; console.log("FAIL  " + name + (detail ? "  → " + detail : "")); }
};

const sign = (expires, code) => createHmac("sha256", code).update(expires).digest("hex");
const future = String(Math.floor(Date.now() / 1000) + 3600);
const past = String(Math.floor(Date.now() / 1000) - 60);

async function run(url, cookie) {
  const request = new Request(url, { headers: cookie ? { cookie } : {} });
  const response = await middleware(request);
  return {
    next: response.headers.get("x-middleware-next") === "1",
    status: response.status,
    location: response.headers.get("location") || "",
    cache: response.headers.get("cache-control") || ""
  };
}

WORK_ACCESS.enabled = false;
let result = await run("https://massyne.example/");
check("disabled config passes every request through", result.next === true && result.status === 200, JSON.stringify(result));

WORK_ACCESS.enabled = true;
result = await run("https://massyne.example/");
check("enabled config redirects anonymous visitors", result.status === 307, JSON.stringify(result));
check("redirect targets the gate and remembers the page",
  result.location.includes("/preview.html") && result.location.includes("next=%2F"), result.location);
check("redirect is not cacheable", /no-store/.test(result.cache), result.cache);

result = await run("https://massyne.example/projects/atlas", "");
check("project pages are gated too", result.status === 307 && result.location.includes("next=%2Fprojects%2Fatlas"), result.location);

const goodCookie = `massyne_work_session=${future}.${sign(future, "MASSYNE-TEST-CODE")}`;
result = await run("https://massyne.example/", goodCookie);
check("a valid signed cookie unlocks the site", result.next === true && result.status === 200, JSON.stringify(result));

result = await run("https://massyne.example/", `massyne_work_session=${future}.${sign(future, "OTHER-CODE")}`);
check("a cookie signed with another code is rejected", result.status === 307, JSON.stringify(result));

result = await run("https://massyne.example/", `massyne_work_session=${past}.${sign(past, "MASSYNE-TEST-CODE")}`);
check("an expired cookie is rejected", result.status === 307, JSON.stringify(result));

result = await run("https://massyne.example/", "massyne_maintenance_session=" + future + "." + sign(future, "MASSYNE-TEST-CODE"));
check("a maintenance cookie cannot unlock the WORK gate", result.status === 307, JSON.stringify(result));

process.env.MASSYNE_WORK_ACCESS_CODE = "";
result = await run("https://massyne.example/", goodCookie);
check("without a configured code the gate fails closed", result.status === 307, JSON.stringify(result));

console.log(failures === 0 ? "\nAll gate checks passed." : `\n${failures} gate check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
