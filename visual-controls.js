/* MASSYNE public visual settings — driven by private Studio controls only. */
(() => {
  "use strict";
  const root = document.documentElement;
  const read = (v,k,f=100) => { const n=Number(v[k]); return Number.isFinite(n)?n:f; };
  const scale = (v,k) => read(v,k)/100;
  const px = (v,k) => read(v,k,0)+"px";
  const set = (selector,styles) => document.querySelectorAll(selector).forEach(node => Object.entries(styles).forEach(([key,value])=>node.style.setProperty(key,value)));
  function apply(v) {
    const s=k=>scale(v,k), p=k=>px(v,k);
    set("#main-hero-title",{"font-size":"calc(clamp(3.5rem, 9vw, 8.5rem) * "+s("heroTitleSize")+")","translate":p("heroTitleX")+" "+p("heroTitleY")});
    set(".hero-v2-description",{"font-size":"calc(1rem * "+s("heroTextSize")+")","translate":p("heroTextX")+" "+p("heroTextY")});
    set(".hero-kicker",{"font-size":"calc(1em * "+s("heroKickerSize")+")","translate":p("heroKickerX")+" "+p("heroKickerY")});
    set(".hero-v2-actions",{"font-size":"calc(1em * "+s("heroButtonsSize")+")","translate":p("heroButtonsX")+" "+p("heroButtonsY")});
    const sectionHeadingBase=window.innerWidth<=850?"clamp(2.65rem,11.5vw,4.4rem)":"clamp(2.7rem,5.9vw,6.6rem)";
    set("#work .section-head h2, #archive .section-head h2, #motion .section-head h2",{"font-size":"calc("+sectionHeadingBase+" * "+s("sectionTitleSize")+")","translate":p("sectionTitleX")+" "+p("sectionTitleY")});
    set(".section .intro, .studio-services-header>p, .motion-projects-head>p",{"font-size":"calc(1em * "+s("sectionTextSize")+")","translate":p("sectionTextX")+" "+p("sectionTextY")});
    set(".eyebrow, .hero-meta, .hero-spec-label, .gallery-count, .archive-orbital-meta",{"font-size":"calc(1em * "+s("sectionEyebrowSize")+")"});
    set(".hero-v2-actions a, .gallery-toolbar button, .orbital-filter-bar button, .view-switch button, .archive-orbital-actions button, .filters button, .contact-glass-pill",{"font-size":"calc(1em * "+s("globalButtonsSize")+")"});
    root.style.setProperty("--work-card-scale",String(s("workCardScale")*1.3));
    root.style.setProperty("--archive-card-scale",String(1.3*s("archiveCardScale")));
    root.style.setProperty("--motion-card-scale",String(s("motionCardScale")));
    root.style.setProperty("--work-caption-scale",String(s("workCaptionSize")));
    root.style.setProperty("--archive-caption-scale",String(s("archiveCaptionSize")));
    set("#work .curated-stage",{"translate":p("workStageX")+" "+p("workStageY")});
    set("#work .project-grid>.project",{"translate":p("workCardX")+" "+p("workCardY")});
    set("#archive .archive-grid",{"translate":p("archiveCardX")+" "+p("archiveCardY")});
    set("#archive .archive-orbital-controls, #archive .archive-orbital-scrubber, #archive .section-head .filters",{"font-size":"calc(1em * "+s("archiveControlsSize")+")","translate":p("archiveControlsX")+" "+p("archiveControlsY")});
    set("#motion .motion-projects-head, #motion .motion-project-meta",{"font-size":"calc(1em * "+s("motionTextSize")+")","translate":p("motionTextX")+" "+p("motionTextY")});
    set("#motion .motion-project-grid",{"translate":p("motionCardX")+" "+p("motionCardY")});
    set("#motion .motion-project-card",{"font-size":"calc(1em * "+s("motionButtonsSize")+")","translate":p("motionButtonsX")+" "+p("motionButtonsY")});
    set("#services .studio-services-header h2, #services .service-item h3",{"font-size":"calc(1em * "+s("servicesTitleSize")+")"});
    set("#services .studio-services-header>p, #services .service-item p, #services .service-index",{"font-size":"calc(1em * "+s("servicesTextSize")+")"});
    set("#services .studio-services-inner",{"translate":p("servicesX")+" "+p("servicesY")});
    set("#services .service-item>a",{"font-size":"calc(1em * "+s("servicesButtonsSize")+")"});
    set("#contact #contact-hub-title",{"font-size":"calc(1em * "+s("contactTitleSize")+")"});
    set("#contact .contact-hub, #contact .contact-brief-wrap",{"font-size":"calc(1em * "+s("contactTextSize")+")"});
    set("#contact .contact-glass-shell",{"translate":p("contactX")+" "+p("contactY")});
    set("#contact .contact-hub-actions, #contact #copy-direct-email",{"font-size":"calc(1em * "+s("contactButtonsSize")+")"});
    root.style.setProperty("--visual-3d-depth",String(s("threeDDepth")));
    root.style.setProperty("--visual-3d-rotation",String(s("threeDRotation")));
  }
  const keys="heroTitleSize heroTitleX heroTitleY heroTextSize heroTextX heroTextY sectionTitleSize sectionTitleX sectionTitleY workCardScale archiveCardScale motionCardScale workCardX workCardY archiveCardX archiveCardY motionCardX motionCardY workCaptionSize archiveCaptionSize heroKickerSize heroKickerX heroKickerY heroButtonsSize heroButtonsX heroButtonsY sectionTextSize sectionTextX sectionTextY sectionEyebrowSize workStageX workStageY archiveControlsSize archiveControlsX archiveControlsY motionTextSize motionTextX motionTextY motionButtonsSize motionButtonsX motionButtonsY servicesTitleSize servicesTextSize servicesX servicesY servicesButtonsSize contactTitleSize contactTextSize contactButtonsSize contactX contactY globalButtonsSize threeDDepth threeDRotation".split(" ");
  const initial={};
  keys.forEach(k=>{const raw=getComputedStyle(root).getPropertyValue("--vc-"+k.replace(/[A-Z]/g,m=>"-"+m.toLowerCase())).trim();const fallback=(k.endsWith("X")||k.endsWith("Y"))?0:100;const n=raw===""?fallback:Number(raw);initial[k]=Number.isFinite(n)?n:fallback;});
  apply(initial);
  window.addEventListener("message",event=>{
    if(event.origin!==window.location.origin||event.source!==window.parent)return;
    if(event.data?.type!=="MASSYNE_VISUAL_PREVIEW"||!event.data.values||typeof event.data.values!=="object")return;
    apply(event.data.values);
  });
})();