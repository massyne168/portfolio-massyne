/*
  MASSYNE — OBSIDIAN COMMAND shell behaviour.
  Mobile sidebar drawer only: the console keeps its single-page navigation,
  studio.js still owns routing. Nothing here touches data, auth or publishing.
*/
(() => {
  "use strict";

  const rail = document.getElementById("studio-rail");
  const menu = document.getElementById("studio-menu-btn");
  const scrim = document.getElementById("studio-scrim");
  const close = document.getElementById("studio-rail-close");
  if (!rail || !menu || !scrim) return;

  const overlayQuery = window.matchMedia("(max-width: 960px)");
  const isOpen = () => rail.dataset.open === "true";

  function setOpen(open) {
    rail.dataset.open = String(open);
    scrim.dataset.open = String(open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    document.body.classList.toggle("oc-nav-open", open);
  }

  menu.addEventListener("click", () => setOpen(!isOpen()));
  scrim.addEventListener("click", () => setOpen(false));
  close?.addEventListener("click", () => {
    setOpen(false);
    menu.focus({ preventScroll: true });
  });

  /* Choosing a destination closes the drawer, leaving the page change to studio.js. */
  rail.addEventListener("click", event => {
    if (overlayQuery.matches && event.target.closest(".nav-item")) setOpen(false);
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && isOpen()) {
      setOpen(false);
      menu.focus({ preventScroll: true });
    }
  });

  overlayQuery.addEventListener?.("change", event => {
    if (!event.matches) setOpen(false);
  });
})();
