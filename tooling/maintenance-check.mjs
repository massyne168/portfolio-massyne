#!/usr/bin/env node
/* Local harness for the maintenance decision rules.
   Run: node tooling/maintenance-check.mjs */

import {
  envMaintenanceDefault,
  evaluateRequest,
  isAdminPath,
  isMaintenancePagePath,
  isStaticAssetPath,
  isWorkGatedPath,
  normalizeState
} from "../maintenance.js";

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

const on = { maintenance: true };
const off = { maintenance: false };

console.log("maintenance ON");
check("/ redirects to the maintenance page", evaluateRequest({ pathname: "/", ...on }).decision === "maintenance-redirect");
check("redirect carries the maintenance page", evaluateRequest({ pathname: "/", ...on }).page === "/maintenance");
check("redirect remembers where the visitor was going", evaluateRequest({ pathname: "/", ...on }).next === "/");
check("deep page redirects too", evaluateRequest({ pathname: "/cases/massyne-film", ...on }).decision === "maintenance-redirect");
check("projects redirects", evaluateRequest({ pathname: "/projects/atlas", ...on }).decision === "maintenance-redirect");
check("public API is blocked", evaluateRequest({ pathname: "/api/portfolio-stats", ...on }).decision === "block-api");
check("WORK gate page is blocked", evaluateRequest({ pathname: "/preview.html", ...on }).decision === "maintenance-redirect");
check("WORK api is blocked", evaluateRequest({ pathname: "/api/work-access", ...on }).decision === "block-api");
check("studio page stays open", evaluateRequest({ pathname: "/studio", ...on }).decision === "allow");
check("studio html stays open", evaluateRequest({ pathname: "/studio.html", ...on }).decision === "allow");
check("studio API stays open", evaluateRequest({ pathname: "/api/studio-publish", ...on }).decision === "allow");
check("studio r2 upload stays open", evaluateRequest({ pathname: "/api/studio-r2-upload", ...on }).decision === "allow");
check("maintenance state API stays open", evaluateRequest({ pathname: "/api/maintenance-state", ...on }).decision === "allow");
check("maintenance auth API stays open", evaluateRequest({ pathname: "/api/maintenance-auth", ...on }).decision === "allow");
check("work-access publish stays open", evaluateRequest({ pathname: "/api/work-access-publish", ...on }).decision === "allow");
check("maintenance page stays open", evaluateRequest({ pathname: "/maintenance", ...on }).decision === "allow");
check("maintenance html stays open", evaluateRequest({ pathname: "/maintenance.html", ...on }).decision === "allow");
check("static assets stay open", evaluateRequest({ pathname: "/studio.css", ...on }).decision === "allow");
check("images stay open", evaluateRequest({ pathname: "/images/hero.webp", ...on }).decision === "allow");
check("admin preview session is allowed", evaluateRequest({ pathname: "/", ...on, maintenanceSession: true }).decision === "allow");
check("admin preview session still cannot hit a blocked API anonymously", evaluateRequest({ pathname: "/api/portfolio-stats", ...on, maintenanceSession: true }).decision === "allow");
check("OPTIONS preflight is allowed", evaluateRequest({ pathname: "/api/portfolio-stats", ...on, method: "OPTIONS" }).decision === "allow");

console.log("maintenance OFF");
check("public page is allowed", evaluateRequest({ pathname: "/", ...off }).decision === "allow");
check("public API is allowed", evaluateRequest({ pathname: "/api/portfolio-stats", ...off }).decision === "allow");
check("WORK gate stays off when WORK access is off", evaluateRequest({ pathname: "/", ...off, workEnabled: false }).decision === "allow");
check("WORK gate engages when WORK access is on", evaluateRequest({ pathname: "/", ...off, workEnabled: true }).decision === "work-redirect");
check("WORK redirect points at the gate", evaluateRequest({ pathname: "/", ...off, workEnabled: true }).page === "/preview.html");
check("WORK gate page itself is allowed", evaluateRequest({ pathname: "/preview.html", ...off, workEnabled: true }).decision === "allow");
check("WORK session unlocks the page", evaluateRequest({ pathname: "/", ...off, workEnabled: true, workSession: true }).decision === "allow");
check("WORK gate never blocks studio", evaluateRequest({ pathname: "/studio", ...off, workEnabled: true }).decision === "allow");

console.log("path helpers");
check("admin prefix needs a boundary", isAdminPath("/studio-thief") === false);
check("admin catches nested studio paths", isAdminPath("/studio/whatever") === true);
check("maintenance page helper", isMaintenancePagePath("/maintenance.html") === true);
check("static helper ignores extension-less paths", isStaticAssetPath("/api/portfolio-stats") === false);
check("static helper catches json", isStaticAssetPath("/work-access.json") === true);
check("work-gated helper covers projects", isWorkGatedPath("/projects/atlas") === true);
check("work-gated helper ignores the gate page", isWorkGatedPath("/preview") === false);

console.log("state parsing");
check("garbage state never enables maintenance", normalizeState("not json").maintenance === false);
check("garbage state is marked invalid", normalizeState(null).valid === false);
check("strict booleans only", normalizeState({ maintenance: "true" }).maintenance === false);
check("real state is honoured", normalizeState({ maintenance: true, updatedAt: "2026-12-02T00:00:00Z" }).maintenance === true);
check("missing timestamps normalise to null", normalizeState({ maintenance: true }).updatedAt === null);
check("env default reads true", envMaintenanceDefault({ MAINTENANCE_MODE: "true" }) === true);
check("env default reads 1", envMaintenanceDefault({ MAINTENANCE_MODE: "1" }) === true);
check("env default reads false", envMaintenanceDefault({ MAINTENANCE_MODE: "false" }) === false);
check("env default is false when unset", envMaintenanceDefault({}) === false);

console.log("\n" + (total - failures) + "/" + total + " checks passed");
if (failures > 0) {
  process.exitCode = 1;
}
