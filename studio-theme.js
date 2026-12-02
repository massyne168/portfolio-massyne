/* MASSYNE Studio — theme engine.
   Presets are plain token maps, so a new theme is one object in PRESETS:
   no component needs to be touched. The engine writes --st-* variables on
   <html>, and studio-theme.css bridges them onto the console tokens
   (--studio-bg, --studio-panel, --studio-paper, ...). */
(function () {
  "use strict";

  var STORAGE_KEY = "massyne-studio-theme-v1";

  /* ---------- presets ---------- */
  var PRESETS = [
    {
      id: "obsidian",
      name: "Obsidian",
      description: "Charcoal black with subtle crimson accents.",
      mode: "dark",
      swatches: ["#08090c", "#11141b", "#b0121f", "#f2f3f6"],
      dark: {
        bg: "#08090c", surface: "#0c0e13", panel: "#11141b", elevated: "#171b24", input: "#0b0d12",
        line: "rgba(255,255,255,0.08)", lineStrong: "rgba(255,255,255,0.16)",
        ink: "#f2f3f6", muted: "#9aa1b0", dim: "#656d7d",
        accent: "#b0121f", accentHover: "#d4142a", accentGlow: "rgba(176,18,31,0.42)", onAccent: "#ffffff"
      },
      light: {
        bg: "#f5f5f7", surface: "#ffffff", panel: "#fbfbfc", elevated: "#f0f1f3", input: "#ffffff",
        line: "rgba(0,0,0,0.10)", lineStrong: "rgba(0,0,0,0.18)",
        ink: "#16171a", muted: "#5c6270", dim: "#8b91a0",
        accent: "#990011", accentHover: "#b80015", accentGlow: "rgba(153,0,17,0.18)", onAccent: "#ffffff"
      }
    },
    {
      id: "editorial",
      name: "Editorial",
      description: "Warm ivory, beige and elegant serif typography.",
      mode: "light",
      swatches: ["#f7f2e8", "#fffdf8", "#a4552b", "#2b2118"],
      light: {
        bg: "#f7f2e8", surface: "#fffdf8", panel: "#fffaf0", elevated: "#fff4e4", input: "#fffdf7",
        line: "rgba(60,45,25,0.14)", lineStrong: "rgba(60,45,25,0.26)",
        ink: "#2b2118", muted: "#7a6a58", dim: "#a49484",
        accent: "#a4552b", accentHover: "#8c4520", accentGlow: "rgba(164,85,43,0.22)", onAccent: "#fffdf8"
      },
      dark: {
        bg: "#17130f", surface: "#1d1813", panel: "#241d17", elevated: "#2c241b", input: "#191410",
        line: "rgba(255,235,200,0.12)", lineStrong: "rgba(255,235,200,0.22)",
        ink: "#f6eede", muted: "#b7a891", dim: "#8b7c68",
        accent: "#d59a5b", accentHover: "#e8ae6c", accentGlow: "rgba(213,154,91,0.32)", onAccent: "#1d1813"
      }
    },
    {
      id: "midnight",
      name: "Midnight",
      description: "Deep navy with electric blue accents.",
      mode: "dark",
      swatches: ["#060b18", "#0e1830", "#2f7bff", "#eaf1ff"],
      dark: {
        bg: "#060b18", surface: "#0a1224", panel: "#0e1830", elevated: "#13203d", input: "#081020",
        line: "rgba(120,170,255,0.14)", lineStrong: "rgba(120,170,255,0.26)",
        ink: "#eaf1ff", muted: "#93a6c8", dim: "#64769a",
        accent: "#2f7bff", accentHover: "#4a90ff", accentGlow: "rgba(47,123,255,0.42)", onAccent: "#ffffff"
      },
      light: {
        bg: "#f4f7fd", surface: "#ffffff", panel: "#f7faff", elevated: "#eaf1fc", input: "#ffffff",
        line: "rgba(10,30,70,0.12)", lineStrong: "rgba(10,30,70,0.22)",
        ink: "#0d1a30", muted: "#5a6c88", dim: "#8b9ab2",
        accent: "#1f5fd6", accentHover: "#2f7bff", accentGlow: "rgba(31,95,214,0.20)", onAccent: "#ffffff"
      }
    },
    {
      id: "monochrome",
      name: "Monochrome",
      description: "Pure black, white and grey. Zero color noise.",
      mode: "dark",
      swatches: ["#050505", "#121212", "#e5e5e5", "#f5f5f5"],
      dark: {
        bg: "#050505", surface: "#0b0b0b", panel: "#121212", elevated: "#1a1a1a", input: "#0a0a0a",
        line: "rgba(255,255,255,0.10)", lineStrong: "rgba(255,255,255,0.20)",
        ink: "#f5f5f5", muted: "#a3a3a3", dim: "#6f6f6f",
        accent: "#e5e5e5", accentHover: "#ffffff", accentGlow: "rgba(255,255,255,0.18)", onAccent: "#0a0a0a"
      },
      light: {
        bg: "#f7f7f7", surface: "#ffffff", panel: "#fcfcfc", elevated: "#eeeeee", input: "#ffffff",
        line: "rgba(0,0,0,0.12)", lineStrong: "rgba(0,0,0,0.22)",
        ink: "#0a0a0a", muted: "#5f5f5f", dim: "#8f8f8f",
        accent: "#111111", accentHover: "#000000", accentGlow: "rgba(0,0,0,0.16)", onAccent: "#ffffff"
      }
    }
  ];

  var TYPE_PAIRS = [
    { id: "signature", name: "Signature", note: "Syne / Manrope", display: '"Syne", "Space Grotesk", sans-serif', body: '"Manrope", sans-serif' },
    { id: "editorial", name: "Editorial", note: "DM Serif Display / Manrope", display: '"DM Serif Display", Georgia, serif', body: '"Manrope", sans-serif' },
    { id: "technical", name: "Technical", note: "Space Grotesk / Manrope", display: '"Space Grotesk", sans-serif', body: '"Manrope", sans-serif' },
    { id: "geometric", name: "Geometric", note: "Sora / Manrope", display: '"Sora", sans-serif', body: '"Manrope", sans-serif' },
    { id: "mono", name: "Console", note: "IBM Plex Mono / Manrope", display: '"IBM Plex Mono", monospace', body: '"Manrope", sans-serif' }
  ];

  var DENSITIES = ["compact", "comfortable", "spacious"];
  var MODES = ["preset", "light", "dark"];

  var DEFAULTS = {
    presetId: "obsidian",
    mode: "preset",
    accent: "",
    type: "signature",
    fontSize: 13,
    density: "comfortable",
    radius: 12,
    motion: "smooth"
  };

  /* ---------- color helpers ---------- */
  function parseHex(value) {
    var hex = String(value || "").trim().replace(/^#/, "");
    if (hex.length === 3) hex = hex.split("").map(function (c) { return c + c; }).join("");
    if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
    return {
      r: parseInt(hex.slice(0, 2), 16),
      g: parseInt(hex.slice(2, 4), 16),
      b: parseInt(hex.slice(4, 6), 16)
    };
  }

  function toHex(rgb) {
    var part = function (n) { return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0"); };
    return "#" + part(rgb.r) + part(rgb.g) + part(rgb.b);
  }

  function mix(a, b, amount) {
    return toHex({
      r: a.r + (b.r - a.r) * amount,
      g: a.g + (b.g - a.g) * amount,
      b: a.b + (b.b - a.b) * amount
    });
  }

  function rgba(hex, alpha) {
    var rgb = parseHex(hex);
    if (!rgb) return "transparent";
    return "rgba(" + rgb.r + "," + rgb.g + "," + rgb.b + "," + alpha + ")";
  }

  function luminance(hex) {
    var rgb = parseHex(hex);
    if (!rgb) return 0;
    var channel = function (value) {
      var v = value / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
  }

  function contrastText(hex) {
    return luminance(hex) > 0.45 ? "#0a0a0a" : "#ffffff";
  }

  /* ---------- settings ---------- */
  function sanitize(input) {
    var source = input && typeof input === "object" ? input : {};
    var presetId = PRESETS.some(function (p) { return p.id === source.presetId; }) ? source.presetId : DEFAULTS.presetId;
    var type = TYPE_PAIRS.some(function (p) { return p.id === source.type; }) ? source.type : DEFAULTS.type;
    var fontSize = Number(source.fontSize);
    var radius = Number(source.radius);
    return {
      presetId: presetId,
      mode: MODES.indexOf(source.mode) === -1 ? DEFAULTS.mode : source.mode,
      accent: parseHex(source.accent) ? toHex(parseHex(source.accent)).toUpperCase() : "",
      type: type,
      fontSize: Number.isFinite(fontSize) ? Math.min(16, Math.max(12, Math.round(fontSize))) : DEFAULTS.fontSize,
      density: DENSITIES.indexOf(source.density) === -1 ? DEFAULTS.density : source.density,
      radius: Number.isFinite(radius) ? Math.min(24, Math.max(0, Math.round(radius))) : DEFAULTS.radius,
      motion: source.motion === "reduced" ? "reduced" : "smooth"
    };
  }

  function presetFor(id) {
    return PRESETS.filter(function (p) { return p.id === id; })[0] || PRESETS[0];
  }

  /* Resolves settings into the concrete token map used by the CSS bridge. */
  function resolve(settings) {
    var next = sanitize(settings);
    var preset = presetFor(next.presetId);
    var mode = next.mode === "preset" ? preset.mode : next.mode;
    var tokens = Object.assign({}, preset[mode] || preset.dark);
    tokens.mode = mode;
    tokens.preset = preset;
    if (next.accent) {
      var accent = next.accent;
      var base = parseHex(accent);
      var pole = mode === "dark" ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
      tokens.accent = accent;
      tokens.accentHover = mix(base, pole, 0.14);
      tokens.accentGlow = rgba(accent, mode === "dark" ? 0.42 : 0.22);
      tokens.onAccent = contrastText(accent);
    }
    tokens.typePair = TYPE_PAIRS.filter(function (pair) { return pair.id === next.type; })[0] || TYPE_PAIRS[0];
    tokens.settings = next;
    return tokens;
  }

  function read() {
    try {
      var stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (stored && typeof stored === "object") return sanitize(stored);
    } catch (_) { /* corrupted or blocked storage */ }
    return Object.assign({}, DEFAULTS);
  }

  function write(settings) {
    var next = sanitize(settings);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch (_) { /* ignore */ }
    return next;
  }

  /* ---------- apply ---------- */
  /* Every token as a CSS custom property, so the same map can paint the whole
     console (document root) or a scoped live preview element. */
  function vars(settings) {
    var next = sanitize(settings);
    var tokens = resolve(next);
    return {
      tokens: tokens,
      settings: next,
      map: {
        "--st-bg": tokens.bg,
        "--st-surface": tokens.surface,
        "--st-panel": tokens.panel,
        "--st-elevated": tokens.elevated,
        "--st-input": tokens.input,
        "--st-line": tokens.line,
        "--st-line-strong": tokens.lineStrong,
        "--st-ink": tokens.ink,
        "--st-muted": tokens.muted,
        "--st-dim": tokens.dim,
        "--st-accent": tokens.accent,
        "--st-accent-hover": tokens.accentHover,
        "--st-accent-glow": tokens.accentGlow,
        "--st-on-accent": tokens.onAccent,
        "--st-font-display": tokens.typePair.display,
        "--st-font-body": tokens.typePair.body,
        "--st-font-size": next.fontSize + "px",
        "--st-radius": next.radius + "px",
        "--st-radius-sm": Math.round(next.radius * 0.45) + "px",
        "--st-radius-lg": Math.round(next.radius * 1.35) + "px",
        "--st-space": next.density === "compact" ? "0.84" : next.density === "spacious" ? "1.16" : "1",
        "--st-base-scale": next.density === "compact" ? "0.94" : next.density === "spacious" ? "1.05" : "1"
      }
    };
  }

  function paint(element, settings) {
    var resolved = vars(settings);
    Object.keys(resolved.map).forEach(function (name) {
      element.style.setProperty(name, resolved.map[name]);
    });
    return resolved;
  }

  function apply(settings, options) {
    var next = sanitize(settings);
    var tokens = resolve(next);
    var root = document.documentElement;

    paint(root, next);

    root.setAttribute("data-studio-theme", next.presetId);
    root.setAttribute("data-studio-mode", tokens.mode);
    root.setAttribute("data-studio-density", next.density);
    root.setAttribute("data-studio-motion", next.motion);
    root.setAttribute("data-studio-type", next.type);
    root.setAttribute("data-theme", tokens.mode);

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", tokens.bg);

    if (!options || options.persist !== false) write(next);
    if (typeof options?.onChange === "function") options.onChange(next, tokens);
    return { settings: next, tokens: tokens };
  }

  function reset(options) {
    try { localStorage.removeItem(STORAGE_KEY); } catch (_) { /* ignore */ }
    return apply(DEFAULTS, options);
  }

  window.MASSYNE_STUDIO_THEME = {
    storageKey: STORAGE_KEY,
    presets: PRESETS,
    typePairs: TYPE_PAIRS,
    densities: DENSITIES,
    modes: MODES,
    defaults: function () { return Object.assign({}, DEFAULTS); },
    sanitize: sanitize,
    resolve: resolve,
    read: read,
    write: write,
    vars: vars,
    paint: paint,
    apply: apply,
    reset: reset,
    helpers: { parseHex: parseHex, toHex: toHex, mix: mix, rgba: rgba, contrastText: contrastText }
  };

  /* Apply immediately so the console never flashes the wrong theme. */
  apply(read(), { persist: false });
})();
