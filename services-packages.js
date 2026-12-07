/* MASSYNE — Delegated service CTA: works even if portfolio sections are re-rendered. */
(() => {
  "use strict";

  if (window.__massyneServiceBriefHandler) return;
  window.__massyneServiceBriefHandler = true;

  document.addEventListener("click", (event) => {
    const trigger = event.target instanceof Element
      ? event.target.closest("[data-package-cta]")
      : null;
    if (!trigger) return;

    event.preventDefault();

    const form = document.getElementById("project-brief");
    const contact = document.getElementById("contact");
    const typeSelect = document.getElementById("brief-type");
    const messageInput = document.getElementById("brief-message");
    const nameInput = document.getElementById("brief-name");
    const feedback = document.getElementById("brief-feedback");

    const serviceName = trigger.dataset.packageName || "Selected service";
    const serviceType = trigger.dataset.packageType || "Other / Not sure yet";
    const serviceDetails = trigger.dataset.packageDetails || "";

    if (typeSelect) {
      const option = Array.from(typeSelect.options).find((item) =>
        item.value.trim() === serviceType || item.text.trim() === serviceType
      );
      if (option) {
        typeSelect.value = option.value;
        typeSelect.dispatchEvent(new Event("input", { bubbles: true }));
        typeSelect.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }

    if (messageInput) {
      messageInput.value = [
        "I'm interested in: " + serviceName + ".",
        "",
        "Details of the service:",
        serviceDetails,
        "",
        "My project requirements / additional details:",
        ""
      ].join("\n");
      messageInput.dispatchEvent(new Event("input", { bubbles: true }));
      messageInput.dispatchEvent(new Event("change", { bubbles: true }));
    }

    if (feedback) {
      feedback.textContent = serviceName + " selected. The service details are ready below — add your requirements and contact details.";
    }

    if (form) {
      form.classList.remove("is-prefilled");
      window.requestAnimationFrame(() => {
        if (document.body.contains(form)) form.classList.add("is-prefilled");
      });
    }

    const destination = form || contact;
    if (destination) {
      destination.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "center"
      });
    }

    if (nameInput) {
      window.setTimeout(() => {
        if (document.body.contains(nameInput)) nameInput.focus({ preventScroll: true });
      }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650);
    }
  }, true);
})();
