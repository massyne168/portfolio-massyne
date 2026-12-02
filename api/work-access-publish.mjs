/* MASSYNE — publish the WORK session access configuration from Studio.
   Admin-only: every request must carry a valid Studio session cookie.
   Publishes work-access.json (public, no secrets) and work-access-config.mjs
   (the ESM twin that middleware and API functions read at build time). */

import { isStudioSessionAuthenticated } from "./studio-access.mjs";
import { getStudioBranch, assertStudioWriteAllowed } from "./_studio-branch.mjs";
import { createCommit, githubRequest, originAllowed } from "./_github-commit.mjs";
import { accessCode, isWorkAccessCodeConfigured } from "./work-access.mjs";

const REPOSITORY = "massyne168/portfolio-massyne";
const HEX = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
const FONT_STACKS = ["Space Grotesk", "Manrope", "DM Serif Display", "IBM Plex Mono", "Sora", "Syne", "Inter", "Georgia", "Arial"];

const text = (value, fallback, max = 240) => {
  const source = typeof value === "string" ? value.replace(/\r/g, "").trim() : "";
  return (source || fallback).slice(0, max);
};

const color = (value, fallback) => {
  const source = typeof value === "string" ? value.trim() : "";
  return HEX.test(source) ? source.toUpperCase() : fallback;
};

const whole = (value, fallback, min, max) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.round(parsed))) : fallback;
};

const oneOf = (value, options, fallback) => options.includes(value) ? value : fallback;

function logoSrc(value) {
  const source = typeof value === "string" ? value.trim() : "";
  if (!source) return "";
  if (/^https:\/\//i.test(source)) {
    try { return new URL(source).protocol === "https:" ? new URL(source).href : ""; }
    catch (_) { return ""; }
  }
  const path = source.replace(/^\/+/, "");
  if (!/^(images|assets)\//i.test(path)) return "";
  if (/(?:^|\/)(?:\.{1,2}|%2e%2e)(?:\/|$)/i.test(path) || /[<>"'\\\s]/.test(path)) return "";
  return path.slice(0, 500);
}

export function normalizeWorkAccess(input) {
  const source = input && typeof input === "object" && !Array.isArray(input) ? input : {};
  const sourceTexts = source.texts && typeof source.texts === "object" ? source.texts : {};
  const sourceErrors = sourceTexts.errors && typeof sourceTexts.errors === "object" ? sourceTexts.errors : {};
  const sourceLogo = source.logo && typeof source.logo === "object" ? source.logo : {};
  const sourceColors = source.colors && typeof source.colors === "object" ? source.colors : {};
  const sourceVisual = source.visual && typeof source.visual === "object" ? source.visual : {};
  const sourceAccess = source.access && typeof source.access === "object" ? source.access : {};

  return {
    schemaVersion: 1,
    enabled: source.enabled === true,
    updatedAt: new Date().toISOString(),
    texts: {
      eyebrow: text(sourceTexts.eyebrow, "PRIVATE WORK SESSION / 01", 80),
      title: text(sourceTexts.title, "Selected work,", 90),
      titleEmphasis: text(sourceTexts.titleEmphasis, "shared privately.", 90),
      subtitle: text(sourceTexts.subtitle, "Cinematic posters, identities and motion studies", 140),
      description: text(sourceTexts.description, "Enter the access code you were given to open the MASSYNE work session.", 400),
      label: text(sourceTexts.label, "Access code", 60),
      placeholder: text(sourceTexts.placeholder, "Enter private code", 60),
      buttonLabel: text(sourceTexts.buttonLabel, "UNLOCK WORK", 40),
      instructions: text(sourceTexts.instructions, "Codes are issued per review and expire with the session.", 240),
      welcome: text(sourceTexts.welcome, "Session unlocked.", 120),
      footer: text(sourceTexts.footer, "MASSYNE · PRIVATE REVIEW", 120),
      errors: {
        empty: text(sourceErrors.empty, "Enter your access code.", 140),
        invalid: text(sourceErrors.invalid, "That code did not match. Try again.", 140),
        locked: text(sourceErrors.locked, "Too many attempts. Try again later.", 140),
        network: text(sourceErrors.network, "The session could not be verified. Try again.", 140),
        unconfigured: text(sourceErrors.unconfigured, "Work session access is not configured yet.", 140)
      }
    },
    logo: {
      src: logoSrc(sourceLogo.src),
      alt: text(sourceLogo.alt, "MASSYNE", 120),
      size: whole(sourceLogo.size, 92, 24, 320),
      position: oneOf(sourceLogo.position, ["top", "inline", "bottom"], "top"),
      spacing: whole(sourceLogo.spacing, 18, 0, 80)
    },
    colors: {
      primary: color(sourceColors.primary, "#C81024"),
      secondary: color(sourceColors.secondary, "#7F011F"),
      background: color(sourceColors.background, "#050608"),
      text: color(sourceColors.text, "#F5EBD0"),
      accent: color(sourceColors.accent, "#E84D5A"),
      buttonBg: color(sourceColors.buttonBg, "#C81024"),
      buttonText: color(sourceColors.buttonText, "#FFFFFF"),
      border: color(sourceColors.border, "#FFFFFF2E"),
      hover: color(sourceColors.hover, "#E84D5A"),
      active: color(sourceColors.active, "#990011")
    },
    visual: {
      fontFamily: oneOf(sourceVisual.fontFamily, FONT_STACKS, "Space Grotesk"),
      fontSize: whole(sourceVisual.fontSize, 16, 12, 22),
      titleSize: whole(sourceVisual.titleSize, 44, 24, 80),
      fontWeight: whole(sourceVisual.fontWeight, 500, 300, 800),
      radius: whole(sourceVisual.radius, 34, 0, 64),
      buttonWidth: whole(sourceVisual.buttonWidth, 260, 120, 420),
      buttonHeight: whole(sourceVisual.buttonHeight, 56, 36, 88),
      spacing: whole(sourceVisual.spacing, 24, 0, 64),
      alignment: oneOf(sourceVisual.alignment, ["left", "center", "right"], "center"),
      effect: oneOf(sourceVisual.effect, ["glow", "grain", "none"], "glow"),
      shadow: oneOf(sourceVisual.shadow, ["soft", "hard", "none"], "soft"),
      animation: oneOf(sourceVisual.animation, ["fade", "rise", "none"], "fade"),
      layout: oneOf(sourceVisual.layout, ["card", "plain"], "card")
    },
    access: {
      entryMethod: "code",
      sessionHours: whole(sourceAccess.sessionHours, 24, 1, 168),
      maxAttempts: whole(sourceAccess.maxAttempts, 5, 3, 10),
      lockoutMinutes: whole(sourceAccess.lockoutMinutes, 15, 1, 60),
      logoutBehavior: oneOf(sourceAccess.logoutBehavior, ["manual", "session"], "manual")
    }
  };
}

function send(res, status, body) {
  return res.status(status).json(body);
}

function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  return {};
}

function buildFiles(config) {
  const json = JSON.stringify(config, null, 2) + "\n";
  const module = "/* Generated by MASSYNE Studio from work-access.json. Do not edit by hand. */\n"
    + "export const WORK_ACCESS = " + JSON.stringify(config, null, 2) + ";\n";
  return [
    { path: "work-access.json", content: json },
    { path: "work-access-config.mjs", content: module }
  ];
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return send(res, 405, { message: "Method not allowed." });
  }
  if (!isStudioSessionAuthenticated(req)) {
    return send(res, 401, { message: "Open MASSYNE Studio again to continue." });
  }
  if (!originAllowed(req)) {
    return send(res, 403, { message: "Access denied." });
  }

  const token = String(process.env.MASSYNE_STUDIO_GITHUB_TOKEN || "").trim();
  const branch = getStudioBranch();
  const base = { branch, codeConfigured: isWorkAccessCodeConfigured(), codeLength: accessCode().length };

  if (req.method === "GET") {
    let connected = false;
    let message = "Add the fine-grained GitHub token to the Vercel Production environment, then redeploy.";
    if (token) {
      try {
        const repository = await githubRequest(token, "/repos/" + REPOSITORY);
        connected = String(repository.full_name || "").toLowerCase() === REPOSITORY;
        message = connected
          ? "GitHub publishing is connected securely through Vercel."
          : "The Vercel token needs access to this repository with Contents: Read and write.";
      } catch (error) {
        message = [401, 403, 404].includes(error.status)
          ? "The Vercel GitHub token is invalid or lacks access to this repository."
          : "GitHub could not be checked right now. Try again.";
      }
    }
    return send(res, 200, { ...base, connected, message });
  }

  if (!token) {
    return send(res, 503, { message: "GitHub publishing is not configured in Vercel yet." });
  }

  const body = readBody(req);
  const config = normalizeWorkAccess(body.config);
  if (!config.texts.buttonLabel || !config.texts.title) {
    return send(res, 400, { message: "The WORK access configuration is incomplete." });
  }
  const bytes = Buffer.byteLength(JSON.stringify(config), "utf8");
  if (bytes > 200_000) {
    return send(res, 413, { message: "The WORK access configuration is too large." });
  }

  try {
    assertStudioWriteAllowed(branch);
    const commit = await createCommit(token, {
      repository: REPOSITORY,
      branch,
      files: buildFiles(config),
      message: config.enabled
        ? "Update WORK session access from MASSYNE Studio (enabled)"
        : "Update WORK session access from MASSYNE Studio (disabled)"
    });
    return send(res, 200, { ok: true, commit, config, ...base });
  } catch (error) {
    if (error.status === 409 || error.status === 422) {
      return send(res, 409, { message: `The ${branch} branch changed while publishing. Refresh Studio and try again.` });
    }
    if ([401, 403].includes(error.status)) {
      return send(res, 503, { message: "The Vercel GitHub token needs repository Contents: Read and write access." });
    }
    return send(res, 502, { message: error.message || "GitHub could not publish the WORK access settings." });
  }
}
