
/* Public visual settings: presentation values only; no Studio controls are loaded here. */
(() => {
  const root = document.documentElement;
  const get = key => Number(getComputedStyle(root).getPropertyValue("--vc-" + key).trim()) || 100;
  const px = key => get(key) + "px";
  const percent = key => get(key) / 100;
  const set = (selector, styles) => document.querySelectorAll(selector).forEach(node => Object.entries(styles).forEach(([key,value]) => node.style.setProperty(key,value)));
  set("#main-hero-title",{ "font-size":"calc(clamp(3.5rem, 9vw, 8.5rem) * "+percent("hero-title-size")+")", "translate":px("hero-title-x")+" "+px("hero-title-y") });
  set(".hero-v2-description",{ "font-size":"calc(1rem * "+percent("hero-text-size")+")", "translate":px("hero-text-x")+" "+px("hero-text-y") });
  set("#top .section-head h2, #top .work-header .section-head h2",{ "font-size":"calc(1em * "+percent("section-title-size")+")", "translate":px("section-title-x")+" "+px("section-title-y") });
  root.style.setProperty("--work-card-scale",String(percent("work-card-scale") * (Number(root.style.getPropertyValue("--work-card-scale")) || 1.3)));
  root.style.setProperty("--archive-card-scale",String(1.3 * percent("archive-card-scale")));
  root.style.setProperty("--motion-card-scale",String(percent("motion-card-scale")));
  root.style.setProperty("--work-caption-scale",String(percent("work-caption-size")));
  root.style.setProperty("--vc-hero-title-scale",String(percent("hero-title-size")));
  root.style.setProperty("--vc-hero-text-scale",String(percent("hero-text-size")));
  root.style.setProperty("--vc-section-title-scale",String(percent("section-title-size")));
  root.style.setProperty("--archive-caption-scale",String(percent("archive-caption-size")));
  root.style.setProperty("--visual-3d-depth",String(percent("three-d-depth")));
  root.style.setProperty("--visual-3d-rotation",String(percent("three-d-rotation")));
  root.style.setProperty("--vc-work-card-x",px("work-card-x"));
  root.style.setProperty("--vc-work-card-y",px("work-card-y"));
  root.style.setProperty("--vc-archive-card-x",px("archive-card-x"));
  root.style.setProperty("--vc-archive-card-y",px("archive-card-y"));
  root.style.setProperty("--vc-motion-card-x",px("motion-card-x"));
  root.style.setProperty("--vc-motion-card-y",px("motion-card-y"));

  window.addEventListener("message", event => {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    if (event.data?.type !== "MASSYNE_VISUAL_PREVIEW" || !event.data.values || typeof event.data.values !== "object") return;
    const values = event.data.values;
    const num = (key, fallback, min, max) => { const n = Number(values[key]); return Number.isFinite(n) ? Math.min(max, Math.max(min,n)) : fallback; };
    const px = key => num(key,0,-120,120) + "px";
    const scale = key => num(key,100,50,180) / 100;
    const set = (selector, styles) => document.querySelectorAll(selector).forEach(node => Object.entries(styles).forEach(([property,value]) => node.style.setProperty(property,value)));
    set("#main-hero-title",{"font-size":"calc(clamp(3.5rem, 9vw, 8.5rem) * "+scale("heroTitleSize")+")","translate":px("heroTitleX")+" "+px("heroTitleY")});
    set(".hero-v2-description",{"font-size":"calc(1rem * "+scale("heroTextSize")+")","translate":px("heroTextX")+" "+px("heroTextY")});
    set("#top .section-head h2, #top .work-header .section-head h2",{"font-size":"calc(1em * "+scale("sectionTitleSize")+")","translate":px("sectionTitleX")+" "+px("sectionTitleY")});
    const root=document.documentElement;
    root.style.setProperty("--work-card-scale",String(scale("workCardScale")*1.3));
    root.style.setProperty("--archive-card-scale",String(1.3 * scale("archiveCardScale")));
    root.style.setProperty("--motion-card-scale",String(scale("motionCardScale")));
    root.style.setProperty("--work-caption-scale",String(scale("workCaptionSize")));
    root.style.setProperty("--archive-caption-scale",String(scale("archiveCaptionSize")));
    root.style.setProperty("--visual-3d-depth",String(scale("threeDDepth")));
    root.style.setProperty("--visual-3d-rotation",String(scale("threeDRotation")));
    root.style.setProperty("--vc-work-card-x",px("workCardX"));root.style.setProperty("--vc-work-card-y",px("workCardY"));
    root.style.setProperty("--vc-archive-card-x",px("archiveCardX"));root.style.setProperty("--vc-archive-card-y",px("archiveCardY"));
    root.style.setProperty("--vc-motion-card-x",px("motionCardX"));root.style.setProperty("--vc-motion-card-y",px("motionCardY"));
  });
})();
