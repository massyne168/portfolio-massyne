/* MASSYNE public visual settings — controlled only by the private Studio workspace. */
(() => {
  "use strict";
  const root = document.documentElement;
  const read = (v, k, fallback = 100) => {
    const n = Number(v[k]);
    return Number.isFinite(n) ? n : fallback;
  };
  const scale = (v, k) => read(v, k) / 100;
  const px = (v, k) => read(v, k, 0) + "px";
  const baseSizes = new Map();
  let lastValues = {};

  const set = (selector, styles) => document.querySelectorAll(selector).forEach(node => {
    Object.entries(styles).forEach(([key, value]) => {
      node.style.setProperty(key, value, key === "font-size" ? "important" : "");
    });
  });

  // Capture each element's authored responsive size once, then scale that baseline.
  // This prevents slider changes from compounding and keeps CSS breakpoints intact.
  const setScaled = (selector, multiplier) => {
    document.querySelectorAll(selector).forEach(node => {
      let base = baseSizes.get(node);
      if (!Number.isFinite(base)) {
        base = parseFloat(getComputedStyle(node).fontSize);
        if (!Number.isFinite(base)) return;
        baseSizes.set(node, base);
      }
      node.style.setProperty("font-size", (base * multiplier).toFixed(3) + "px", "important");
    });
  };

  function apply(values) {
    const v = values || {};
    const s = key => scale(v, key);
    const p = key => px(v, key);
    const allTitles = s("allTitlesSize");
    const allText = s("allTextSize");

    // Site-wide typography: every semantic heading and readable body-text group.
    setScaled("h1,h2,h3,h4,h5,h6", allTitles);
    setScaled("p,li,figcaption,blockquote,small,label,.eyebrow,.hero-meta,.hero-kicker,.hero-spec-label,.gallery-count,.service-index,.motion-project-meta,.project>div>span,.project>div>b,.package-summary,.package-timeline,.package-amount", allText);

    // Per-area controls multiply the global scale, rather than replacing it.
    setScaled("#main-hero-title", allTitles * s("heroTitleSize"));
    setScaled("#work .section-head h2,#archive .section-head h2,#motion .section-head h2", allTitles * s("sectionTitleSize"));
    setScaled("#services .studio-services-header h2,#services .service-item h3", allTitles * s("servicesTitleSize"));
    setScaled("#contact #contact-hub-title", allTitles * s("contactTitleSize"));
    setScaled("#work .project h3", allTitles * s("workCaptionSize"));
    setScaled(".hero-v2-description", allText * s("heroTextSize"));
    setScaled(".section .intro,.studio-services-header>p,.motion-projects-head>p", allText * s("sectionTextSize"));
    setScaled(".eyebrow,.hero-meta,.hero-spec-label,.gallery-count,.archive-orbital-meta", allText * s("sectionEyebrowSize"));
    setScaled(".hero-kicker", allText * s("heroKickerSize"));
    setScaled("#services .studio-services-header>p,#services .service-item p,#services .service-index", allText * s("servicesTextSize"));
    setScaled("#contact .contact-hub p,#contact .contact-hub a,#contact .contact-brief-wrap p,#contact .contact-brief-wrap label", allText * s("contactTextSize"));
    setScaled("#motion .motion-projects-head,#motion .motion-project-meta", allText * s("motionTextSize"));

    set("#main-hero-title", { "translate": p("heroTitleX") + " " + p("heroTitleY") });
    set(".hero-v2-description", { "translate": p("heroTextX") + " " + p("heroTextY") });
    set(".hero-kicker", { "translate": p("heroKickerX") + " " + p("heroKickerY") });
    set(".hero-v2-actions", { "font-size": "calc(1em * " + s("heroButtonsSize") + ")", "translate": p("heroButtonsX") + " " + p("heroButtonsY") });
    set("#work .section-head h2,#archive .section-head h2,#motion .section-head h2", { "translate": p("sectionTitleX") + " " + p("sectionTitleY") });
    set(".section .intro,.studio-services-header>p,.motion-projects-head>p", { "translate": p("sectionTextX") + " " + p("sectionTextY") });
    set(".hero-v2-actions a,.gallery-toolbar button,.orbital-filter-bar button,.view-switch button,.archive-orbital-actions button,.filters button,.contact-glass-pill", { "font-size": "calc(1em * " + s("globalButtonsSize") + ")" });

    root.style.setProperty("--work-card-scale", String(s("workCardScale") * 1.3));
    root.style.setProperty("--archive-card-scale", String(1.3 * s("archiveCardScale")));
    root.style.setProperty("--motion-card-scale", String(s("motionCardScale")));
    root.style.setProperty("--work-caption-scale", String(s("workCaptionSize")));
    root.style.setProperty("--archive-caption-scale", String(s("archiveCaptionSize")));
    set("#work .curated-stage", { "translate": p("workStageX") + " " + p("workStageY") });
    set("#work .project-grid>.project", { "translate": p("workCardX") + " " + p("workCardY") });
    set("#archive .archive-grid", { "translate": p("archiveCardX") + " " + p("archiveCardY") });
    set("#archive .section-head .filters", { "font-size": "calc(1em * " + s("archiveControlsSize") + ")", "translate": p("archiveControlsX") + " " + p("archiveControlsY") });
    set("#motion .motion-project-grid", { "translate": p("motionCardX") + " " + p("motionCardY") });
    set("#motion .motion-project-card", { "font-size": "calc(1em * " + s("motionButtonsSize") + ")", "translate": p("motionButtonsX") + " " + p("motionButtonsY") });
    set("#services .studio-services-inner", { "translate": p("servicesX") + " " + p("servicesY") });
    set("#services .service-item>a", { "font-size": "calc(1em * " + s("servicesButtonsSize") + ")" });
    set("#contact .contact-glass-shell", { "translate": p("contactX") + " " + p("contactY") });
    set("#contact .contact-hub-actions,#contact #copy-direct-email", { "font-size": "calc(1em * " + s("contactButtonsSize") + ")" });
    root.style.setProperty("--visual-3d-depth", String(s("threeDDepth")));
    root.style.setProperty("--visual-3d-rotation", String(s("threeDRotation")));
    lastValues = { ...v };
  }

  const keys = "allTitlesSize allTextSize heroTitleSize heroTitleX heroTitleY heroTextSize heroTextX heroTextY sectionTitleSize sectionTitleX sectionTitleY workCardScale archiveCardScale motionCardScale workCardX workCardY archiveCardX archiveCardY motionCardX motionCardY workCaptionSize archiveCaptionSize heroKickerSize heroKickerX heroKickerY heroButtonsSize heroButtonsX heroButtonsY sectionTextSize sectionTextX sectionTextY sectionEyebrowSize workStageX workStageY archiveControlsSize archiveControlsX archiveControlsY motionTextSize motionTextX motionTextY motionButtonsSize motionButtonsX motionButtonsY servicesTitleSize servicesTextSize servicesX servicesY servicesButtonsSize contactTitleSize contactTextSize contactButtonsSize contactX contactY globalButtonsSize threeDDepth threeDRotation".split(" ");
  const initial = {};
  keys.forEach(key => {
    const raw = getComputedStyle(root).getPropertyValue("--vc-" + key.replace(/[A-Z]/g, m => "-" + m.toLowerCase())).trim();
    const fallback = key.endsWith("X") || key.endsWith("Y") ? 0 : 100;
    const n = raw === "" ? fallback : Number(raw);
    initial[key] = Number.isFinite(n) ? n : fallback;
  });
  apply(initial);

  window.addEventListener("resize", () => {
    baseSizes.forEach((_, node) => {
      node.style.removeProperty("font-size");
      const refreshed = parseFloat(getComputedStyle(node).fontSize);
      if (Number.isFinite(refreshed)) baseSizes.set(node, refreshed);
    });
    apply(lastValues);
  }, { passive: true });

  window.addEventListener("message", event => {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    if (event.data?.type !== "MASSYNE_VISUAL_PREVIEW" || !event.data.values || typeof event.data.values !== "object") return;
    apply(event.data.values);
  });
})();
