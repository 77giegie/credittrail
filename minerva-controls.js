(() => {
  'use strict';

  const controls = 'button:not(.mv-arrival-enter),summary,[role="button"],[role="tab"],a.btn,.degree-brand,.skip-link,.college-follow,.gr-ack,select';
  const scrollAreas = 'dialog[open],.mv-items';
  const clamp = n => Math.max(0, Math.min(1, n));

  function progress(offset, extent, height) {
    if (extent <= 0) return 0;
    // Give the first screen of even a long, expanded course catalogue a visible shift.
    const fraction = clamp(offset / extent);
    const early = Math.min(height, extent);
    return .55 * fraction + .45 * Math.log1p(fraction * extent / early) / Math.log1p(extent / early);
  }

  // Each control frames a different part of the same seamless pigment field.
  // Derive the crop from the action rather than its translated caption.
  function placeCrop(el) {
    const key = el.id || Object.values(el.dataset).join('/') || el.className ||
      String(Array.prototype.indexOf.call(el.parentElement?.children || [], el));
    let seed = 5381;
    for (const char of key) seed = (Math.imul(seed, 33) ^ char.charCodeAt(0)) >>> 0;
    el.style.setProperty('--mv-crop-x', (seed % 191) + '%');
    el.style.setProperty('--mv-crop-y', ((seed >>> 8) % 157) + '%');
  }

  function mount() {
    const page = document.documentElement;
    const header = document.querySelector('.degree-header');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const forced = matchMedia('(forced-colors: active)');
    const tracked = new Set(), visible = new Set(), regions = new Set();
    let dirty = true, frame = 0, destroyed = false;
    let glowingControl = null, dimTimer = 0;

    function dim() {
      clearTimeout(dimTimer);
      glowingControl?.removeAttribute('data-mv-lit');
      glowingControl = null;
    }
    function illuminate(event) {
      if (reduced.matches || forced.matches) return;
      const control = event.target.closest?.('button.mv-scroll-control,summary.mv-scroll-control,a.btn.mv-scroll-control');
      if (!control || control.disabled || control.inert) return;
      dim();
      glowingControl = control;
      control.setAttribute('data-mv-lit', '');
      dimTimer = setTimeout(dim, 220);
    }

    function schedule() {
      if (!frame && !destroyed) frame = requestAnimationFrame(paint);
    }
    const intersection = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (isIntersecting && tracked.has(target)) visible.add(target);
        else if (visible.delete(target)) {
          target.style.removeProperty('--mv-reveal-scale');
          target.style.removeProperty('--mv-reveal-rise');
        }
      }
      schedule();
    }, {rootMargin: '36px'});
    const sizes = new ResizeObserver(schedule);
    sizes.observe(document.body);

    function resetControl(el) {
      el.classList.remove('mv-scroll-control');
      el.style.removeProperty('--mv-crop-x');
      el.style.removeProperty('--mv-crop-y');
      el.style.removeProperty('--mv-reveal-scale');
      el.style.removeProperty('--mv-reveal-rise');
    }
    function resetColor(el) {
      el.style.removeProperty('--mv-tone');
      el.style.removeProperty('--mv-tone-end');
      el.style.removeProperty('--mv-flow-x');
      el.style.removeProperty('--mv-flow-y');
    }
    function collect() {
      dirty = false;
      for (const el of tracked) {
        if (el.isConnected) continue;
        intersection.unobserve(el);
        visible.delete(el);
        tracked.delete(el);
        resetControl(el);
      }
      for (const el of document.querySelectorAll(controls)) {
        if (tracked.has(el)) continue;
        tracked.add(el);
        placeCrop(el);
        el.classList.add('mv-scroll-control');
        intersection.observe(el);
      }
      const nextRegions = new Set(document.querySelectorAll(scrollAreas));
      for (const region of regions) {
        if (nextRegions.has(region)) continue;
        sizes.unobserve(region);
        regions.delete(region);
        resetColor(region);
      }
      for (const region of nextRegions) {
        if (regions.has(region)) continue;
        regions.add(region);
        sizes.observe(region);
      }
    }

    function put(el, key, value) {
      if (el.style.getPropertyValue(key) !== value) el.style.setProperty(key, value);
    }
    function paint() {
      frame = 0;
      if (dirty) collect();
      const height = Math.max(1, window.innerHeight), width = Math.max(1, window.innerWidth);
      const quiet = reduced.matches || forced.matches;
      const documentPhase = quiet ? 0 : progress(window.scrollY, page.scrollHeight - height, height);
      const palettes = [[page, documentPhase]];
      const bounds = new Map();
      for (const region of regions) {
        const box = region.getBoundingClientRect();
        bounds.set(region, [Math.max(0, box.top), Math.min(height, box.bottom)]);
        const local = quiet ? 0 : progress(region.scrollTop, region.scrollHeight - region.clientHeight, Math.max(1, region.clientHeight));
        palettes.push([region, documentPhase + local]);
      }

      const faces = [];
      for (const el of visible) {
        let scale = 1, rise = 0;
        if (!quiet && !header?.contains(el)) {
          const rect = el.getBoundingClientRect();
          const [top, bottom] = bounds.get(el.closest(scrollAreas)) || [0, height];
          const span = Math.max(1, bottom - top);
          const middle = rect.top + Math.min(rect.height * .5, 35);
          const stagger = .05 * clamp((rect.left + rect.width * .5) / width);
          // Enter from either edge; the small overshoot settles before the reader reaches the control.
          const t = clamp(Math.min((bottom - middle) / span / .32 - stagger, (middle - top) / span / .17));
          const settle = 1 - t, rebound = Math.sin(Math.PI * t) * settle;
          scale = 1 - .17 * settle * settle + .11 * rebound;
          rise = (middle > (top + bottom) / 2 ? 1 : -1) * (7 * settle * settle - 9 * rebound);
        }
        faces.push([el, scale.toFixed(3), rise.toFixed(2) + 'px']);
      }
      for (const [el, phase] of palettes) {
        const angle = phase * 2 * Math.PI;
        // Scroll advances both axes of the crop. A small cross-current makes
        // the ribbons drift sideways before they curl back along the rim.
        put(el, '--mv-flow-x', (phase * 428 + 8 * Math.sin(angle)).toFixed(2) + '%');
        put(el, '--mv-flow-y', (phase * 153 + 16 * Math.sin(2 * angle)).toFixed(2) + '%');
        put(el, '--mv-tone', 'hsl(' + (263 + phase * 356).toFixed(1) + ' 34% 33%)');
        put(el, '--mv-tone-end', 'hsl(' + (285 + phase * 356).toFixed(1) + ' 48% 64%)');
      }
      for (const [el, scale, rise] of faces) {
        put(el, '--mv-reveal-scale', scale);
        put(el, '--mv-reveal-rise', rise);
      }
      header?.toggleAttribute('data-mv-scrolled', window.scrollY > 20);
    }

    const tree = new MutationObserver(records => {
      // Updating a matrix number or a form message alone does not create a control.
      if (records.some(r => r.type === 'attributes' ||
          [...r.addedNodes, ...r.removedNodes].some(n => n.nodeType === Node.ELEMENT_NODE))) {
        dirty = true;
        schedule();
      }
    });
    tree.observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['open','hidden']});
    document.addEventListener('click', illuminate, true);
    document.addEventListener('scroll', schedule, {capture:true, passive:true});
    window.addEventListener('resize', schedule);
    reduced.addEventListener('change', schedule);
    forced.addEventListener('change', schedule);
    paint();

    return {destroy() {
      destroyed = true;
      tree.disconnect();
      sizes.disconnect();
      intersection.disconnect();
      document.removeEventListener('click', illuminate, true);
      dim();
      document.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
      reduced.removeEventListener('change', schedule);
      forced.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
      for (const el of tracked) resetControl(el);
      for (const el of regions) resetColor(el);
      resetColor(page);
      header?.removeAttribute('data-mv-scrolled');
    }};
  }

  window.MinervaControls = {mount};
})();
