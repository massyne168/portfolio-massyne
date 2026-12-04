#!/usr/bin/env node
/* Static regression guards for the responsive and configuration fixes.
   These assert the rules that fixed M-01, M-02, M-04, M-05, M-06, M-08 and
   H-03 so a later stylesheet edit cannot quietly reintroduce them.
   Run: node tooling/responsive-check.mjs */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(join(root, name), "utf8");
const readDeclarations = (name) => read(name).replace(/\/\*[\s\S]*?\*\//g, "");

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

/* Returns the body of the last `@media (...)` block whose condition matches. */
function mediaBlock(css, condition) {
  const escaped = condition.replace(/[.*+?^${}()|[\]\\]/g, "\\const start = css.lastIndexOf("@media " + condition);");
  const matches = [...css.matchAll(new RegExp("@media\\s*" + escaped, "g"))];
  const start = matches.length ? matches[matches.length - 1].index : -1;
  if (start === -1) return "";
  const open = css.indexOf("{", start);
  if (open === -1) return "";
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  return "";
}

console.log("M-01 · motion previews stay blank-safe");
const motionCss = readDeclarations("motion-projects.css");
const previewRule = motionCss.slice(
  motionCss.indexOf("#motion .motion-project-preview {"),
  motionCss.indexOf("#motion .motion-project-index")
);
check("preview is hidden until it has a frame", /opacity:\s*0/.test(previewRule));
check("preview never paints an opaque black plate", !/background:\s*#09090c/.test(previewRule));
check("a visible preview is opt-in", /\.is-previewing \.motion-project-preview\s*\{[^}]*opacity:\s*1/.test(motionCss));
const motionJs = read("motion-projects.js");
check("video frames reveal the preview", /loadeddata/.test(motionJs) && /revealPreview\(/.test(motionJs));
check("image frames reveal the preview", /naturalWidth/.test(motionJs));

console.log("M-02 · no missing stylesheet");
const index = read("index.html");
check("lab-entry.css is no longer requested", !index.includes("lab-entry.css"));

console.log("M-04 · carousel controls fit a padded panel");
const curatedCss = readDeclarations("curated-3d.css");
const controlsRule = curatedCss.slice(
  curatedCss.indexOf(".carousel-controls {"),
  curatedCss.indexOf(".carousel-kicker {")
);
check("controls use the parent width", /width:\s*100%/.test(controlsRule));
check("controls keep a 1040px cap", /max-width:\s*1040px/.test(controlsRule));
check("controls no longer use 94vw", !/94vw/.test(controlsRule));

console.log("M-05 · archive keeps two columns at 320px");
const archiveCss = readDeclarations("style.css");
const narrow = mediaBlock(archiveCss, "(max-width:350px)");
check("the 350px archive rule exists", narrow.length > 0);
check("archive keeps two columns at 320px", /\.archive-grid\s*\{[^}]*columns:\s*2\b/.test(narrow));

console.log("M-06 · live-edit button clears the bottom nav");
const editorJs = read("site-visual-editor.js");
const fabBlock = editorJs.slice(editorJs.indexOf("#massyne-ve-fab{"), editorJs.indexOf("#massyne-ve-bar{"));
check("desktop placement is unchanged", /bottom:20px;left:20px/.test(fabBlock));
check("mobile placement is lifted above the nav", /@media \(max-width:820px\)\{#massyne-ve-fab\{bottom:calc\(88px/.test(editorJs));

console.log("M-08 · OBSIDIAN stays outside the maintenance gate");
const maintenance = read("maintenance.js");
check("the page prefix is admin", /"\/obsidian"/.test(maintenance));
check("the chat route prefix is admin", /"\/api\/obsidian-"/.test(maintenance));

console.log("H-03 · Studio target branch configuration");
const envExample = read(".env.example");
check("the template targets main", /MASSYNE_STUDIO_GITHUB_BRANCH=main/.test(envExample));
check("no feature branch remains in the template", !envExample.includes("feat/r2-performance-optimization"));
for (const doc of ["R2_SETUP.md", "README.md"]) {
  check(doc + " no longer points Studio at the feature branch", !read(doc).includes("feat/r2-performance-optimization"));
}

console.log("\n" + (total - failures) + "/" + total + " checks passed");
if (failures > 0) {
  process.exitCode = 1;
}
