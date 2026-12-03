/* MASSYNE Studio — Studio Theme section (Settings → Appearance → Studio Theme).
   Presets are read from MASSYNE_STUDIO_THEME.presets, so adding a theme is one
   object in studio-theme.js and nothing here changes. */
(function () {
  "use strict";

  var engine = window.MASSYNE_STUDIO_THEME;
  if (!engine) return;

  var esc = function (value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  };

  var draft = engine.read();
  var panel = null;
  var applyTimer = 0;

  function presetName(id) {
    var found = engine.presets.filter(function (p) { return p.id === id; })[0];
    return found ? found.name : id;
  }

  function previewMarkup() {
    return '' +
      '<div class="st-preview-body">' +
        '<aside class="st-preview-rail">' +
          '<div class="st-preview-brand">MASSYNE</div>' +
          '<nav class="st-preview-nav">' +
            '<span class="is-active">Overview</span>' +
            '<span>Curated works</span>' +
            '<span>Archive</span>' +
            '<span>Appearance</span>' +
          '</nav>' +
        '</aside>' +
        '<div class="st-preview-main">' +
          '<p class="st-preview-eyebrow">Studio preview</p>' +
          '<h4 class="st-preview-title">Theme applied to every component</h4>' +
          '<div class="st-preview-cards">' +
            '<div class="st-preview-card"><span>Works</span><b>24</b></div>' +
            '<div class="st-preview-card"><span>Archive</span><b>112</b></div>' +
            '<div class="st-preview-card"><span>Drafts</span><b>03</b></div>' +
          '</div>' +
          '<div class="st-preview-row"><span>Atlas — Poster series</span><span class="st-preview-badge">Live</span></div>' +
          '<div class="st-preview-row"><span>Noir — Identity</span><span class="st-preview-badge">Draft</span></div>' +
          '<div class="st-preview-actions">' +
            '<button type="button" class="st-preview-button">Publish</button>' +
            '<span class="st-preview-ghost">Preview</span>' +
            '<span class="st-preview-input">Search projects…</span>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function presetsMarkup() {
    return engine.presets.map(function (preset) {
      var tokens = preset[draft.mode === "preset" ? preset.mode : draft.mode] || preset.dark;
      return '' +
        '<button type="button" class="st-preset' + (draft.presetId === preset.id ? " is-active" : "") + '" data-st-preset="' + preset.id + '" aria-pressed="' + (draft.presetId === preset.id) + '">' +
          '<div class="st-mini" style="--st-bg:' + tokens.bg + ';--st-surface:' + tokens.surface + ';--st-panel:' + tokens.panel + ';--st-line:' + tokens.line + ';--st-line-strong:' + tokens.lineStrong + ';--st-accent:' + tokens.accent + ';--st-accent-hover:' + tokens.accentHover + ';">' +
            '<div class="st-mini-rail"><span class="st-mini-line is-accent"></span><span class="st-mini-line"></span><span class="st-mini-line"></span><span class="st-mini-line"></span></div>' +
            '<div class="st-mini-main"><span class="st-mini-card"></span><span class="st-mini-card"></span><span class="st-mini-cta"></span></div>' +
          '</div>' +
          '<div class="st-preset-top"><span class="st-preset-name">' + esc(preset.name) + '</span><span class="st-preset-mode">' + esc(preset.mode) + '</span></div>' +
          '<p class="st-preset-desc">' + esc(preset.description) + '</p>' +
          '<div class="st-swatches">' + preset.swatches.map(function (swatch) {
            return '<span class="st-swatch" style="background:' + esc(swatch) + '"></span>';
          }).join("") + '</div>' +
        '</button>';
    }).join("");
  }

  function segmented(attribute, value, options, label) {
    var items = options.map(function (option) {
      var id = typeof option === "string" ? option : option.id;
      var text = typeof option === "string" ? option : option.label;
      return '<button type="button" class="st-segment' + (value === id ? " is-active" : "") + '" data-' + attribute + '="' + esc(id) + '" aria-pressed="' + (value === id) + '">' + esc(text) + '</button>';
    }).join("");
    return '<div class="st-control"><label>' + esc(label) + '</label><div class="st-segmented" role="group" aria-label="' + esc(label) + '">' + items + '</div></div>';
  }

  function markup() {
    return '' +
      '<header class="st-panel-head">' +
        '<div>' +
          '<h2>Studio Theme</h2>' +
          '<p>Theme the Studio console itself — presets, light and dark mode, accent, typography, density and radius. Preferences are saved on this device and applied to every console component.</p>' +
        '</div>' +
        '<div class="st-head-actions">' +
          '<span class="st-pill" data-st-pill aria-live="polite">Saved · ' + esc(presetName(draft.presetId)) + '</span>' +
        '</div>' +
      '</header>' +

      '<div class="st-preset-grid">' + presetsMarkup() + '</div>' +

      '<div class="st-layout">' +
        '<div class="st-controls">' +
          '<div class="st-group">' +
            '<h3>Mode</h3>' +
            segmented("st-mode", draft.mode, [{ id: "preset", label: "Preset" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }], "Light / dark") +
            '<p class="st-preview-label" style="margin:0">Preset follows each theme’s native mode.</p>' +
          '</div>' +
          '<div class="st-group">' +
            '<h3>Accent</h3>' +
            '<div class="st-control">' +
              '<label for="st-accent">Custom accent color</label>' +
              '<div class="st-accent-row">' +
                '<input id="st-accent" type="color" value="' + esc(draft.accent || engine.resolve(draft).accent) + '" data-st-color>' +
                '<input type="text" value="' + esc(draft.accent || "") + '" placeholder="Preset accent" maxlength="7" spellcheck="false" data-st-hex aria-label="Accent HEX">' +
                '<button type="button" class="button button-quiet" data-st-clear-accent>Use preset</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="st-group">' +
            '<h3>Typography</h3>' +
            '<div class="st-control">' +
              '<label for="st-type">Type pairing</label>' +
              '<select id="st-type" data-st-select="type">' + engine.typePairs.map(function (pair) {
                return '<option value="' + pair.id + '"' + (draft.type === pair.id ? " selected" : "") + '>' + esc(pair.name) + ' — ' + esc(pair.note) + '</option>';
              }).join("") + '</select>' +
            '</div>' +
            '<div class="st-control">' +
              '<label for="st-size">Base font size <output data-st-output="fontSize">' + draft.fontSize + 'px</output></label>' +
              '<input id="st-size" type="range" min="12" max="16" step="1" value="' + draft.fontSize + '" data-st-range="fontSize">' +
            '</div>' +
          '</div>' +
          '<div class="st-group">' +
            '<h3>Interface</h3>' +
            segmented("st-density", draft.density, [{ id: "compact", label: "Compact" }, { id: "comfortable", label: "Comfort" }, { id: "spacious", label: "Spacious" }], "Density") +
            '<div class="st-control">' +
              '<label for="st-radius">Corner radius <output data-st-output="radius">' + draft.radius + 'px</output></label>' +
              '<input id="st-radius" type="range" min="0" max="24" step="1" value="' + draft.radius + '" data-st-range="radius">' +
            '</div>' +
            segmented("st-motion", draft.motion, [{ id: "smooth", label: "Smooth" }, { id: "reduced", label: "Reduced" }], "Motion") +
          '</div>' +
        '</div>' +

        '<div class="st-preview-wrap">' +
          '<span class="st-preview-label">Live preview</span>' +
          '<div class="st-preview" data-st-preview>' + previewMarkup() + '</div>' +
          '<p class="st-preview-label" style="margin:0">Panels, cards, tables, buttons and inputs share these tokens.</p>' +
        '</div>' +
      '</div>' +

      '<footer class="st-footer">' +
        '<p>Saved automatically on this device. Other Studio pages pick the theme up the moment you switch.</p>' +
        '<div class="st-footer-actions">' +
          '<span class="st-toast" data-st-toast role="status" aria-live="polite"></span>' +
          '<button type="button" class="button button-primary" data-st-apply>Save preferences</button>' +
          '<button type="button" class="button button-quiet" data-st-reset>Reset to default</button>' +
        '</div>' +
      '</footer>';
  }

  function paintPreview() {
    if (!panel) return;
    var preview = panel.querySelector("[data-st-preview]");
    if (!preview) return;
    engine.paint(preview, draft);
  }

  function toast(message) {
    if (!panel) return;
    var node = panel.querySelector("[data-st-toast]");
    if (!node) return;
    node.textContent = message;
    window.clearTimeout(toast._timer);
    toast._timer = window.setTimeout(function () { node.textContent = ""; }, 3200);
  }

  function syncPill() {
    if (!panel) return;
    var pill = panel.querySelector("[data-st-pill]");
    if (!pill) return;
    pill.textContent = "Saved · " + presetName(draft.presetId) + " · " + (draft.mode === "preset" ? "auto" : draft.mode);
    pill.classList.add("is-saved");
  }

  /* Applies immediately so switching feels instant, then persists. */
  function commit() {
    engine.apply(draft, { persist: true });
    paintPreview();
    syncPill();
  }

  function scheduleCommit() {
    window.clearTimeout(applyTimer);
    applyTimer = window.setTimeout(commit, 40);
  }

  function syncControlStates() {
    if (!panel) return;
    panel.querySelectorAll("[data-st-preset]").forEach(function (button) {
      var active = button.dataset.stPreset === draft.presetId;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    panel.querySelectorAll("[data-st-mode]").forEach(function (button) {
      var active = button.dataset.stMode === draft.mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    panel.querySelectorAll("[data-st-density]").forEach(function (button) {
      var active = button.dataset.stDensity === draft.density;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    panel.querySelectorAll("[data-st-motion]").forEach(function (button) {
      var active = button.dataset.stMotion === draft.motion;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    var accent = panel.querySelector("[data-st-color]");
    if (accent) accent.value = draft.accent || engine.resolve(draft).accent;
    var hex = panel.querySelector("[data-st-hex]");
    if (hex && document.activeElement !== hex) hex.value = draft.accent || "";
    var type = panel.querySelector("#st-type");
    if (type) type.value = draft.type;
    var size = panel.querySelector("#st-size");
    if (size) size.value = String(draft.fontSize);
    var radius = panel.querySelector("#st-radius");
    if (radius) radius.value = String(draft.radius);
    var sizeOut = panel.querySelector('[data-st-output="fontSize"]');
    if (sizeOut) sizeOut.textContent = draft.fontSize + "px";
    var radiusOut = panel.querySelector('[data-st-output="radius"]');
    if (radiusOut) radiusOut.textContent = draft.radius + "px";
  }

  function onClick(event) {
    var button = event.target.closest("button");
    if (!button || !panel.contains(button)) return;
    if (button.dataset.stPreset) {
      draft = engine.sanitize(Object.assign({}, draft, { presetId: button.dataset.stPreset }));
      commit();
      syncControlStates();
      toast(presetName(draft.presetId) + " applied.");
      return;
    }
    if (button.dataset.stMode) {
      draft = engine.sanitize(Object.assign({}, draft, { mode: button.dataset.stMode }));
      commit();
      syncControlStates();
      toast("Mode: " + button.dataset.stMode + ".");
      return;
    }
    if (button.dataset.stDensity) {
      draft = engine.sanitize(Object.assign({}, draft, { density: button.dataset.stDensity }));
      commit();
      syncControlStates();
      toast("Density: " + button.dataset.stDensity + ".");
      return;
    }
    if (button.dataset.stMotion) {
      draft = engine.sanitize(Object.assign({}, draft, { motion: button.dataset.stMotion }));
      commit();
      syncControlStates();
      toast(button.dataset.stMotion === "reduced" ? "Motion reduced." : "Smooth transitions on.");
      return;
    }
    if (button.hasAttribute("data-st-clear-accent")) {
      draft = engine.sanitize(Object.assign({}, draft, { accent: "" }));
      commit();
      syncControlStates();
      toast("Accent follows the preset.");
      return;
    }
    if (button.hasAttribute("data-st-apply")) {
      commit();
      toast("Theme preferences saved.");
      return;
    }
    if (button.hasAttribute("data-st-reset")) {
      draft = engine.reset({ persist: true });
      paintPreview();
      syncControlStates();
      syncPill();
      toast("Reset to the default Studio theme.");
    }
  }

  function onInput(event) {
    var target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.hasAttribute("data-st-color")) {
      draft = engine.sanitize(Object.assign({}, draft, { accent: target.value }));
      var hex = panel.querySelector("[data-st-hex]");
      if (hex) hex.value = String(target.value).toUpperCase();
      scheduleCommit();
      return;
    }
    if (target.hasAttribute("data-st-hex")) {
      var value = String(target.value).trim();
      draft = engine.sanitize(Object.assign({}, draft, { accent: /^#?[0-9a-f]{6}$/i.test(value.replace("#", "")) ? (value.charAt(0) === "#" ? value : "#" + value) : "" }));
      var picker = panel.querySelector("[data-st-color]");
      if (picker && draft.accent) picker.value = draft.accent;
      scheduleCommit();
      return;
    }
    if (target.dataset.stSelect === "type") {
      draft = engine.sanitize(Object.assign({}, draft, { type: target.value }));
      scheduleCommit();
      return;
    }
    if (target.dataset.stRange) {
      var key = target.dataset.stRange;
      var next = {};
      next[key] = Number(target.value);
      draft = engine.sanitize(Object.assign({}, draft, next));
      var output = panel.querySelector('[data-st-output="' + key + '"]');
      if (output) output.textContent = draft[key] + "px";
      scheduleCommit();
    }
  }

  function mount(root) {
    if (!root) return;
    var section = root.querySelector("#studio-theme-panel");
    if (!section) {
      section = document.createElement("section");
      section.id = "studio-theme-panel";
      section.className = "studio-theme-panel";
      section.setAttribute("aria-label", "Studio theme");
      /* Sit under the workspace heading so the page keeps its hierarchy. */
      var heading = root.querySelector(".page-heading");
      if (heading) root.insertBefore(section, heading.nextSibling);
      else root.insertBefore(section, root.firstChild);
    }
    section.innerHTML = markup();
    if (!section.dataset.stBound) {
      section.addEventListener("click", onClick);
      section.addEventListener("input", onInput);
      section.dataset.stBound = "1";
    }
    panel = section;
    draft = engine.read();
    paintPreview();
    syncPill();
  }

  window.MASSYNE_STUDIO_THEME_UI = { mount: mount, rerender: function () { if (panel) mount(panel.parentElement || document.getElementById("studio-content")); } };
})();
