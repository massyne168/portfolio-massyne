/* Apply the committed MASSYNE Studio content before the existing page scripts initialize. */
(() => {
  "use strict";
  const content = window.MASSYNE_STUDIO_CONTENT;
  if (!content) return;
  const site = content.site || {};
  const visual = site.visualControls && typeof site.visualControls === "object" ? site.visualControls : {};
  const visualDefaults = { allTitlesSize:100,allTextSize:100,heroTitleSize:100,heroTitleX:0,heroTitleY:0,heroTextSize:100,heroTextX:0,heroTextY:0,sectionTitleSize:100,sectionTitleX:0,sectionTitleY:0,workCardScale:100,archiveCardScale:100,motionCardScale:100,workCardX:0,workCardY:0,archiveCardX:0,archiveCardY:0,motionCardX:0,motionCardY:0,workCaptionSize:100,archiveCaptionSize:100,heroKickerSize:100,heroKickerX:0,heroKickerY:0,heroButtonsSize:100,heroButtonsX:0,heroButtonsY:0,sectionTextSize:100,sectionTextX:0,sectionTextY:0,sectionEyebrowSize:100,workStageX:0,workStageY:0,archiveControlsSize:100,archiveControlsX:0,archiveControlsY:0,motionTextSize:100,motionTextX:0,motionTextY:0,motionButtonsSize:100,motionButtonsX:0,motionButtonsY:0,servicesTitleSize:100,servicesTextSize:100,servicesX:0,servicesY:0,servicesButtonsSize:100,contactTitleSize:100,contactTextSize:100,contactButtonsSize:100,contactX:0,contactY:0,globalButtonsSize:100,threeDDepth:100,threeDRotation:100 };
  Object.entries(visualDefaults).forEach(([key, fallback]) => {
    const raw = Number(visual[key]);
    const min = key.endsWith("X") || key.endsWith("Y") ? -120 : 50;
    const max = key.endsWith("X") || key.endsWith("Y") ? 120 : 180;
    const value = Number.isFinite(raw) ? Math.min(max, Math.max(min, raw)) : fallback;
    document.documentElement.style.setProperty("--vc-" + key.replace(/[A-Z]/g, m => "-" + m.toLowerCase()), String(value));
  });
  // WORK — Desktop Artwork Size: the Studio setting drives the desktop 3D card width.
  // Mobile card widths are fixed in curated-3d.css and never read this variable.
  const workSize = Number(site.workArtworkSize);
  if (Number.isFinite(workSize) && workSize > 0) {
    document.documentElement.style.setProperty("--work-card-scale", (Math.min(160, Math.max(100, Math.round(workSize))) / 100).toFixed(2));
  }
  const availability = ["inquiries", "open", "limited", "closed"].includes(site.availability) ? site.availability : "inquiries";
  window.MASSYNE_AVAILABILITY = Object.freeze({ status: availability, inquiryEmail: site.email || "aazizimassine@gmail.com" });
  const projects = Array.isArray(content.projects) ? content.projects : [];
  window.MASSYNE_PROJECTS = projects;
  const removed = new Set(Array.isArray(content.removedProjects) ? content.removedProjects : []);
  const setText = (selector, value, root = document) => {
    const node = root.querySelector(selector);
    if (node && value != null) node.textContent = String(value);
    return node;
  };
  const safeText = value => String(value ?? "");
  const setLink = (node, value) => {
    if (!node || !value) return;
    const url = String(value).trim();
    const absolute = /^(https?:\/\/|mailto:|tel:|#|\/(?!\/)|\.\/|\.\.\/)/i.test(url);
    const relative = /^[a-z0-9][a-z0-9_.-]*(?:\/[a-z0-9_.~-]*)*(?:\?[a-z0-9_.~%&=+-]*)?(?:#[a-z0-9_.~-]*)?$/i.test(url);
    if (absolute || relative) node.setAttribute("href", url);
    else node.removeAttribute("href");
  };
  const splitLast = value => {
    const words = safeText(value).trim().split(/\s+/).filter(Boolean);
    return { front: words.slice(0, -1).join(" "), last: words.at(-1) || "" };
  };

  const heroTitle = document.querySelector("#main-hero-title");
  if (heroTitle) {
    const parts = heroTitle.querySelectorAll(":scope > span, :scope > em");
    if (parts[0]) parts[0].textContent = site.name || "MASSYNE";
    const tagline = splitLast(site.tagline || "Design with purpose.");
    if (parts[1]) parts[1].textContent = tagline.front.toUpperCase();
    if (parts[2]) parts[2].textContent = tagline.last.toUpperCase();
  }
  setText(".hero-v2-description", site.headline);
  const location = safeText(site.location || "Morocco — Worldwide");
  const heroMeta = document.querySelector(".hero-meta");
  if (heroMeta?.lastElementChild) heroMeta.lastElementChild.textContent = location.toUpperCase();
  document.title = `${site.name || "MASSYNE"} — Graphic & Motion Designer`;
  document.querySelector('meta[name="description"]')?.setAttribute("content", site.headline || "");
  document.querySelector('meta[property="og:title"]')?.setAttribute("content", `${site.name || "MASSYNE"} — Graphic & Motion Designer`);
  document.querySelector('meta[property="og:description"]')?.setAttribute("content", site.headline || "");

  const emailLink = document.querySelector("#contact .email");
  if (emailLink && site.email) {
    emailLink.href = `mailto:${site.email}`;
    const label = emailLink.firstChild;
    if (label?.nodeType === Node.TEXT_NODE) label.textContent = `${site.email} `;
  }
  setLink(document.querySelector(".contact-v2-button"), site.whatsapp);
  setLink(document.querySelector("[data-social=\"gumroad\"]"), site.gumroad);
  document.querySelectorAll(".contact-links a").forEach(link => {
    const label = link.textContent.toLowerCase();
    if (label.includes("whatsapp")) setLink(link, site.whatsapp);
    else if (label.includes("instagram")) setLink(link, site.instagram);
    else if (label.includes("behance")) setLink(link, site.behance);
    else if (label.includes("portfolio pdf")) setLink(link, site.portfolioPdf);
    else if (label.includes("resume")) setLink(link, site.resume);
  });
  const availabilityLabels = {
    inquiries: "CREATIVE INQUIRIES WELCOME ↗",
    open: "OPEN FOR SELECT PROJECTS ↗",
    limited: "LIMITED AVAILABILITY ↗",
    closed: "NOT BOOKING PROJECTS ↗"
  };
  document.querySelectorAll("[data-availability-status]").forEach(node => node.dataset.state = availability);
  document.querySelectorAll("[data-availability-text]").forEach(node => node.textContent = availabilityLabels[availability]);
  setText("#availability-description", site.availabilityDescription);
  const resumeLink = document.querySelector(".about-resume");
  const resumeDownload = document.querySelector(".about-download");
  setLink(resumeLink, site.resume);
  setLink(resumeDownload, site.portfolioPdf);

  const portrait = site.portrait;
  if (portrait) {
    document.querySelectorAll(".hero-v2-portrait img").forEach(image => {
      image.src = portrait;
    });
  }

  const serviceList = document.querySelector(".services-list");
  const serviceTemplate = serviceList?.firstElementChild?.cloneNode(true);
  if (serviceList && serviceTemplate && Array.isArray(content.services)) {
    const serviceNodes = content.services.map((service, index) => {
      const article = serviceTemplate.cloneNode(true);
      const indexLabel = article.querySelector(".service-index span:first-child");
      if (indexLabel) indexLabel.textContent = `${String(index + 1).padStart(2, "0")} / ${safeText(service.title).toUpperCase()}`;
      setText("h3", service.title, article);
      setText("p", service.description, article);
      const link = article.querySelector("a");
      if (link) {
        if (service.link) setLink(link, service.link);
        else { link.removeAttribute("href"); link.setAttribute("aria-disabled", "true"); }
      }
      if (link?.firstChild?.nodeType === Node.TEXT_NODE) link.firstChild.textContent = `EXPLORE ${safeText(service.title).toUpperCase()} `;
      return article;
    });
    serviceList.replaceChildren(...serviceNodes);
  }

  const archive = document.querySelector("#archive .archive-grid");
  const filters = document.querySelector("#archive .filters");
  const archiveCategories = new Set();
  (content.archive || []).forEach(item => String(item.category || "").split(/\s+/).filter(Boolean).forEach(category => archiveCategories.add(category)));
  if (filters && archiveCategories.size) {
    const categories = [...archiveCategories];
    const preferred = categories.includes("posters") ? "posters" : categories[0];
    const filterButtons = categories.map(category => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.filter = category;
      button.textContent = category.charAt(0).toUpperCase() + category.slice(1);
      button.classList.toggle("active", category === preferred);
      button.setAttribute("aria-pressed", String(category === preferred));
      return button;
    });
    filters.replaceChildren(...filterButtons);
  }
  if (archive) {
    const figures = (content.archive || []).map(item => {
      const figure = document.createElement("figure");
      figure.className = "archive-item image-open cinematic-card";
      figure.dataset.category = safeText(item.category || "posters");
      const image = document.createElement("img");
      image.src = item.image || "";
      image.alt = item.alt || item.title || "";
      image.loading = "lazy";
      image.decoding = "async";
      image.fetchPriority = "low";
      const caption = document.createElement("figcaption");
      caption.append(document.createTextNode(safeText(item.title)));
      const arrow = document.createElement("span");
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "↗";
      caption.append(arrow);
      figure.append(image, caption);
      return figure;
    });
    archive.replaceChildren(...figures);
  }

  const motionGrid = document.querySelector(".motion-project-grid");
  const motionTemplate = motionGrid?.querySelector("[data-motion-case]");
  if (motionGrid && motionTemplate) {
    const motionCards = (content.motion || []).map((item, index) => {
      const card = motionTemplate.cloneNode(true);
      card.dataset.projectName = safeText(item.title);
      card.dataset.projectLabel = safeText(item.category || "MOTION / SELECTED WORK");
      card.dataset.motionSource = safeText(item.source);
      card.dataset.motionKind = safeText(item.kind || "video");
      card.setAttribute("aria-label", `Open motion case study: ${safeText(item.title)}`);
      setText(".motion-project-index", `MOTION / ${String(index + 1).padStart(2, "0")}`, card);
      setText(".motion-project-meta small", item.category, card);
      setText(".motion-project-meta strong", item.title, card);
      const art = card.querySelector(".motion-project-art");
      if (art) {
        const currentPreview = art.querySelector(".motion-project-preview");
        if (currentPreview) currentPreview.remove();
        const preview = document.createElement(item.kind === "gif" ? "img" : "video");
        preview.className = "motion-project-preview";
        preview.setAttribute("aria-hidden", "true");
        preview.tabIndex = -1;
        if (item.kind === "gif") {
          preview.alt = "";
          preview.loading = "lazy";
          preview.decoding = "async";
        } else {
          preview.muted = true;
          preview.playsInline = true;
          preview.loop = true;
          preview.preload = "none";
        }
        art.prepend(preview);
      }
      return card;
    });
    motionGrid.replaceChildren(...motionCards);
  }
  if (Array.isArray(content.motion)) {
    setText("#motion .section-head .intro", `${content.motion.length} selected motion works. Open a project to view the full clip or animation.`);
    setText("#motion .motion-projects-head .eyebrow", `MOTION ARCHIVE / ${String(content.motion.length).padStart(2, "0")} STUDIES`);
  }

  const workGrid = document.querySelector(".project-grid");
  const workTemplate = workGrid?.querySelector(":scope > .project");
  if (workGrid && workTemplate) {
    const work = projects.filter(project => project.slug !== "gurzil-team" && !removed.has(project.slug));
    const cards = work.map((project, index) => {
      const card = workTemplate.cloneNode(true);
      card.dataset.caseStudy = project.slug;
      card.dataset.discoverCategories = project.discoverCategories || (
        /mockup|t-shirt|apparel/i.test(project.category) ? "mockups"
          : /identity|logo|brand/i.test(project.category) ? "identity logos"
            : "posters"
      );
      const image = card.querySelector("img");
      if (image) {
        image.src = project.preview || project.image || "";
        image.alt = project.title || "Selected artwork";
      }
      const label = card.querySelector(":scope > div > span");
      if (label) label.textContent = `${project.number || String(index + 1).padStart(2, "0")} / ${project.category || "Selected work"}`;
      const anchor = card.querySelector("h3 a") || (() => {
        const link = document.createElement("a");
        link.className = "project-card-anchor";
        card.querySelector("h3")?.append(link);
        return link;
      })();
      if (anchor) {
        anchor.textContent = project.title || "";
        anchor.setAttribute("aria-label", `Explore ${project.title || "project"} case study`);
        anchor.href = project.staticPage === false
          ? `project.html?work=${encodeURIComponent(project.slug)}`
          : `projects/${encodeURIComponent(project.slug)}.html`;
      }
      setText(":scope > div > b", project.year || "", card);
      return card;
    });
    workGrid.replaceChildren(...cards);
  }
  setText("#work .section-head .intro", `${projects.filter(project => project.slug !== "gurzil-team" && !removed.has(project.slug)).length} selected visual pieces spanning cinematic stories, typography, character art, and brand explorations.`);

  const spotlight = document.querySelector("#spotlight");
  if (spotlight) spotlight.querySelectorAll('a[href*="/projects/"]').forEach(link => {
    const match = link.href.match(/\/projects\/([^/]+)\.html$/);
    const project = match && projects.find(item => item.slug === decodeURIComponent(match[1]));
    if (!project) return;
    const image = link.querySelector("img");
    if (image) {
      image.src = project.preview || project.image || image.src;
      image.alt = project.title || image.alt;
    }
    const title = link.querySelector("h3,h2,strong");
    if (title) title.textContent = project.title || title.textContent;
  });
})();
(() => {
  "use strict";

  async function revealDashboardForOwner() {
    try {
      const response = await fetch("/api/studio-access", { credentials: "same-origin" });
      if (!response.ok) return;
      const data = await response.json();
      if (data && data.authenticated === true) {
        document.querySelectorAll('a[href*="studio.html"]').forEach(link => {
          link.classList.add("is-studio-owner");
        });
      }
    } catch (_) {}
  }

  function applyThemeCombo(content) {
    const combo = content && content.site && content.site.themeCombo;
    if (!combo) return;
    const isSafe = v => typeof v === "string" && /^[#a-zA-Z0-9(),.\s%-]+$/.test(v.trim());
    if (!isSafe(combo.color1) || !isSafe(combo.color2) || !isSafe(combo.background) || !isSafe(combo.button)) return;

    const css = [
      `:root { --accent: ${combo.color1}; --accent-color: ${combo.color1}; --light: ${combo.color2}; --bg: ${combo.background}; --background: ${combo.background}; --btn-bg: ${combo.button}; }`,
      `html, body { background-color: ${combo.background} !important; }`,
      `main, section, footer, #work, #archive, #motion, #services, #contact, .hero, .section { background-color: transparent !important; background-image: none !important; }`,
      `.button-primary, .btn-primary, .hero-cta-primary, a[href*="studio.html"] { background-color: ${combo.button} !important; border-color: ${combo.button} !important; }`
    ].join("\n");

    let styleEl = document.getElementById("massyne-theme-combo");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "massyne-theme-combo";
      (document.head || document.documentElement).appendChild(styleEl);
    }
    styleEl.textContent = css;
  }

  function initOwnerAndThemeCombo() {
    revealDashboardForOwner();
    applyThemeCombo(window.MASSYNE_STUDIO_CONTENT);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initOwnerAndThemeCombo);
  } else {
    initOwnerAndThemeCombo();
  }
})();
