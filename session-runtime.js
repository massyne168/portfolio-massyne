/* MASSYNE — single active session coordinator.
   Keeps session-specific engines idle outside their owning panel. */
(() => {
  "use strict";
  const body = document.body;
  const panels = [...document.querySelectorAll("#top > section[id]")];
  let active = body.dataset.activePanel || "home";
  let sequence = 0;

  const emit = (reason = "navigation") => {
    const next = body.dataset.activePanel || active || "home";
    if (next === active && reason !== "visibility" && reason !== "initial") return;
    active = next;
    sequence += 1;
    panels.forEach(panel => {
      const selected = panel.id === active;
      panel.classList.toggle("session-active", selected);
      panel.classList.toggle("session-idle", !selected);
    });
    document.dispatchEvent(new CustomEvent("massyne:sessionchange", {
      detail: { key: active, sequence, reason, hidden: document.hidden }
    }));
  };

  const observer = new MutationObserver(() => emit("navigation"));
  observer.observe(body, { attributes: true, attributeFilter: ["data-active-panel"] });
  document.addEventListener("visibilitychange", () => {
    document.dispatchEvent(new CustomEvent("massyne:sessionvisibility", {
      detail: { key: active, hidden: document.hidden }
    }));
    if (!document.hidden) emit("visibility");
  });
  window.addEventListener("pageshow", () => emit("pageshow"));
  window.addEventListener("pagehide", () => {
    document.dispatchEvent(new CustomEvent("massyne:sessionvisibility", {
      detail: { key: active, hidden: true }
    }));
  });

  window.MASSYNE_SESSIONS = Object.freeze({
    get active() { return active; },
    isActive(key) { return !document.hidden && active === key; },
    onChange(callback) {
      const handler = event => callback(event.detail);
      document.addEventListener("massyne:sessionchange", handler);
      callback({ key: active, sequence, reason: "initial", hidden: document.hidden });
      return () => document.removeEventListener("massyne:sessionchange", handler);
    }
  });

  emit("initial");
})();
