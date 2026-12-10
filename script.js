(() => {
  "use strict";
  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Defer off-screen portfolio artwork; keep the hero/preloader eager for first paint.
  document.querySelectorAll("img").forEach(img => {
    if (img.closest(".hero-image, .site-preloader, .signature-intro")) {
      img.fetchPriority = "high";
      return;
    }
    if (!img.hasAttribute("loading")) img.loading = "lazy";
    if (!img.hasAttribute("decoding")) img.decoding = "async";
  });
  const nav = document.querySelector("#nav");
  const menu = document.querySelector(".menu");
  const header = document.querySelector(".site-header");
  const progress = document.querySelector(".scroll-progress");
  // Derive the editorial count from the actual gallery so reorganizing
  // projects cannot leave an outdated "08 PROJECTS" label behind.
  const countLabel = document.querySelector(".project-count-label");
  const curatedCards = document.querySelectorAll(".project-grid > .project");
  if (countLabel) {
    countLabel.textContent = "CURATED WORKS — " + String(curatedCards.length).padStart(2, "0") + " PROJECTS";
  }


  const closeMenu = () => {
    if (!nav || !menu) return;
    nav.classList.remove("is-open");
    menu.setAttribute("aria-expanded", "false");
  };
  menu?.addEventListener("click", () => {
    const isOpen = nav?.classList.toggle("is-open") ?? false;
    menu.setAttribute("aria-expanded", String(isOpen));
  });
  nav?.querySelectorAll("a").forEach(anchor =>
    anchor.addEventListener("click", closeMenu)
  );
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav?.classList.contains("is-open")) {
      closeMenu();
      menu?.focus();
    }
  });
  // The navigation is a disclosure, not a modal: allow Tab to leave naturally.
  header?.addEventListener("focusout", event => {
    if (!header.contains(event.relatedTarget)) closeMenu();
  });
  window.matchMedia("(min-width: 851px)").addEventListener?.("change", closeMenu);
  document.addEventListener("click", event => {
    if (header && !header.contains(event.target)) closeMenu();
  });

  // Premium navigation: mark the visible portfolio section (not just the last clicked link).
  // Keep the indicator accessible via aria-current and update within the existing RAF scroll loop.
  const sectionLinks = [...(nav?.querySelectorAll('a[href^="#"]') || [])];
  const sectionTargets = sectionLinks
    .map(link => ({ link, section: document.getElementById(link.getAttribute("href").slice(1)) }))
    .filter(item => item.section);
  let currentSectionLink = null;
  const syncActiveSection = () => {
    const threshold = Math.min(window.innerHeight * .34, 300);
    let active = null;
    for (const item of sectionTargets) {
      if (item.section.getBoundingClientRect().top <= threshold) active = item.link;
    }
    if (active === currentSectionLink) return;
    currentSectionLink = active;
    for (const item of sectionTargets) {
      if (item.link === active) item.link.setAttribute("aria-current", "location");
      else item.link.removeAttribute("aria-current");
    }
  };

  // Native scrolling with a very lightweight, non-invasive progress indicator.
  let scrollFrame = 0;
  const updateScroll = () => {
    const scrollRange = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const value = Math.min(1, Math.max(0, window.scrollY / scrollRange));
    progress?.style.setProperty("--scroll-progress", value);
    header?.classList.toggle("is-scrolled", window.scrollY > 18);
    syncActiveSection();
    scrollFrame = 0;
  };
  const requestScrollUpdate = () => {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(updateScroll);
  };
  window.addEventListener("scroll", requestScrollUpdate, { passive:true });
  window.addEventListener("resize", requestScrollUpdate, { passive:true });
  updateScroll();
  window.addEventListener("hashchange", requestScrollUpdate);
  window.addEventListener("load", requestScrollUpdate, {once:true});

  // Keep all archive assets, while letting visitors switch categories.
  const archiveItems = Array.from(document.querySelectorAll(".archive-item"));
  const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
  filterButtons.forEach(button => button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    filterButtons.forEach(item => {
      const selected = item === button;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    archiveItems.forEach(item => {
      const categories = (item.dataset.category || "").split(/\s+/);
      const visible = filter === "all" || categories.includes(filter);
      item.classList.toggle("is-hidden", !visible);
      item.toggleAttribute("hidden", !visible);
    });
    document.querySelector("#archive .archive-grid")?.dispatchEvent(new CustomEvent("archivefilterchange"));
  }));
  filterButtons.forEach(button =>
    button.setAttribute("aria-pressed", String(button.classList.contains("active")))
  );
  // Open the Archive in its selected category, never a mixed All collection.
  filterButtons.find(button => button.classList.contains("active"))?.click();


  // Completed featured works use real crawlable <a> links to static project pages.
  // The existing 3D controller still focuses side cards on click before navigation.
  const curated = document.querySelector(".project-grid");
  const prepareProjectTransition = card => {
    const src = card?.querySelector("img");
    if (src && !motionQuery.matches) src.style.viewTransitionName = "project-hero";
    try { window.sessionStorage.setItem("massyne:skip-intro-once", "yes"); } catch (_) {}
  };
  const navigateToCase = card => {
    const slug = card?.dataset.caseStudy;
    if (!slug) return;
    prepareProjectTransition(card);
    const project = (window.MASSYNE_PROJECTS || []).find(item => item.slug === slug);
    const destination = project?.staticPage === false
      ? "project.html?work=" + encodeURIComponent(slug)
      : "projects/" + encodeURIComponent(slug) + ".html";
    window.location.assign(new URL(destination, document.baseURI).href);
  };
  curated?.querySelectorAll(".project[data-case-study]").forEach(card => {
    card.addEventListener("click", event => {
      // Native title link is important for search engines and keyboard access.
      if (event.target.closest("a.project-card-anchor")) {
        prepareProjectTransition(card);
        return;
      }
      navigateToCase(card);
    });
    card.addEventListener("keydown", event => {
      if (event.target.closest("a")) return; // Native link owns its own Enter key.
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        if (curated.dataset.view !== "3d" || card.classList.contains("is-carousel-active")) {
          navigateToCase(card);
        }
      }
    });
  });

  // Serve compact WebP thumbnails for Archive cards; keep originals for the viewer.
  const archiveGrid = document.querySelector("#archive .archive-grid");
  const optimizeArchiveThumbs = root => {
    if (!root) return;
    root.querySelectorAll(".archive-item img").forEach(image => {
      if (image.dataset.thumbOptimized === "true") return;
      const original = image.dataset.fullSrc || image.currentSrc || image.src;
      if (!original || !/^https?:/i.test(original) || original.includes("wsrv.nl")) return;
      image.dataset.fullSrc = original;
      image.dataset.thumbOptimized = "true";
      image.loading = "lazy";
      image.decoding = "async";
      image.fetchPriority = "low";
      const proxy = width => "https://wsrv.nl/?url=" + encodeURIComponent(original) + "&w=" + width + "&fit=inside&output=webp&q=76";
      image.sizes = "(max-width: 640px) 88vw, (max-width: 1100px) 44vw, 30vw";
      image.srcset = proxy(360) + " 360w, " + proxy(640) + " 640w";
      image.src = proxy(640);
      image.addEventListener("error", () => {
        if (image.dataset.thumbFallback === "true") return;
        image.dataset.thumbFallback = "true";
        image.removeAttribute("srcset");
        image.src = original;
      }, { once: true });
    });
  };
  optimizeArchiveThumbs(archiveGrid);
  if (archiveGrid && "MutationObserver" in window) {
    const archiveThumbObserver = new MutationObserver(() => optimizeArchiveThumbs(archiveGrid));
    archiveThumbObserver.observe(archiveGrid, { childList: true, subtree: true });
  }

  // Accessible archive gallery preview with smooth zoom and previous/next controls.
  const dialog = document.querySelector(".lightbox");
  const previewImage = dialog?.querySelector("img");
  const previewLabel = dialog?.querySelector("p");
  const closePreview = dialog?.querySelector(".lightbox-close");
  const prevPreview = dialog?.querySelector(".lightbox-prev");
  const nextPreview = dialog?.querySelector(".lightbox-next");
  let previewItems = [];
  let previewIndex = -1;
  let previewTrigger = null;
  const imageOpeners = Array.from(document.querySelectorAll(".image-open:not(.project-grid .project)"));
  const showPreview = index => {
    const item = previewItems[index];
    const image = item?.querySelector("img");
    if (!image || !dialog || !previewImage) return;
    previewIndex = index;
    const archivePreview = Boolean(item.closest("#archive .archive-grid"));
    dialog.classList.toggle("archive-fullscreen", archivePreview);
    previewImage.classList.remove("is-changing");
    void previewImage.offsetWidth;
    previewImage.src = image.dataset.fullSrc || image.currentSrc || image.src;
    previewImage.alt = image.alt;
    previewImage.classList.add("is-changing");
    if (previewLabel) previewLabel.textContent = image.alt + " — " + (index + 1) + " of " + previewItems.length;
    [prevPreview, nextPreview].forEach(button => {
      if (button) button.hidden = previewItems.length < 2;
    });
    if (!dialog.open) {
      dialog.showModal();
      closePreview?.focus();
    }
  };
  const stepPreview = direction => {
    if (previewItems.length < 2) return;
    showPreview((previewIndex + direction + previewItems.length) % previewItems.length);
  };
  imageOpeners.forEach(item => {
    const open = () => {
      const gallery = item.closest(".project-grid, .identity-gallery, .self-brand, .archive-grid") || item.parentElement;
      previewItems = Array.from(gallery?.querySelectorAll(".image-open") || [item]).filter(figure => !figure.hidden && !figure.classList.contains("is-hidden"));
      previewTrigger = item;
      showPreview(Math.max(0, previewItems.indexOf(item)));
    };
    item.setAttribute("tabindex", "0");
    item.setAttribute("role", "button");
    if (!item.hasAttribute("aria-label")) item.setAttribute("aria-label", "Preview " + (item.querySelector("img")?.alt || "artwork"));
    item.addEventListener("click", open);
    item.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open();
      }
    });
  });
  closePreview?.addEventListener("click", () => dialog.close());
  prevPreview?.addEventListener("click", () => stepPreview(-1));
  nextPreview?.addEventListener("click", () => stepPreview(1));
  dialog?.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
  dialog?.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault(); stepPreview(1);
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault(); stepPreview(-1);
    }
  });
  dialog?.addEventListener("close", () => {
    dialog.classList.remove("archive-fullscreen");
    previewImage?.classList.remove("is-changing");
    previewTrigger?.focus();
    previewItems = []; previewIndex = -1; previewTrigger = null;
  });

  // Curated Works view switching is provided by curated-3d.js.

  // Opt-in section reveals: hidden state is added only when observation is supported.
  const targets = [...document.querySelectorAll(".section-head, .identity-top, .about > div, .contact > h2, .spotlight-head, .spotlight-card")];
  let revealObserver;
  const resetReveals = () => {
    revealObserver?.disconnect();
    targets.forEach(el => el.classList.remove("reveal-pending"));
    targets.forEach(el => el.classList.add("reveal-visible"));
  };
  const setupReveals = () => {
    if (motionQuery.matches || !("IntersectionObserver" in window)) {
      resetReveals();
      return;
    }
    revealObserver?.disconnect();
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.remove("reveal-pending");
          entry.target.classList.add("reveal-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: .08, rootMargin: "0px 0px 40px 0px" });
    targets.forEach(el => {
      el.classList.remove("reveal-visible");
      el.classList.add("reveal-pending");
      revealObserver.observe(el);
    });
  };
  setupReveals();
  motionQuery.addEventListener?.("change", event => {
    if (event.matches) resetReveals();
    else setupReveals();
  });
})();

