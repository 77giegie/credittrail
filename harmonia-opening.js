(() => {
  'use strict';

  const threshold = .20;
  const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

  function showSea(board, returnDirection, onClose) {
    const root = document.documentElement;
    const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const events = new AbortController();
    const listen = {signal: events.signal};
    const entry = document.createElement('div');
    entry.className = 'ha-sea-entry';
    entry.innerHTML = `
      <div class="ha-sea-print" aria-hidden="true">
        <div class="ha-sea-ocean"></div>
        <div class="ha-sea-flock">
          <i class="ha-sea-gull ha-gull-far"></i>
          <i class="ha-sea-gull ha-gull-lead"></i>
          <i class="ha-sea-gull ha-gull-near"></i>
        </div>
      </div>
      <canvas class="ha-sea-water" aria-hidden="true"></canvas>
      <button type="button" class="ha-sea-grip" aria-keyshortcuts="ArrowLeft ArrowRight Enter Space">
        <span class="ha-sea-guide">
          <span class="ha-sea-hint"></span>
          <span class="ha-sea-gauge" aria-hidden="true"><i></i></span>
        </span>
      </button>`;
    document.body.append(entry);
    const print = entry.querySelector('.ha-sea-print');
    const waves = window.HarmoniaOpeningWaves?.mount(entry.querySelector('.ha-sea-ocean'), quiet);
    const gulls = window.HarmoniaGullFlight?.mount(entry.querySelector('.ha-sea-flock'), quiet);
    const water = entry.querySelector('.ha-sea-water');
    const grip = entry.querySelector('.ha-sea-grip');
    const hint = entry.querySelector('.ha-sea-hint');
    const locked = [board.closest('main'), document.querySelector('.degree-header'), document.querySelector('#skip-ledger')]
      .filter(node => node && !node.inert);
    for (const node of locked) node.inert = true;
    const surf = window.HarmoniaSurf;
    let drawWater, active, frame = 0, value = 0, keyboard = false;
    let width = entry.clientWidth, height = entry.clientHeight;
    let phase = returnDirection ? 'returning' : 'waiting';
    let exitDirection;
    root.dataset.harmoniaOpening = phase;
    function scrollToTop() {
      if (window.scrollY) window.scrollTo({top: 0, behavior: 'instant'});
    }

    function state(next) {
      phase = next;
      root.dataset.harmoniaOpening = next;
    }
    function update() {
      if (phase === 'done') return;
      const t = window.CampusI18n.t;
      hint.textContent = t('向左或向右拖动浪花，进入学分志', 'Drag the surf left or right to open your logbook.');
      grip.setAttribute('aria-label', t('拖动浪花进入学分志，也可以按左、右方向键或回车键',
        'Open your logbook. Drag the surf or press either arrow key or Enter.'));
    }

    function render(signed) {
      value = signed;
      const p = Math.abs(signed);
      const direction = signed < 0 ? -1 : 1;
      const pull = clamp(signed / threshold, -1, 1);
      entry.style.setProperty('--ha-gauge-pull', pull * 48 + 'px');
      entry.style.setProperty('--ha-guide-ink', String(1 - clamp((p - .013) / .23, 0, 1)));
      // Let the reader lift the printed waves before the incoming page's tide breaks.
      const wash = phase === 'returning' || keyboard ? p : Math.max(0, (p - threshold) / (1 - threshold));
      if (wash < .0001 || quiet.matches) {
        print.style.clipPath = '';
        water.hidden = true;
        return;
      }
      water.hidden = false;
      water.style.transform = direction < 0 ? 'scaleX(-1)' : '';
      if (surf && !drawWater) drawWater = surf.make(water);
      if (drawWater) drawWater(wash);
      const depth = surf ? surf.band(width) : width * .24;
      const border = [];
      const steps = Math.max(12, Math.ceil(height / 17));
      for (let i = 0; i <= steps; i++) {
        const y = height * i / steps;
        const crest = surf ? surf.edge(wash, y, width, height) : wash * (width + depth) + Math.sin(i * .45) * 8;
        const cut = crest - depth * .40;
        border.push((direction > 0 ? cut : width - cut).toFixed(1) + 'px ' + y.toFixed(1) + 'px');
      }
      const bank = direction > 0 ? '100%' : '0';
      print.style.clipPath = 'polygon(' + border.join(',') + ',' + bank + ' 100%,' + bank + ' 0)';
    }
    function finish(focus = false) {
      if (phase === 'done') return;
      phase = 'done';
      events.abort();
      cancelAnimationFrame(frame);
      active = null;
      waves?.destroy();
      gulls?.destroy();
      drawWater?.dispose?.();
      drawWater = null;
      water.width = water.height = 1;
      entry.remove();
      delete root.dataset.harmoniaOpening;
      for (const node of locked) node.inert = false;
      onClose(exitDirection);
      if (focus && !document.hidden && !document.querySelector('dialog[open]')) {
        const target = returnDirection ? board.querySelector('.ha-return-shore') :
          board.querySelector('.ha-cover-actions button:not([hidden])');
        target?.focus({preventScroll: true});
      }
    }
    function animate(to, duration, done) {
      cancelAnimationFrame(frame);
      const from = value, start = performance.now();
      function step(now) {
        const time = clamp((now - start) / duration, 0, 1);
        const eased = phase === 'returning' ? time * time * (3 - 2 * time) :
          to === 0 ? 1 - (1 - time) ** 3 : time * (1.68 - .68 * time);
        render(from + (to - from) * eased);
        if (time < 1) frame = requestAnimationFrame(step);
        else { frame = 0; done(); }
      }
      frame = requestAnimationFrame(step);
    }
    function enter(direction, byKey = false) {
      if (phase === 'returning' || phase === 'entering' || phase === 'done') return;
      active = null;
      waves?.release();
      keyboard = byKey;
      exitDirection = direction;
      state('entering');
      if (quiet.matches || document.hidden) { finish(keyboard); return; }
      animate(direction, byKey ? 850 : 710, () => finish(keyboard));
    }
    function returnWave() {
      if (phase !== 'dragging') return;
      active = null;
      waves?.release();
      if (quiet.matches || Math.abs(value) < .002) { render(0); state('waiting'); return; }
      state('settling');
      animate(0, 330, () => state('waiting'));
    }
    function move(event) {
      if (phase !== 'dragging' || event.pointerId !== active?.id) return;
      const dx = (event.clientX - active.start) / width;
      waves?.drag(event.clientX, event.clientY);
      // Picking the foam up again during its ebb preserves its current position,
      // but the distance required to enter is always measured from the new press.
      const takeUp = 1 - Math.min(1, Math.abs(dx) / threshold);
      render(clamp(dx + active.pickup * takeUp, -threshold, threshold));
      if (Math.abs(dx) >= threshold) enter(Math.sign(dx));
    }
    grip.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || active || (phase !== 'waiting' && phase !== 'settling')) return;
      cancelAnimationFrame(frame);
      active = {id: event.pointerId, start: event.clientX, pickup: value};
      waves?.press(event.clientX, event.clientY);
      state('dragging');
      grip.setPointerCapture(event.pointerId);
    }, listen);
    grip.addEventListener('pointermove', move, listen);
    grip.addEventListener('pointerup', event => {
      if (event.pointerId !== active?.id) return;
      move(event);
      returnWave();
    }, listen);
    for (const type of ['pointercancel','lostpointercapture']) {
      grip.addEventListener(type, e => { if (e.pointerId === active?.id) returnWave(); }, listen);
    }
    grip.addEventListener('dragstart', event => event.preventDefault(), listen);
    grip.addEventListener('click', event => {
      // A physical click cannot substitute for the requested drag; native
      // keyboard and assistive-technology activation use detail zero.
      if (event.detail === 0) enter(1, true);
    }, listen);
    document.addEventListener('keydown', event => {
      if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Escape' && phase === 'dragging') { returnWave(); return; }
      if (!['ArrowLeft','ArrowRight','Enter',' '].includes(event.key)) return;
      if (document.activeElement !== grip && document.activeElement !== document.body) return;
      event.preventDefault();
      if (!event.repeat) enter(event.key === 'ArrowLeft' ? -1 : 1, true);
    }, listen);

    function readyAtSea() {
      render(0);
      scrollToTop();
      state('waiting');
    }
    function reset() {
      if (phase === 'entering') { finish(keyboard); return; }
      cancelAnimationFrame(frame);
      active = null;
      waves?.reset();
      width = entry.clientWidth;
      height = entry.clientHeight;
      readyAtSea();
    }
    window.addEventListener('resize', reset, listen);
    window.addEventListener('hashchange', () => finish(), listen);
    window.addEventListener('degree:course-saved', () => finish(), listen);
    document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); }, listen);
    quiet.addEventListener('change', reset, listen);
    update();
    if (returnDirection) grip.focus({preventScroll: true});
    if (returnDirection && !quiet.matches && !document.hidden) {
      render(returnDirection);
      animate(0, 810, readyAtSea);
    } else {
      readyAtSea();
    }
    return {update, destroy: finish};
  }

  function mount(board, sectionLink) {
    let scene = null;
    let lastDirection = 1;
    function open(returnDirection) {
      if (scene) return;
      scene = showSea(board, returnDirection, direction => {
        if (direction) lastDirection = direction;
        scene = null;
      });
    }
    if (!sectionLink) open(0);
    return {
      returnToSea() { open(lastDirection); },
      update() { scene?.update(); },
      destroy() { scene?.destroy(); }
    };
  }

  window.HarmoniaOpening = {mount};
})();
