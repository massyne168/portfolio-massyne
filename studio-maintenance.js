/* MASSYNE Studio — Global maintenance control.

   One switch for the whole public site. The state lives server-side (written to
   R2 through /api/maintenance-state with the Studio session) and the edge gate
   reads it on every request, so flipping it needs no environment edit and no
   redeploy. Nothing here fakes the outcome: every action calls the real
   endpoint and re-reads the real state. */

(() => {
  "use strict";

  const ENDPOINT = "/api/maintenance-state";
  const view = {
    host: null,
    data: null,
    loading: false,
    saving: false,
    error: "",
    pending: null,
    stamp: ""
  };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function fmtTime(iso) {
    if (!iso) return "never";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(iso);
    return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }

  function toast(message) {
    if (typeof window.MASSYNE_STUDIO_TOAST === "function") window.MASSYNE_STUDIO_TOAST(message);
  }

  function active() {
    return Boolean(view.data && view.data.maintenance === true);
  }

  /* ---------- shared status indicators ---------- */

  function badges() {
    const on = active();
    document.querySelectorAll("[data-maint-badge]").forEach(badge => {
      if (!badge.dataset.maintIdle) badge.dataset.maintIdle = badge.textContent || "MAINT";
      badge.textContent = on ? "ON" : badge.dataset.maintIdle;
      badge.classList.toggle("is-active", on);
      badge.hidden = !on;
    });

    let bar = document.getElementById("mt-global-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "mt-global-bar";
      bar.className = "mt-global-bar";
      bar.setAttribute("role", "status");
      bar.innerHTML = '<span class="mt-global-dot" aria-hidden="true"></span><strong>MAINTENANCE ACTIVE</strong><span class="mt-global-text">The public site is closed. Studio stays available.</span><button type="button" class="mt-global-link" data-action="go-page" data-page="maintenance">Manage</button>';
      document.body.appendChild(bar);
    }
    bar.classList.toggle("is-on", on);
    document.body.classList.toggle("mt-public-closed", on);
  }

  /* ---------- server state ---------- */

  async function load(force) {
    if (view.loading) return;
    if (!force && view.data) {
      paint();
      return;
    }
    view.loading = true;
    view.error = "";
    if (view.host) paint();
    try {
      const response = await fetch(ENDPOINT, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "cache-control": "no-cache" }
      });
      if (!response.ok) throw new Error("Status request failed (" + response.status + ").");
      view.data = await response.json();
      view.stamp = new Date().toISOString();
    } catch (error) {
      view.error = error && error.message ? error.message : "The maintenance status could not be read.";
    } finally {
      view.loading = false;
      badges();
      if (view.host) paint();
    }
  }

  async function publish(next) {
    view.saving = true;
    view.pending = null;
    paint();
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ maintenance: next })
      });
      const payload = await response.json().catch(() => ({}));
      if (response.status === 401) {
        throw new Error("Your Studio session expired. Sign in again, then retry.");
      }
      if (!response.ok) {
        throw new Error(payload.message || "The maintenance state could not be saved.");
      }
      view.data = Object.assign({}, view.data, payload);
      view.stamp = new Date().toISOString();
      toast(next ? "Maintenance is on. The public site is closed." : "Maintenance is off. The public site is live.");
    } catch (error) {
      view.error = error && error.message ? error.message : "The maintenance state could not be saved.";
      toast(view.error);
    } finally {
      view.saving = false;
      badges();
      await load(true);
    }
  }

  /* ---------- markup ---------- */

  function statusCard() {
    if (view.loading && !view.data) {
      return '<div class="dashboard-panel mt-card mt-loading"><p class="mt-muted">Reading the live maintenance state…</p></div>';
    }
    if (view.error && !view.data) {
      return '<div class="dashboard-panel mt-card"><p class="mt-error">' + esc(view.error) + '</p><button type="button" class="button button-quiet" data-action="mt-refresh">Retry</button></div>';
    }
    const data = view.data || {};
    const on = data.maintenance === true;
    const configured = data.configured !== false;
    const saving = view.saving;
    return `
      <div class="dashboard-panel mt-card mt-switch-card${on ? " is-on" : ""}">
        <div class="mt-switch-head">
          <div>
            <p class="eyebrow">PUBLIC AVAILABILITY</p>
            <h2 class="mt-switch-title">${on ? "The site is in maintenance" : "The site is live"}</h2>
            <p class="mt-muted">${on
              ? "Visitors are redirected to the maintenance page. Studio, its APIs and the maintenance page itself stay reachable."
              : "Visitors can browse every public page. Turning maintenance on closes the site for everyone except Studio administrators."}</p>
          </div>
          <div class="mt-status-pill" data-state="${on ? "on" : "off"}">
            <span class="mt-dot" aria-hidden="true"></span>${on ? "MAINTENANCE" : "LIVE"}
          </div>
        </div>

        <div class="mt-switch-row">
          <button type="button" class="mt-switch" role="switch" aria-checked="${on}" aria-label="Global maintenance mode"
            data-action="${on ? "mt-ask-off" : "mt-ask-on"}" ${saving || !configured ? "disabled" : ""}>
            <span class="mt-switch-track"><span class="mt-switch-knob"></span></span>
            <span class="mt-switch-label">${on ? "Turn maintenance off" : "Turn maintenance on"}</span>
          </button>
          <button type="button" class="button button-quiet mt-refresh" data-action="mt-refresh" ${saving ? "disabled" : ""}>${saving ? "Saving…" : "Refresh status"}</button>
        </div>

        ${configured ? "" : '<p class="mt-error">R2 storage is not configured on this deployment, so the switch cannot save. Check the MASSYNE_R2_* variables.</p>'}
        <p class="mt-hint">Applied by the edge gate within a few seconds — no environment variables, no redeploy.</p>
      </div>`;
  }

  function confirmCard() {
    if (view.pending === null) return "";
    const next = view.pending === true;
    return `
      <div class="mt-confirm" role="alertdialog" aria-labelledby="mt-confirm-title">
        <div>
          <h3 id="mt-confirm-title">${next ? "Activate maintenance mode?" : "Deactivate maintenance mode?"}</h3>
          <p class="mt-muted">${next
            ? "Every public page and public API returns the maintenance response. Studio keeps working and the maintenance page stays online."
            : "The public site becomes reachable again immediately for every visitor."}</p>
        </div>
        <div class="mt-confirm-actions">
          <button type="button" class="button button-quiet" data-action="mt-cancel">Cancel</button>
          <button type="button" class="button ${next ? "mt-danger" : "button-primary"}" data-action="mt-confirm">${next ? "Yes, activate maintenance" : "Yes, go live"}</button>
        </div>
      </div>`;
  }

  function behaviourCard() {
    return `
      <div class="dashboard-panel mt-card">
        <p class="eyebrow">WHAT THE SWITCH DOES</p>
        <ul class="mt-list">
          <li><strong>Maintenance on</strong> — public pages redirect to <code>/maintenance</code>, public APIs answer <code>503</code>, static assets and the maintenance page still load.</li>
          <li><strong>Maintenance off</strong> — every public page and API is available again on the next request.</li>
          <li><strong>Studio first</strong> — <code>/studio</code> and the Studio APIs are never gated, so you can always turn it back off.</li>
          <li><strong>Server-side</strong> — the decision is enforced in edge middleware, never with CSS or hidden buttons.</li>
        </ul>
      </div>`;
  }

  function accessCard() {
    const data = view.data || {};
    return `
      <div class="dashboard-panel mt-card">
        <p class="eyebrow">ADMIN ACCESS DURING MAINTENANCE</p>
        <p class="mt-muted">Studio stays open. To look at the public site while it is closed, open the maintenance page and sign in with the maintenance password — that sets a private preview cookie.</p>
        <div class="mt-links">
          <a class="button button-quiet" href="/maintenance" target="_blank" rel="noopener">Open the maintenance page ↗</a>
          <a class="button button-quiet" href="/" target="_blank" rel="noopener">Open the public site ↗</a>
        </div>
        <p class="mt-hint">${data.envDefault ? "The MAINTENANCE_MODE environment default is currently <strong>true</strong>." : "The environment default is <strong>false</strong>; the stored state is the source of truth."}</p>
      </div>`;
  }

  function metaCard() {
    const data = view.data || {};
    return `
      <div class="dashboard-panel mt-card">
        <p class="eyebrow">STATE</p>
        <dl class="mt-meta">
          <div><dt>Source</dt><dd>${esc(data.source === "studio" ? "Studio (server-side)" : data.source === "default" ? "Environment default" : data.source || "unknown")}</dd></div>
          <div><dt>Last change</dt><dd>${esc(fmtTime(data.updatedAt))}</dd></div>
          <div><dt>Changed by</dt><dd>${esc(data.updatedBy || "—")}</dd></div>
          <div><dt>Checked</dt><dd>${esc(view.stamp ? fmtTime(view.stamp) : "not yet")}</dd></div>
        </dl>
        ${data.note ? '<p class="mt-hint">' + esc(data.note) + '</p>' : ""}
      </div>`;
  }

  function paint() {
    if (!view.host) return;
    view.host.innerHTML = `
      <section class="mt-page">
        <div class="mt-intro">
          <p class="eyebrow">SYSTEM / GLOBAL MAINTENANCE</p>
          <h1 class="mt-title">Close or reopen the entire website</h1>
          <p class="mt-lead">One switch, enforced by the server. This is global website maintenance — it is separate from the WORK session access settings.</p>
        </div>
        ${statusCard()}
        ${confirmCard()}
        <div class="mt-grid">
          ${behaviourCard()}
          ${accessCard()}
          ${metaCard()}
        </div>
      </section>`;
  }

  /* ---------- wiring ---------- */

  function action(button) {
    const name = button.dataset.action;
    if (!String(name || "").startsWith("mt-")) return false;
    if (name === "mt-refresh") { load(true); return true; }
    if (name === "mt-ask-on") { view.pending = true; paint(); return true; }
    if (name === "mt-ask-off") { view.pending = false; paint(); return true; }
    if (name === "mt-cancel") { view.pending = null; paint(); return true; }
    if (name === "mt-confirm") {
      const next = view.pending === true;
      publish(next);
      return true;
    }
    return false;
  }

  function render(root) {
    view.host = root;
    paint();
    load(!view.data);
  }

  function init() {
    badges();
    load(false);
  }

  window.MASSYNE_STUDIO_MAINTENANCE = { render, action, init, refresh: () => load(true), get state() { return view.data; } };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
