/*
  MASSYNE — HOME HERO liquid distortion.

  A small, dependency-free water-ripple refraction applied ONLY to the existing
  HERO portrait image (`.hero-v2-portrait picture img`). It works through an SVG
  displacement filter, so the cross-origin portrait is warped by the browser's
  own raster pipeline and no pixels are ever read. The ripple follows the mouse,
  settles back to the untouched image, and costs nothing while the pointer is away.
*/
(() => {
  "use strict";

  const figure = document.querySelector(".hero-v2-portrait");
  const image = figure ? figure.querySelector("picture img") : null;
  if (!figure || !image) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const FILTER_ID = "massyne-hero-liquid";
  const RIPPLE_RADIUS = 120;   // px — the soft water ring around the cursor
  const MAX_DISPLACEMENT = 13; // px — peak refraction at full pointer speed
  const IDLE_DELAY = 200;      // ms without movement before the water settles

  let host = null;
  let lens = null;
  let ripple = null;
  let baseFilter = "";
  let lensSize = 0;
  let lensUri = "";

  let frame = 0;
  let running = false;
  let hovering = false;
  let amplitude = 0;
  let energy = 0;
  let lastMoveAt = 0;
  let lastX = 0;
  let lastY = 0;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;

  function supported() {
    return typeof SVGFEDisplacementMapElement !== "undefined" && typeof SVGFEImageElement !== "undefined";
  }

  /* The ripple map: a neutral grey field (no displacement) with concentric
     white/black rings in the middle, so only the area near the cursor moves. */
  function buildLens(size) {
    const radius = Math.max(0.02, Math.min(0.45, RIPPLE_RADIUS / size));
    const ring = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 1000 1000">',
      '<defs><radialGradient id="ripple" cx="50%" cy="50%" r="' + (radius * 100).toFixed(3) + '%">',
      '<stop offset="0" stop-color="#ffffff"/>',
      '<stop offset="0.22" stop-color="#0d0d0d"/>',
      '<stop offset="0.44" stop-color="#ffffff"/>',
      '<stop offset="0.66" stop-color="#141414"/>',
      '<stop offset="0.86" stop-color="#7c7c7c"/>',
      '<stop offset="1" stop-color="#808080"/>',
      '</radialGradient></defs>',
      '<rect width="1000" height="1000" fill="#808080"/>',
      '<rect width="1000" height="1000" fill="url(#ripple)"/>',
      '</svg>'
    ].join('');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ring);
  }

  function measure() {
    const rect = figure.getBoundingClientRect();
    const width = rect.width || image.clientWidth;
    const height = rect.height || image.clientHeight;
    if (!width || !height) return false;
    const nextSize = Math.ceil(Math.hypot(width, height)) * 2;
    if (nextSize !== lensSize) {
      lensSize = nextSize;
      lensUri = buildLens(lensSize);
      lens.setAttribute('href', lensUri);
      lens.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', lensUri);
      lens.setAttribute('width', String(lensSize));
      lens.setAttribute('height', String(lensSize));
    }
    return true;
  }

  function build() {
    if (host) return true;
    host = document.createElement('div');
    host.className = 'hero-liquid-defs';
    host.setAttribute('aria-hidden', 'true');
    host.innerHTML = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" focusable="false" aria-hidden="true">',
      '<filter id="' + FILTER_ID + '" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">',
      '<feTurbulence type="fractalNoise" baseFrequency="0.013 0.018" numOctaves="2" seed="9" result="surface"/>',
      '<feDisplacementMap in="SourceGraphic" in2="surface" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="water"/>',
      '<feImage id="' + FILTER_ID + '-lens" preserveAspectRatio="none" result="lens"/>',
      '<feDisplacementMap id="' + FILTER_ID + '-ripple" in="water" in2="lens" scale="0" xChannelSelector="R" yChannelSelector="G"/>',
      '</filter>',
      '</svg>'
    ].join('');
    document.body.appendChild(host);
    lens = host.querySelector('#' + FILTER_ID + '-lens');
    ripple = host.querySelector('#' + FILTER_ID + '-ripple');
    if (!lens || !ripple) {
      host.remove();
      host = null;
      return false;
    }
    return measure();
  }

  function tick(now) {
    const idle = now - lastMoveAt > IDLE_DELAY;
    if (idle) hovering = false;

    /* Faster pointer strokes make a slightly deeper ripple, slow ones stay gentle. */
    const target = hovering ? MAX_DISPLACEMENT * (0.4 + 0.6 * energy) : 0;
    amplitude += (target - amplitude) * 0.12;
    energy *= 0.93;

    currentX += (targetX - currentX) * 0.25;
    currentY += (targetY - currentY) * 0.25;

    const half = lensSize / 2;
    lens.setAttribute('x', (currentX - half).toFixed(1));
    lens.setAttribute('y', (currentY - half).toFixed(1));
    ripple.setAttribute('scale', amplitude.toFixed(2));

    if (!hovering && amplitude < 0.08) {
      stop();
      return;
    }
    frame = window.requestAnimationFrame(tick);
  }

  function start() {
    if (running || reducedMotion.matches) return;
    if (!build()) return;
    if (!baseFilter) {
      const computed = window.getComputedStyle(image).filter;
      baseFilter = computed && computed !== 'none' ? computed : '';
    }
    running = true;
    image.style.willChange = 'filter';
    image.style.filter = ('url(#' + FILTER_ID + ') ' + baseFilter).trim();
    frame = window.requestAnimationFrame(tick);
  }

  /* Back to the untouched image: nothing is left applied, nothing keeps running. */
  function stop() {
    running = false;
    hovering = false;
    amplitude = 0;
    energy = 0;
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
    image.style.filter = '';
    image.style.willChange = '';
    if (lens) {
      lens.setAttribute('x', '0');
      lens.setAttribute('y', '0');
    }
    if (ripple) ripple.setAttribute('scale', '0');
  }

  function onPointerEnter(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    targetX = targetY = currentX = currentY = 0;
    start();
  }

  function onPointerMove(event) {
    if (event.pointerType && event.pointerType !== 'mouse') return;
    const rect = figure.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    targetX = event.clientX - rect.left;
    targetY = event.clientY - rect.top;

    if (!running) {
      currentX = targetX;
      currentY = targetY;
      start();
    }

    const now = performance.now();
    if (lastMoveAt) {
      const distance = Math.hypot(event.clientX - lastX, event.clientY - lastY);
      const elapsed = Math.max(8, now - lastMoveAt);
      energy = Math.min(1, energy + distance / (elapsed * 0.9) * 0.35);
    }
    lastMoveAt = now;
    lastX = event.clientX;
    lastY = event.clientY;
    hovering = true;
  }

  function onPointerLeave() {
    hovering = false;
    energy = 0;
  }

  function onResize() {
    if (running) measure();
  }

  function onReducedMotionChange() {
    if (reducedMotion.matches) {
      stop();
      detach();
    } else {
      attach();
    }
  }

  let attached = false;
  function attach() {
    if (attached) return;
    attached = true;
    figure.addEventListener('pointerenter', onPointerEnter, { passive: true });
    figure.addEventListener('pointermove', onPointerMove, { passive: true });
    figure.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
  }

  function detach() {
    if (!attached) return;
    attached = false;
    figure.removeEventListener('pointerenter', onPointerEnter);
    figure.removeEventListener('pointermove', onPointerMove);
    figure.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('resize', onResize);
  }

  function teardown() {
    stop();
    detach();
    if (host) host.remove();
    host = lens = ripple = null;
    lensSize = 0;
    lensUri = '';
    baseFilter = '';
  }

  if (reducedMotion.matches || !supported()) return;

  attach();
  reducedMotion.addEventListener?.('change', onReducedMotionChange);
  window.addEventListener('pagehide', teardown, { once: true });
})();
