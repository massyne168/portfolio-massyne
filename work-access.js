/* MASSYNE — WORK session access gate runtime.
   Loads the Studio-published work-access.json, paints the gate with it, and
   exposes the same renderer to Studio so its live preview cannot drift from
   the real thing. Access itself is enforced server-side (/api/work-access). */
(function () {
  "use strict";

  var DEFAULTS = {
    schemaVersion: 1,
    enabled: false,
    texts: {
      eyebrow: "PRIVATE WORK SESSION / 01",
      title: "Selected work,",
      titleEmphasis: "shared privately.",
      subtitle: "Cinematic posters, identities and motion studies",
      description: "Enter the access code you were given to open the MASSYNE work session.",
      label: "Access code",
      placeholder: "Enter private code",
      buttonLabel: "UNLOCK WORK",
      instructions: "Codes are issued per review and expire with the session.",
      welcome: "Session unlocked.",
      footer: "MASSYNE · PRIVATE REVIEW",
      errors: {
        empty: "Enter your access code.",
        invalid: "That code did not match. Try again.",
        locked: "Too many attempts. Try again later.",
        network: "The session could not be verified. Try again.",
        unconfigured: "Work session access is not configured yet."
      }
    },
    logo: { src: "", alt: "MASSYNE", size: 92, position: "top", spacing: 18 },
    colors: {
      primary: "#C81024", secondary: "#7F011F", background: "#050608", text: "#F5EBD0",
      accent: "#E84D5A", buttonBg: "#C81024", buttonText: "#FFFFFF", border: "#FFFFFF2E",
      hover: "#E84D5A", active: "#990011"
    },
    visual: {
      fontFamily: "Space Grotesk", fontSize: 16, titleSize: 44, fontWeight: 500, radius: 34,
      buttonWidth: 260, buttonHeight: 56, spacing: 24, alignment: "center",
      effect: "glow", shadow: "soft", animation: "fade", layout: "card"
    },
    access: { entryMethod: "code", sessionHours: 24, maxAttempts: 5, lockoutMinutes: 15, logoutBehavior: "manual" }
  };

  var HEX = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;

  function str(value, fallback, max) {
    var text = typeof value === "string" ? value.trim() : "";
    return (text || fallback).slice(0, max || 240);
  }

  function pick(value, options, fallback) {
    return options.indexOf(value) === -1 ? fallback : value;
  }

  function num(value, fallback, min, max) {
    var parsed = Number(value);
    return isFinite(parsed) ? Math.min(max, Math.max(min, Math.round(parsed))) : fallback;
  }

  function hex(value, fallback) {
    return typeof value === "string" && HEX.test(value.trim()) ? value.trim().toUpperCase() : fallback;
  }

  function safeLogoSrc(value) {
    var source = typeof value === "string" ? value.trim() : "";
    if (!source) return "";
    if (/^https:\/\//i.test(source)) return source;
    var path = source.replace(/^\/+/, "");
    if (!/^(images|assets)\//i.test(path) || /[<>"'\\\s]/.test(path)) return "";
    return path;
  }

  function normalize(input) {
    var source = input && typeof input === "object" ? input : {};
    var texts = source.texts || {};
    var errors = texts.errors || {};
    var logo = source.logo || {};
    var colors = source.colors || {};
    var visual = source.visual || {};
    var access = source.access || {};
    return {
      schemaVersion: 1,
      enabled: source.enabled === true,
      texts: {
        eyebrow: str(texts.eyebrow, DEFAULTS.texts.eyebrow, 80),
        title: str(texts.title, DEFAULTS.texts.title, 90),
        titleEmphasis: str(texts.titleEmphasis, DEFAULTS.texts.titleEmphasis, 90),
        subtitle: str(texts.subtitle, DEFAULTS.texts.subtitle, 140),
        description: str(texts.description, DEFAULTS.texts.description, 400),
        label: str(texts.label, DEFAULTS.texts.label, 60),
        placeholder: str(texts.placeholder, DEFAULTS.texts.placeholder, 60),
        buttonLabel: str(texts.buttonLabel, DEFAULTS.texts.buttonLabel, 40),
        instructions: str(texts.instructions, DEFAULTS.texts.instructions, 240),
        welcome: str(texts.welcome, DEFAULTS.texts.welcome, 120),
        footer: str(texts.footer, DEFAULTS.texts.footer, 120),
        errors: {
          empty: str(errors.empty, DEFAULTS.texts.errors.empty, 140),
          invalid: str(errors.invalid, DEFAULTS.texts.errors.invalid, 140),
          locked: str(errors.locked, DEFAULTS.texts.errors.locked, 140),
          network: str(errors.network, DEFAULTS.texts.errors.network, 140),
          unconfigured: str(errors.unconfigured, DEFAULTS.texts.errors.unconfigured, 140)
        }
      },
      logo: {
        src: safeLogoSrc(logo.src),
        alt: str(logo.alt, "MASSYNE", 120),
        size: num(logo.size, 92, 24, 320),
        position: pick(logo.position, ["top", "inline", "bottom"], "top"),
        spacing: num(logo.spacing, 18, 0, 80)
      },
      colors: {
        primary: hex(colors.primary, DEFAULTS.colors.primary),
        secondary: hex(colors.secondary, DEFAULTS.colors.secondary),
        background: hex(colors.background, DEFAULTS.colors.background),
        text: hex(colors.text, DEFAULTS.colors.text),
        accent: hex(colors.accent, DEFAULTS.colors.accent),
        buttonBg: hex(colors.buttonBg, DEFAULTS.colors.buttonBg),
        buttonText: hex(colors.buttonText, DEFAULTS.colors.buttonText),
        border: hex(colors.border, DEFAULTS.colors.border),
        hover: hex(colors.hover, DEFAULTS.colors.hover),
        active: hex(colors.active, DEFAULTS.colors.active)
      },
      visual: {
        fontFamily: pick(visual.fontFamily, ["Space Grotesk", "Manrope", "DM Serif Display", "IBM Plex Mono", "Sora", "Syne", "Inter", "Georgia", "Arial"], "Space Grotesk"),
        fontSize: num(visual.fontSize, 16, 12, 22),
        titleSize: num(visual.titleSize, 44, 24, 80),
        fontWeight: num(visual.fontWeight, 500, 300, 800),
        radius: num(visual.radius, 34, 0, 64),
        buttonWidth: num(visual.buttonWidth, 260, 120, 420),
        buttonHeight: num(visual.buttonHeight, 56, 36, 88),
        spacing: num(visual.spacing, 24, 0, 64),
        alignment: pick(visual.alignment, ["left", "center", "right"], "center"),
        effect: pick(visual.effect, ["glow", "grain", "none"], "glow"),
        shadow: pick(visual.shadow, ["soft", "hard", "none"], "soft"),
        animation: pick(visual.animation, ["fade", "rise", "none"], "fade"),
        layout: pick(visual.layout, ["card", "plain"], "card")
      },
      access: {
        entryMethod: "code",
        sessionHours: num(access.sessionHours, 24, 1, 168),
        maxAttempts: num(access.maxAttempts, 5, 3, 10),
        lockoutMinutes: num(access.lockoutMinutes, 15, 1, 60),
        logoutBehavior: pick(access.logoutBehavior, ["manual", "session"], "manual")
      }
    };
  }

  function shadowValue(config) {
    var c = config.colors;
    var glow = "0 0 85px " + c.secondary + "42";
    if (config.visual.shadow === "none") return "none";
    if (config.visual.shadow === "hard") return "10px 10px 0 " + c.primary;
    return "0 28px 80px rgba(0, 0, 0, 0.68), " + glow;
  }

  /* Applies the configuration to any element (document root or a preview frame). */
  function applyTheme(config, target) {
    var root = target || document.documentElement;
    var set = function (name, value) { root.style.setProperty(name, value); };
    set("--wa-primary", config.colors.primary);
    set("--wa-secondary", config.colors.secondary);
    set("--wa-bg", config.colors.background);
    set("--wa-text", config.colors.text);
    set("--wa-accent", config.colors.accent);
    set("--wa-button-bg", config.colors.buttonBg);
    set("--wa-button-text", config.colors.buttonText);
    set("--wa-border", config.colors.border);
    set("--wa-hover", config.colors.hover);
    set("--wa-active", config.colors.active);
    set("--wa-font-family", '"' + config.visual.fontFamily + '"');
    set("--wa-font-size", config.visual.fontSize + "px");
    set("--wa-title-size", config.visual.titleSize + "px");
    set("--wa-font-weight", String(config.visual.fontWeight));
    set("--wa-radius", config.visual.radius + "px");
    set("--wa-button-width", config.visual.buttonWidth + "px");
    set("--wa-button-height", config.visual.buttonHeight + "px");
    set("--wa-spacing", config.visual.spacing + "px");
    set("--wa-logo-size", config.logo.size + "px");
    set("--wa-logo-spacing", config.logo.spacing + "px");
    set("--wa-align", config.visual.alignment);
    set("--wa-shadow", shadowValue(config));
    return root;
  }

  function paint(root, config, options) {
    var scope = root || document;
    var texts = config.texts;
    var map = {
      eyebrow: texts.eyebrow,
      title: texts.title,
      titleEmphasis: texts.titleEmphasis,
      description: texts.description,
      instructions: texts.instructions,
      label: texts.label,
      footer: texts.footer
    };
    Object.keys(map).forEach(function (key) {
      var nodes = scope.querySelectorAll('[data-wa-text="' + key + '"]');
      for (var i = 0; i < nodes.length; i++) nodes[i].textContent = map[key];
    });

    var logo = scope.querySelector("[data-wa-logo-img]");
    if (logo) {
      if (config.logo.src) {
        logo.src = config.logo.src;
        logo.alt = config.logo.alt;
        logo.hidden = false;
      } else if (options && options.keepDefaultLogo) {
        logo.alt = config.logo.alt;
      } else {
        logo.removeAttribute("src");
        logo.hidden = true;
      }
    }

    var input = scope.querySelector("[data-wa-input], #password");
    if (input) {
      input.setAttribute("placeholder", texts.placeholder);
      input.setAttribute("aria-label", texts.label);
    }
  }

  function applyStateAttributes(container, config) {
    container.dataset.waAlign = config.visual.alignment;
    container.dataset.waEffect = config.visual.effect;
    container.dataset.waShadow = config.visual.shadow;
    container.dataset.waAnimation = config.visual.animation;
    container.dataset.waLayout = config.visual.layout;
    container.dataset.waLogo = config.logo.position;
  }

  function gateMarkup(config) {
    var logo = config.logo.src
      ? '<img class="wa-logo" data-wa-logo-img src="' + config.logo.src + '" alt="' + config.logo.alt + '">'
      : '<img class="wa-logo" data-wa-logo-img alt="' + config.logo.alt + '" hidden>';
    return '' +
      '<div class="glass-card">' +
        '<div class="logo-wrap">' + logo + '</div>' +
        '<div class="status-badge"><span class="status-dot" aria-hidden="true"></span>' +
          '<span data-wa-text="eyebrow"></span></div>' +
        '<h1 class="headline"><span data-wa-text="title"></span><em data-wa-text="titleEmphasis"></em></h1>' +
        '<p class="wa-description" data-wa-text="description"></p>' +
        '<div class="auth-form">' +
          '<label class="wa-label" data-wa-text="label"></label>' +
          '<div class="input-wrapper"><input class="pass-input" type="password" data-wa-input readonly></div>' +
          '<div class="wa-preview-button"></div>' +
        '</div>' +
        '<p class="wa-instructions" data-wa-text="instructions"></p>' +
        '<footer class="footer-note"><span data-wa-text="footer"></span></footer>' +
      '</div>';
  }

  /* Builds the same card inside a Studio preview frame. */
  function renderPreview(container, inputConfig) {
    if (!container) return null;
    var config = normalize(inputConfig);
    container.classList.add("wa-preview");
    container.innerHTML = gateMarkup(config);
    applyTheme(config, container);
    applyStateAttributes(container, config);
    paint(container, config, { keepDefaultLogo: false });
    var button = container.querySelector(".wa-preview-button");
    if (button) {
      button.className = "wa-preview-button shatter-fallback";
      button.textContent = config.texts.buttonLabel;
      button.style.cssText = [
        "display:flex", "align-items:center", "justify-content:center",
        "width:min(100%,var(--wa-button-width))", "height:var(--wa-button-height)",
        "border-radius:999px", "font-family:'JetBrains Mono',monospace",
        "font-size:0.72rem", "letter-spacing:0.2em", "font-weight:700",
        "color:var(--wa-button-text)", "border:1px solid var(--wa-border)",
        "background:radial-gradient(120% 140% at 50% 0%, color-mix(in srgb, var(--wa-button-bg) 82%, #fff), var(--wa-button-bg) 62%, var(--wa-active))",
        "box-shadow:0 0 28px color-mix(in srgb, var(--wa-button-bg) 45%, transparent)"
      ].join(";");
    }
    return config;
  }

  /* ---------- Real gate page ---------- */
  function onGate() {
    var card = document.getElementById("glassCard");
    if (!card) return;

    var url = new URL(location.href);
    var logoutRequested = url.searchParams.get("logout") === "1";
    var body = document.body;

    fetch("work-access.json?v=" + Date.now(), { cache: "no-store" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (raw) {
        var config = normalize(raw || DEFAULTS);
        window.MASSYNE_WORK_ACCESS_CONFIG = config;
        window.__waMessages = {
          buttonLabel: config.texts.buttonLabel,
          empty: config.texts.errors.empty,
          invalid: config.texts.errors.invalid,
          locked: config.texts.errors.locked,
          network: config.texts.errors.network,
          unconfigured: config.texts.errors.unconfigured,
          disabled: "Work session access is currently turned off in Studio."
        };
        body.classList.add("wa-gate");
        applyTheme(config, document.documentElement);
        applyStateAttributes(body, config);
        paint(document, config, { keepDefaultLogo: !config.logo.src });
        if (typeof window.__waSetButtonLabel === "function") {
          window.__waSetButtonLabel(config.texts.buttonLabel);
        }
        document.title = config.texts.title.replace(/,\s*$/, "") + " — MASSYNE";
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute("content", config.colors.background);
        var status = document.getElementById("waStatus");
        if (status && !config.enabled) {
          status.hidden = false;
          status.textContent = "The private work session is open to everyone right now.";
        }
      })
      .catch(function () {
        window.__waMessages = window.__waMessages || {};
      });

    function textsReady() {
      return normalize(window.MASSYNE_WORK_ACCESS_CONFIG || DEFAULTS);
    }

    var logoutButton = document.getElementById("waLogout");
    if (logoutButton) {
      logoutButton.addEventListener("click", function () {
        logoutButton.disabled = true;
        fetch("/api/work-access", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "logout" })
        }).catch(function () { /* clearing is best effort; reload still re-checks the server */ })
          .then(function () { location.replace("preview.html"); });
      });
    }

    if (logoutRequested) {
      fetch("/api/work-access", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" })
      }).catch(function () { /* ignore */ })
        .then(function () { location.replace("preview.html"); });
      return;
    }

    fetch("/api/work-access", { cache: "no-store", credentials: "same-origin" })
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (data) {
        if (!data || !data.authenticated) return;
        var status = document.getElementById("waStatus");
        if (status) {
          status.hidden = false;
          status.textContent = textsReady().texts.welcome;
        }
        if (logoutButton) logoutButton.hidden = false;
      })
      .catch(function () { /* the gate stays usable; the POST will report problems */ });

    document.addEventListener("wa:config", function (event) {
      paint(document, normalize(event.detail), { keepDefaultLogo: true });
    });
  }

  window.MASSYNE_WORK_ACCESS = {
    normalize: normalize,
    applyTheme: applyTheme,
    paint: paint,
    gateMarkup: gateMarkup,
    renderPreview: renderPreview,
    defaults: function () { return JSON.parse(JSON.stringify(DEFAULTS)); }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onGate, { once: true });
  } else {
    onGate();
  }
})();
