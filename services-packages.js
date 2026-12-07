/* MASSYNE — Service CTA takes the visitor straight to a pre-filled project brief. */
(() => {
  "use strict";

  const triggers = document.querySelectorAll("[data-package-cta]");
  if (!triggers.length) return;

  const form = document.getElementById("project-brief");
  const contact = document.getElementById("contact");
  const typeSelect = document.getElementById("brief-type");
  const messageInput = document.getElementById("brief-message");
  const nameInput = document.getElementById("brief-name");
  const feedback = document.getElementById("brief-feedback");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const setSelectValue = (select, value) => {
    if (!select || !value) return false;
    const option = Array.from(select.options).find(opt => opt.value === value || opt.text.trim() === value);
    if (!option) return false;
    select.value = option.value || option.text;
    select.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  };

  triggers.forEach(trigger => {
    trigger.addEventListener("click", () => {
      const serviceName = trigger.dataset.packageName || "Selected service";
      const serviceType = trigger.dataset.packageType || "Other / Not sure yet";
      const serviceDetails = trigger.dataset.packageDetails || "";

      setSelectValue(typeSelect, serviceType);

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
      }

      if (feedback) {
        feedback.textContent = serviceName + " selected — the service details are ready in your project brief. Add your own requirements and contact details below.";
      }

      if (form) {
        form.classList.remove("is-prefilled");
        void form.offsetWidth;
        form.classList.add("is-prefilled");
      }

      const destination = form || contact;
      if (destination) {
        destination.scrollIntoView({
          behavior: reducedMotion.matches ? "auto" : "smooth",
          block: "center"
        });
      }

      if (nameInput) {
        const focusDelay = reducedMotion.matches ? 0 : 550;
        window.setTimeout(() => {
          if (document.body.contains(nameInput)) nameInput.focus({ preventScroll: true });
        }, focusDelay);
      }
    });
  });
})();
