/* MASSYNE Studio — WORK session access manager.
   Self-contained console page: it reads the published work-access.json,
   keeps a local draft, renders the live preview with the same renderer the
   real gate uses, and publishes through /api/work-access-publish. */
(function () {
  "use strict";

  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const toast = message => {
    if (typeof window.MASSYNE_STUDIO_TOAST === "function") window.MASSYNE_STUDIO_TOAST(message);
    else window.dispatchEvent(new CustomEvent("studio-toast", { detail: message }));
  };

  let studioRoot = null;

  const WORK_ACCESS_DRAFT_KEY = "massyne-studio-work-access-draft-v1";
  const WORK_ACCESS_SECTIONS = [
    { id: "overview", label: "Overview", icon: "◎" },
    { id: "activation", label: "Activation", icon: "⏻" },
    { id: "text", label: "Text editor", icon: "T" },
    { id: "logo", label: "Logo & branding", icon: "◈" },
    { id: "colors", label: "Colors & appearance", icon: "◉" },
    { id: "access", label: "Access settings", icon: "⚿" },
    { id: "preview", label: "Preview", icon: "▣" },
    { id: "publish", label: "Save & publish", icon: "⤒" }
  ];
  const WORK_ACCESS_TEXT_FIELDS = [
    ["texts.eyebrow", "Status badge", "input"],
    ["texts.title", "Main title", "input"],
    ["texts.titleEmphasis", "Title second line", "input"],
    ["texts.subtitle", "Subtitle", "input"],
    ["texts.description", "Description", "textarea"],
    ["texts.label", "Field label", "input"],
    ["texts.placeholder", "Field placeholder", "input"],
    ["texts.buttonLabel", "Entry button text", "input"],
    ["texts.instructions", "Access instructions", "textarea"],
    ["texts.welcome", "Welcome message", "input"],
    ["texts.footer", "Footer text", "input"],
    ["texts.errors.empty", "Error · empty code", "input"],
    ["texts.errors.invalid", "Error · wrong code", "input"],
    ["texts.errors.locked", "Error · too many attempts", "input"],
    ["texts.errors.network", "Error · verification failed", "input"],
    ["texts.errors.unconfigured", "Error · code not configured", "input"]
  ];
  const WORK_ACCESS_COLOR_FIELDS = [
    ["primary", "Primary"], ["secondary", "Secondary"], ["background", "Background"],
    ["text", "Text"], ["accent", "Accent"], ["buttonBg", "Button background"],
    ["buttonText", "Button text"], ["border", "Border"], ["hover", "Hover state"],
    ["active", "Active state"]
  ];
  const WORK_ACCESS_LOGO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
  const WORK_ACCESS_LOGO_MAX_BYTES = 512 * 1024;
  const WORK_ACCESS_DEVICES = [
    { id: "desktop", label: "Desktop", width: 720 },
    { id: "tablet", label: "Tablet", width: 600 },
    { id: "mobile", label: "Mobile", width: 360 }
  ];

  let waState = null;

  const waClone = value => JSON.parse(JSON.stringify(value));
  const waDefaults = () => (window.MASSYNE_WORK_ACCESS ? window.MASSYNE_WORK_ACCESS.defaults() : {
    schemaVersion: 1, enabled: false,
    texts: { eyebrow: "", title: "", titleEmphasis: "", subtitle: "", description: "", label: "", placeholder: "", buttonLabel: "", instructions: "", welcome: "", footer: "", errors: {} },
    logo: { src: "", alt: "MASSYNE", size: 92, position: "top", spacing: 18 },
    colors: { primary: "#C81024", secondary: "#7F011F", background: "#050608", text: "#F5EBD0", accent: "#E84D5A", buttonBg: "#C81024", buttonText: "#FFFFFF", border: "#FFFFFF2E", hover: "#E84D5A", active: "#990011" },
    visual: { fontFamily: "Space Grotesk", fontSize: 16, titleSize: 44, fontWeight: 500, radius: 34, buttonWidth: 260, buttonHeight: 56, spacing: 24, alignment: "center", effect: "glow", shadow: "soft", animation: "fade", layout: "card" },
    access: { entryMethod: "code", sessionHours: 24, maxAttempts: 5, lockoutMinutes: 15, logoutBehavior: "manual" }
  });

  function waGet(path) {
    return path.split(".").reduce((acc, key) => (acc && typeof acc === "object" ? acc[key] : undefined), waState.config);
  }

  function waSet(path, value) {
    const keys = path.split(".");
    let target = waState.config;
    for (let i = 0; i < keys.length - 1; i += 1) {
      if (!target[keys[i]] || typeof target[keys[i]] !== "object") target[keys[i]] = {};
      target = target[keys[i]];
    }
    target[keys[keys.length - 1]] = value;
    waTouch();
  }

  function waTouch() {
    waState.dirty = true;
    try { localStorage.setItem(WORK_ACCESS_DRAFT_KEY, JSON.stringify(waState.config)); } catch (_) { /* storage can be full */ }
    document.querySelectorAll("[data-wa-dirty]").forEach(node => {
      node.textContent = "Unpublished draft";
      node.dataset.state = "draft";
    });
    document.querySelectorAll("[data-wa-mirror]" ).forEach(node => {
      const path = node.dataset.waMirror;
      const value = waGet(path);
      if (node.tagName === "INPUT" || node.tagName === "TEXTAREA") {
        if (document.activeElement !== node) node.value = value == null ? "" : value;
      } else {
        node.textContent = value == null ? "" : String(value);
      }
    });
    syncWorkAccessPreview();
  }

  async function loadWorkAccess(force) {
    if (waState && !force) return;
    waState = {
      config: waDefaults(),
      published: null,
      dirty: false,
      section: waState?.section || "overview",
      device: waState?.device || "desktop",
      status: null,
      ready: false,
      publishing: false,
      message: ""
    };
    if (studioRoot) renderWorkAccess();

    const [published, status] = await Promise.all([
      fetch("work-access.json?v=" + Date.now(), { cache: "no-store" })
        .then(response => (response.ok ? response.json() : null))
        .catch(() => null),
      fetch("/api/work-access-publish", { cache: "no-store", credentials: "same-origin" })
        .then(async response => ({ ok: response.ok, body: await response.json().catch(() => ({})) }))
        .catch(() => ({ ok: false, body: {} }))
    ]);

    const normalizer = window.MASSYNE_WORK_ACCESS?.normalize;
    const base = normalizer ? normalizer(published || waDefaults()) : (published || waDefaults());
    waState.published = base;
    waState.status = status.body && typeof status.body === "object" ? status.body : null;
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(WORK_ACCESS_DRAFT_KEY) || "null"); } catch (_) { draft = null; }
    if (draft && typeof draft === "object") {
      waState.config = normalizer ? normalizer(draft) : draft;
      waState.dirty = JSON.stringify(waState.config) !== JSON.stringify(base);
    } else {
      waState.config = waClone(base);
      waState.dirty = false;
    }
    waState.ready = true;
    if (studioRoot) renderWorkAccess();
  }

  function waStatusLine() {
    if (!waState) return "";
    if (!waState.ready) return "Loading the published WORK access configuration…";
    return waState.dirty ? "You have unpublished changes." : "Everything matches the published configuration.";
  }

  function waEnabledLabel() {
    return waState?.config?.enabled ? "Active" : "Inactive";
  }

  function waActionBar(variant = "hero") {
    const busy = waState?.publishing;
    return `<div class="wa-actions ${variant}">
      <button type="button" class="button button-quiet" data-action="wa-save-draft">Save draft</button>
      <button type="button" class="button button-quiet" data-action="wa-preview">Preview changes</button>
      <button type="button" class="button button-primary" data-action="wa-publish" ${busy ? "disabled" : ""}>${busy ? "Publishing…" : "Publish changes"}</button>
      <button type="button" class="button button-quiet" data-action="wa-discard">Discard changes</button>
    </div>`;
  }

  function renderWorkAccess() {
    if (!waState) {
      studioRoot.innerHTML = `<section class="wa-manager wa-loading">
        <div class="wa-panel"><p class="wa-muted">Loading WORK session access settings…</p></div>
      </section>`;
      loadWorkAccess();
      return;
    }
    const config = waState.config;
    studioRoot.innerHTML = `
      <section class="wa-manager" aria-label="Work session access manager">
        <header class="wa-hero">
          <div class="wa-hero-copy">
            <p class="wa-kicker">WORK Access Manager</p>
            <h2 class="wa-heading">Control the private work session</h2>
            <p class="wa-muted">Activate the entry gate, brand it, and publish it without touching code. Access is enforced server-side by <code>middleware.js</code> and <code>/api/work-access</code>.</p>
            <p class="wa-status-line" data-wa-status-line>${esc(waStatusLine())}</p>
          </div>
          <div class="wa-hero-side">
            <span class="wa-pill ${config.enabled ? "is-on" : "is-off"}" aria-live="polite">${waEnabledLabel()}</span>
            <span class="wa-pill" data-wa-dirty data-state="${waState.dirty ? "draft" : "clean"}">${waState.dirty ? "Unpublished draft" : "Published"}</span>
            <button type="button" class="wa-switch ${config.enabled ? "is-on" : ""}" role="switch" aria-checked="${config.enabled}" data-action="wa-toggle">
              <span class="wa-switch-track"><span class="wa-switch-thumb"></span></span>
              <span class="wa-switch-text">${config.enabled ? "WORK access ON" : "WORK access OFF"}</span>
            </button>
          </div>
        </header>
        ${waActionBar()}
        <nav class="wa-tabs" role="tablist" aria-label="WORK access sections">
          ${WORK_ACCESS_SECTIONS.map(section => `<button type="button" role="tab" class="wa-tab ${waState.section === section.id ? "is-active" : ""}" aria-selected="${waState.section === section.id}" data-action="wa-section" data-section="${section.id}"><span class="wa-tab-icon" aria-hidden="true">${section.icon}</span>${esc(section.label)}</button>`).join("")}
        </nav>
        <div class="wa-body">
          <div class="wa-panel">${workAccessSectionMarkup()}</div>
          <aside class="wa-side">${workAccessPreviewPanel()}</aside>
        </div>
      </section>`;
    syncWorkAccessPreview();
  }

  function workAccessSectionMarkup() {
    const config = waState.config;
    if (waState.section === "activation") {
      return `<div class="wa-block">
        <h3 class="wa-block-title">Master activation</h3>
        <p class="wa-muted">This single switch decides whether the work session is gated for visitors.</p>
        <div class="wa-toggle-card ${config.enabled ? "is-on" : ""}">
          <div>
            <strong>${config.enabled ? "WORK session access is ACTIVE" : "WORK session access is INACTIVE"}</strong>
            <p class="wa-muted">${config.enabled
              ? "Visitors must enter the access code before any page loads. The gate uses your published branding."
              : "The gate is off: the portfolio is public again. Nothing is deleted, every setting below is kept."}</p>
          </div>
          <button type="button" class="wa-switch ${config.enabled ? "is-on" : ""}" role="switch" aria-checked="${config.enabled}" data-action="wa-toggle">
            <span class="wa-switch-track"><span class="wa-switch-thumb"></span></span>
            <span class="wa-switch-text">${config.enabled ? "ON" : "OFF"}</span>
          </button>
        </div>
        <div class="wa-columns">
          <div class="wa-note"><h4>When ON</h4><ul>
            <li>The entry screen becomes the only way in.</li>
            <li>Every matched page is redirected by the server until the session code is verified.</li>
            <li>Your texts, logo, colors and animations are applied exactly as previewed.</li>
          </ul></div>
          <div class="wa-note"><h4>When OFF</h4><ul>
            <li>The entry screen stops being enforced; the portfolio is public.</li>
            <li>Your configuration, draft and logo stay saved.</li>
            <li>Switching back on restores everything instantly after publishing.</li>
          </ul></div>
        </div>
        <p class="wa-hint">Activation is part of the published configuration, so it goes live with the next Publish.</p>
      </div>`;
    }

    if (waState.section === "text") {
      return `<div class="wa-block">
        <h3 class="wa-block-title">Text editor</h3>
        <p class="wa-muted">Every string the entry screen displays. The preview updates as you type.</p>
        <div class="wa-fields">
          ${WORK_ACCESS_TEXT_FIELDS.map(([path, label, kind]) => {
            const value = waGet(path) ?? "";
            const id = "wa-" + path.replace(/\./g, "-");
            return `<div class="wa-field ${kind === "textarea" ? "wide" : ""}">
              <label for="${id}">${esc(label)}</label>
              ${kind === "textarea"
                ? `<textarea id="${id}" rows="2" data-wa-text-field="${path}">${esc(value)}</textarea>`
                : `<input id="${id}" type="text" value="${esc(value)}" data-wa-text-field="${path}">`}
            </div>`;
          }).join("")}
        </div>
      </div>`;
    }

    if (waState.section === "logo") {
      const logo = config.logo;
      return `<div class="wa-block">
        <h3 class="wa-block-title">Logo &amp; branding</h3>
        <p class="wa-muted">Upload a PNG, WEBP or SVG (up to 512 KB), or point to a file already in the project.</p>
        <div class="wa-logo-row">
          <div class="wa-logo-thumb">${logo.src ? `<img src="${esc(logo.src)}" alt="${esc(logo.alt)}">` : `<span class="wa-muted">No logo — the card name is used</span>`}</div>
          <div class="wa-logo-fields">
            <div class="wa-field wide"><label for="wa-logo-src">Logo source</label>
              <input id="wa-logo-src" type="text" value="${esc(logo.src)}" placeholder="images/logo.webp or https://…" data-wa-logo-src>
            </div>
            <div class="wa-field wide"><label for="wa-logo-file">Replace logo</label>
              <input id="wa-logo-file" type="file" accept="image/png,image/webp,image/jpeg,image/svg+xml" data-wa-logo-file>
              <small class="wa-hint">PNG, WEBP, JPEG or SVG · max 512 KB</small>
            </div>
            <div class="wa-field"><label for="wa-logo-alt">Alt text</label>
              <input id="wa-logo-alt" type="text" value="${esc(logo.alt)}" data-wa-field="logo.alt">
            </div>
            <button type="button" class="button button-quiet" data-action="wa-logo-remove">Remove logo</button>
          </div>
        </div>
        <div class="wa-fields">
          ${waRangeField("Logo size", "logo.size", logo.size, 24, 320, "px")}
          ${waRangeField("Logo spacing", "logo.spacing", logo.spacing, 0, 80, "px")}
          <div class="wa-field"><label for="wa-logo-position">Logo position</label>
            <select id="wa-logo-position" data-wa-field="logo.position">
              ${["top", "inline", "bottom"].map(option => `<option value="${option}" ${logo.position === option ? "selected" : ""}>${option[0].toUpperCase() + option.slice(1)}</option>`).join("")}
            </select>
          </div>
        </div>
      </div>`;
    }

    if (waState.section === "colors") {
      const visual = config.visual;
      return `<div class="wa-block">
        <h3 class="wa-block-title">Colors</h3>
        <p class="wa-muted">Pick a color or paste a HEX value. Every field accepts 6 or 8 digit HEX.</p>
        <div class="wa-color-grid">
          ${WORK_ACCESS_COLOR_FIELDS.map(([key, label]) => {
            const value = config.colors[key];
            const hexValue = /^#[0-9a-f]{6}$/i.test(value) ? value : value.slice(0, 7);
            return `<div class="wa-color-field">
              <span class="wa-color-swatch" style="background:${esc(value)}"></span>
              <div>
                <label for="wa-color-${key}">${esc(label)}</label>
                <div class="wa-color-inputs">
                  <input id="wa-color-${key}" type="color" value="${esc(hexValue)}" data-wa-color="${key}">
                  <input type="text" value="${esc(value)}" maxlength="9" spellcheck="false" data-wa-hex="${key}" aria-label="${esc(label)} HEX">
                </div>
              </div>
            </div>`;
          }).join("")}
        </div>
        <h3 class="wa-block-title">Appearance &amp; typography</h3>
        <div class="wa-fields">
          <div class="wa-field"><label for="wa-font">Font family</label>
            <select id="wa-font" data-wa-field="visual.fontFamily">
              ${["Space Grotesk", "Manrope", "DM Serif Display", "IBM Plex Mono", "Sora", "Syne", "Inter", "Georgia", "Arial"].map(option => `<option value="${option}" ${visual.fontFamily === option ? "selected" : ""}>${option}</option>`).join("")}
            </select>
          </div>
          ${waSelectField("Alignment", "visual.alignment", visual.alignment, ["left", "center", "right"])}
          ${waSelectField("Background effect", "visual.effect", visual.effect, ["glow", "grain", "none"])}
          ${waSelectField("Shadow", "visual.shadow", visual.shadow, ["soft", "hard", "none"])}
          ${waSelectField("Animation", "visual.animation", visual.animation, ["fade", "rise", "none"])}
          ${waSelectField("Layout", "visual.layout", visual.layout, ["card", "plain"])}
          ${waRangeField("Body font size", "visual.fontSize", visual.fontSize, 12, 22, "px")}
          ${waRangeField("Title size", "visual.titleSize", visual.titleSize, 24, 80, "px")}
          ${waRangeField("Title weight", "visual.fontWeight", visual.fontWeight, 300, 800, "")}
          ${waRangeField("Corner radius", "visual.radius", visual.radius, 0, 64, "px")}
          ${waRangeField("Button width", "visual.buttonWidth", visual.buttonWidth, 120, 420, "px")}
          ${waRangeField("Button height", "visual.buttonHeight", visual.buttonHeight, 36, 88, "px")}
          ${waRangeField("Spacing", "visual.spacing", visual.spacing, 0, 64, "px")}
        </div>
      </div>`;
    }

    if (waState.section === "access") {
      const access = config.access;
      const status = waState.status || {};
      return `<div class="wa-block">
        <h3 class="wa-block-title">Access settings</h3>
        <p class="wa-muted">Session rules are enforced by the server endpoint — never by the browser alone.</p>
        <div class="wa-fields">
          <div class="wa-field"><label for="wa-entry-method">Entry method</label>
            <select id="wa-entry-method" disabled><option>Access code (server verified)</option></select>
            <small class="wa-hint">The only method this site supports. Codes are checked in <code>/api/work-access</code>.</small>
          </div>
          ${waNumberField("Session expiration (hours)", "access.sessionHours", access.sessionHours, 1, 168)}
          ${waNumberField("Max attempts before lockout", "access.maxAttempts", access.maxAttempts, 3, 10)}
          ${waNumberField("Lockout duration (minutes)", "access.lockoutMinutes", access.lockoutMinutes, 1, 60)}
          ${waSelectField("Logout behavior", "access.logoutBehavior", access.logoutBehavior, ["manual", "session"])}
        </div>
        <div class="wa-note ${status.codeConfigured ? "is-ok" : "is-warn"}">
          <h4>Access code</h4>
          <p>${status.codeConfigured
            ? `A code is configured in Vercel (<code>MASSYNE_WORK_ACCESS_CODE</code>, ${Number(status.codeLength) || 0} characters). It is never sent to the browser and never stored in this repository.`
            : "No code is configured yet. Add <code>MASSYNE_WORK_ACCESS_CODE</code> (at least 4 characters) to the Vercel Production environment, then redeploy."}</p>
          <p class="wa-muted">To rotate the code, change that variable in Vercel. Sessions signed with the old code stop working immediately.</p>
        </div>
        <p class="wa-hint">Messages visitors see for wrong codes, lockouts and outages live in the <button type="button" class="wa-link" data-action="wa-section" data-section="text">Text editor</button>.</p>
      </div>`;
    }

    if (waState.section === "preview") {
      return `<div class="wa-block">
        <h3 class="wa-block-title">Preview</h3>
        <p class="wa-muted">This is the real gate markup and CSS, rendered with your unpublished draft.</p>
        ${waDeviceSwitcher()}
        <div class="wa-preview-stage" id="waPreviewStage"></div>
        <p class="wa-hint">Nothing here touches the public site until you press Publish changes.</p>
      </div>`;
    }

    if (waState.section === "publish") {
      const status = waState.status || {};
      return `<div class="wa-block">
        <h3 class="wa-block-title">Save &amp; publish</h3>
        <p class="wa-muted">Drafts stay on this device. Publishing commits the configuration to the repository, which redeploys the site.</p>
        <div class="wa-facts">
          ${waFact("Access", config.enabled ? "Active" : "Inactive")}
          ${waFact("Draft", waState.dirty ? "Unpublished changes" : "No changes")}
          ${waFact("GitHub publishing", status.connected ? "Connected" : "Not connected")}
          ${waFact("Branch", status.branch || "main")}
          ${waFact("Access code", status.codeConfigured ? "Configured in Vercel" : "Missing")}
        </div>
        ${status.message ? `<p class="wa-note ${status.connected ? "is-ok" : "is-warn"}">${esc(status.message)}</p>` : ""}
        ${waState.message ? `<p class="wa-note ${waState.messageOk === false ? "is-warn" : "is-ok"}">${esc(waState.message)}</p>` : ""}
        ${waActionBar("publish")}
        <div class="wa-columns">
          <div class="wa-note"><h4>Save draft</h4><p>Keeps your edits in this browser so a refresh or restart never loses them.</p></div>
          <div class="wa-note"><h4>Publish changes</h4><p>Commits <code>work-access.json</code> and <code>work-access-config.mjs</code> with your Studio session, then Vercel redeploys.</p></div>
          <div class="wa-note"><h4>Discard changes</h4><p>Restores the last published configuration. Your draft file is cleared.</p></div>
        </div>
      </div>`;
    }

    const status = waState.status || {};
    return `<div class="wa-block">
      <h3 class="wa-block-title">Overview</h3>
      <p class="wa-muted">The WORK session entry gate, fully managed from here: activation, branding, access rules, and publishing.</p>
      <div class="wa-facts">
        ${waFact("Entry gate", config.enabled ? "Active" : "Inactive")}
        ${waFact("Entry method", "Access code")}
        ${waFact("Session length", config.access.sessionHours + " h")}
        ${waFact("Access code", status.codeConfigured ? "Configured" : "Missing")}
        ${waFact("Draft", waState.dirty ? "Unpublished" : "In sync")}
        ${waFact("Enforced by", "middleware.js")}
      </div>
      <div class="wa-toggle-card ${config.enabled ? "is-on" : ""}">
        <div>
          <strong>Master switch</strong>
          <p class="wa-muted">${config.enabled ? "New visitors meet the gate before any page loads." : "The portfolio is public. Your gate settings are preserved."}</p>
        </div>
        <button type="button" class="wa-switch ${config.enabled ? "is-on" : ""}" role="switch" aria-checked="${config.enabled}" data-action="wa-toggle">
          <span class="wa-switch-track"><span class="wa-switch-thumb"></span></span>
          <span class="wa-switch-text">${config.enabled ? "ON" : "OFF"}</span>
        </button>
      </div>
      <div class="wa-checklist">
        ${[["activation", "Activate or deactivate the gate"], ["text", "Write every message"], ["logo", "Upload and place the logo"], ["colors", "Tune colors, type and motion"], ["access", "Set session and lockout rules"], ["publish", "Publish to the live site"]].map(([id, label]) => `<button type="button" class="wa-check" data-action="wa-section" data-section="${id}"><span aria-hidden="true">→</span>${label}</button>`).join("")}
      </div>
    </div>`;
  }

  function waFact(label, value) {
    return `<div class="wa-fact"><span>${esc(label)}</span><strong>${esc(String(value))}</strong></div>`;
  }

  function waRangeField(label, path, value, min, max, unit) {
    const id = "wa-" + path.replace(/\./g, "-");
    return `<div class="wa-field"><label for="${id}">${esc(label)} <output data-wa-output="${path}">${value}${unit}</output></label>
      <input id="${id}" type="range" min="${min}" max="${max}" step="1" value="${value}" data-wa-range="${path}" data-unit="${unit}">
    </div>`;
  }

  function waNumberField(label, path, value, min, max) {
    const id = "wa-" + path.replace(/\./g, "-");
    return `<div class="wa-field"><label for="${id}">${esc(label)}</label>
      <input id="${id}" type="number" min="${min}" max="${max}" step="1" value="${value}" data-wa-number="${path}">
    </div>`;
  }

  function waSelectField(label, path, value, options) {
    const id = "wa-" + path.replace(/\./g, "-");
    return `<div class="wa-field"><label for="${id}">${esc(label)}</label>
      <select id="${id}" data-wa-field="${path}">
        ${options.map(option => `<option value="${option}" ${value === option ? "selected" : ""}>${option[0].toUpperCase() + option.slice(1)}</option>`).join("")}
      </select>
    </div>`;
  }

  function waDeviceSwitcher() {
    return `<div class="wa-devices" role="group" aria-label="Preview size">
      ${WORK_ACCESS_DEVICES.map(device => `<button type="button" class="wa-device ${waState.device === device.id ? "is-active" : ""}" data-action="wa-device" data-device="${device.id}">${device.label}</button>`).join("")}
    </div>`;
  }

  function workAccessPreviewPanel() {
    return `<div class="wa-side-head">
      <h3 class="wa-block-title">Live preview</h3>
      ${waDeviceSwitcher()}
    </div>
    <div class="wa-preview-stage" id="waPreviewStage"></div>
    <p class="wa-hint">Same markup and CSS as <code>preview.html</code>. Draft only.</p>`;
  }

  function syncWorkAccessPreview() {
    if (!waState) return;
    const stages = document.querySelectorAll("#waPreviewStage");
    if (!stages.length) return;
    const device = WORK_ACCESS_DEVICES.find(item => item.id === waState.device) || WORK_ACCESS_DEVICES[0];
    stages.forEach(stage => {
      stage.style.setProperty("--wa-frame-width", device.width + "px");
      stage.dataset.device = device.id;
      stage.classList.add("wa-preview");
      if (window.MASSYNE_WORK_ACCESS) {
        window.MASSYNE_WORK_ACCESS.renderPreview(stage, waState.config);
      }
      stage.classList.add("wa-preview");
    });
  }

  async function waSaveDraft() {
    try {
      localStorage.setItem(WORK_ACCESS_DRAFT_KEY, JSON.stringify(waState.config));
      waState.message = "Draft saved on this device.";
      waState.messageOk = true;
      toast("Draft saved locally. Publish when you are ready.");
    } catch (_) {
      toast("This browser could not store the draft.");
    }
    renderWorkAccess();
  }

  function waDiscard() {
    try { localStorage.removeItem(WORK_ACCESS_DRAFT_KEY); } catch (_) { /* ignore */ }
    waState.config = waClone(waState.published || waDefaults());
    waState.dirty = false;
    waState.message = "Draft discarded. Showing the published configuration.";
    waState.messageOk = true;
    toast("Changes discarded.");
    renderWorkAccess();
  }

  async function waPublish() {
    if (waState.publishing) return;
    waState.publishing = true;
    renderWorkAccess();
    try {
      const response = await fetch("/api/work-access-publish", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: waState.config })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || "Publishing failed.");
      const normalizer = window.MASSYNE_WORK_ACCESS?.normalize;
      waState.published = normalizer ? normalizer(result.config || waState.config) : (result.config || waState.config);
      waState.config = waClone(waState.published);
      waState.dirty = false;
      try { localStorage.removeItem(WORK_ACCESS_DRAFT_KEY); } catch (_) { /* ignore */ }
      waState.message = "Published. Vercel is redeploying with the new WORK access settings.";
      waState.messageOk = true;
      toast("WORK access published. The site is redeploying.");
    } catch (error) {
      waState.message = error.message || "Publishing failed.";
      waState.messageOk = false;
      toast(waState.message);
    } finally {
      waState.publishing = false;
      renderWorkAccess();
    }
  }

  async function waUploadLogo(file) {
    if (!file) return;
    if (!WORK_ACCESS_LOGO_TYPES.includes(file.type)) {
      toast("Use a PNG, WEBP, JPEG or SVG logo.");
      return;
    }
    if (file.size > WORK_ACCESS_LOGO_MAX_BYTES) {
      toast("Keep the logo under 512 KB.");
      return;
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("That file could not be read."));
      reader.readAsDataURL(file);
    }).catch(() => "");
    if (!dataUrl) {
      toast("That file could not be read.");
      return;
    }
    waSet("logo.src", dataUrl);
    waSet("logo.alt", waGet("logo.alt") || file.name.replace(/\.[a-z0-9]+$/i, ""));
    toast("Logo updated in the draft. Publish to apply it.");
  }

  function handleWorkAccessAction(button) {
    const action = button.dataset.action;
    if (action === "wa-section") {
      waState.section = button.dataset.section || "overview";
      renderWorkAccess();
      return true;
    }
    if (action === "wa-device") {
      waState.device = button.dataset.device || "desktop";
      renderWorkAccess();
      return true;
    }
    if (action === "wa-toggle") {
      waSet("enabled", waGet("enabled") !== true);
      renderWorkAccess();
      toast(waGet("enabled") ? "WORK access switched on in your draft." : "WORK access switched off in your draft.");
      return true;
    }
    if (action === "wa-save-draft") { waSaveDraft(); return true; }
    if (action === "wa-discard") { waDiscard(); return true; }
    if (action === "wa-publish") { waPublish(); return true; }
    if (action === "wa-preview") {
      waState.section = "preview";
      renderWorkAccess();
      return true;
    }
    if (action === "wa-logo-remove") {
      waSet("logo.src", "");
      renderWorkAccess();
      toast("Logo removed from the draft.");
      return true;
    }
    return false;
  }

  function handleWorkAccessInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return false;
    if (target.dataset.waTextField) {
      waSet(target.dataset.waTextField, target.value);
      return true;
    }
    if (target.dataset.waField) {
      waSet(target.dataset.waField, target.value);
      return true;
    }
    if (target.dataset.waColor) {
      waSet("colors." + target.dataset.waColor, String(target.value).toUpperCase());
      const hex = document.querySelector(`[data-wa-hex="${target.dataset.waColor}"]`);
      if (hex) hex.value = String(target.value).toUpperCase();
      return true;
    }
    if (target.dataset.waHex) {
      const value = String(target.value).trim();
      if (!/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value)) return true;
      waSet("colors." + target.dataset.waHex, value.toUpperCase());
      return true;
    }
    if (target.dataset.waRange) {
      waSet(target.dataset.waRange, Number(target.value));
      const output = document.querySelector(`[data-wa-output="${target.dataset.waRange}"]`);
      if (output) output.textContent = target.value + (target.dataset.unit || "");
      return true;
    }
    if (target.dataset.waNumber) {
      waSet(target.dataset.waNumber, Number(target.value));
      return true;
    }
    if (target.dataset.waLogoFile) {
      waUploadLogo(target.files?.[0]);
      return true;
    }
    if (target.dataset.waLogoSrc) {
      waSet("logo.src", String(target.value).trim());
      return true;
    }
    return false;
  }

  window.MASSYNE_WORK_ACCESS_STUDIO = {
    render(root) {
      if (!root) return;
      studioRoot = root;
      renderWorkAccess();
    },
    action(button) {
      return waState ? handleWorkAccessAction(button) === true : false;
    },
    input(event) {
      return waState ? handleWorkAccessInput(event) === true : false;
    },
    state() {
      return waState;
    }
  };
})();
