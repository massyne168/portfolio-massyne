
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
  root.style.setProperty("--archive-card-scale",String(percent("archive-card-scale")));
  root.style.setProperty("--motion-card-scale",String(percent("motion-card-scale")));
  root.style.setProperty("--work-caption-scale",String(percent("work-caption-size")));
  root.style.setProperty("--vc-hero-title-scale",String(percent("hero-title-size")));
  root.style.setProperty("--vc-hero-text-scale",String(percent("hero-text-size")));
  root.style.setProperty("--vc-section-title-scale",String(percent("section-title-size")));
  root.style.setProperty("--archive-caption-scale",String(percent("archive-caption-size")));
  root.style.setProperty("--visual-3d-depth",String(percent("three-d-depth")));
  root.style.setProperty("--visual-3d-rotation",String(percent("three-d-rotation")));
})();
