(() => {
  'use strict';

  const inkPath = 'M4 12.1 C17 14.7 29 8.7 45 8.2 S71 10.9 84 10.3 S102 6.2 116 5.5';
  let nextMark = 0;

  function makeMark(kind) {
    const mark = document.createElement('span');
    mark.className = 'ds-brush-mark';
    mark.dataset.kind = kind;
    mark.setAttribute('aria-hidden', 'true');
    const id = 'duan-ink-' + ++nextMark;
    // Fine gaps cut through the ink, revealing the actual coloured paper below.
    // The reveal mask and the brush tip follow the same centreline.
    mark.innerHTML = `<svg viewBox="0 0 120 19" focusable="false" aria-hidden="true">
      <defs>
        <mask id="${id}-rough" x="0" y="0" width="120" height="19" maskUnits="userSpaceOnUse">
          <rect width="120" height="19" fill="white"/>
          <g fill="black">
            <path d="M17 13.1 Q25 12.1 34 10.4 Q27 12.6 17 13.1Z M27 11.2 Q33 9.1 45 8.8 Q34 10 27 11.2Z"/>
            <path d="M42 7.7 Q48 7.1 55 7.9 Q46 7.7 42 7.7Z M46 9.55 Q53 9.1 66 10.5 Q56 10 46 9.55Z"/>
            <path d="M67 10.35 Q78 11.5 91 9.1 Q81 12 67 10.35Z M74 11.8 Q82 12 90 10.7 Q81 12.6 74 11.8Z"/>
            <path d="M90 9.3 Q103 5.8 112 5.7 Q103 6.7 90 9.3Z"/>
          </g>
        </mask>
        <mask id="${id}-write" x="-3" y="-3" width="129" height="26" maskUnits="userSpaceOnUse">
          <path class="ds-ink-reveal" d="${inkPath}" pathLength="1" fill="none" stroke="white" stroke-width="10" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="1"/>
        </mask>
      </defs>
      <g mask="url(#${id}-write)">
        <g mask="url(#${id}-rough)" fill="currentColor">
          <path d="M3 11.8 Q5 10.9 9 11 Q15 12.5 28 9.4 Q41 5 54 6.2 Q74 8.5 84 8.35 Q94 8.1 101 6.3 L116.9 5 Q113 5.6 109 6.6 Q116 5.4 118 5.5 Q107 7.1 98 9.3 Q85 13.6 76 13.2 Q61 13 51 10.9 Q37 9.8 23 13.3 Q11 15.9 5.8 14.4 Q3.4 13.5 3 11.8Z"/>
          <path d="M11 15.15 Q19 15.8 28 12.9 Q18 16.8 11 15.15Z M36 7.3 Q47 4.6 58 6.3 Q46 5.7 36 7.3Z M91 11 Q102 7.4 114 6.9 Q103 8.2 91 11Z" opacity=".58"/>
        </g>
      </g>
    </svg>`;
    return mark;
  }

  function makePen(svg) {
    const id = 'duan-pen-' + nextMark;
    svg.insertAdjacentHTML('beforeend', `<g class="ds-brush-body">
      <defs>
        <linearGradient id="${id}-b" x2="1" y2="0" gradientUnits="objectBoundingBox">
          <stop stop-color="#5e4227"/><stop offset=".23" stop-color="#ad8040"/><stop offset=".44" stop-color="#e5c987"/><stop offset=".65" stop-color="#cab070"/><stop offset=".87" stop-color="#967140"/><stop offset="1" stop-color="#605039"/>
        </linearGradient>
        <linearGradient id="${id}-h" x2=".94" y2=".24">
          <stop stop-color="#d9c6a3"/><stop offset=".23" stop-color="#b1a188"/><stop offset=".55" stop-color="#725f4f"/><stop offset=".82" stop-color="#483e35"/><stop offset="1" stop-color="#242b27"/>
        </linearGradient>
      </defs>
      <path d="M-2.7 -83 Q-5 -92 -.2 -94 Q5 -92 1.5 -84" fill="none" stroke="#5c4131" stroke-width="1.1"/>
      <path d="M-3.1 -83.1 Q0 -85 3.3 -82.8 L3.3 -24.5 L-3.25 -24.3Z" fill="url(#${id}-b)" stroke="#5c4b35" stroke-width=".65"/>
      <path d="M-1.8 -80.5 Q-.7 -70 -1.4 -61 T-1.2 -29 M1.6 -76 Q1 -62 1.5 -56" fill="none" stroke="#735936" stroke-width=".45" opacity=".6"/>
      <path d="M-3.3 -68 Q0 -67.1 3.45 -68 M-3.3 -46.3 Q0 -45.3 3.45 -46.3" fill="none" stroke="#81633c" stroke-width="1.1"/>
      <path d="M-3.3 -67 Q0 -66 3.45 -67 M-3.3 -45.2 Q0 -44.4 3.45 -45.2" fill="none" stroke="#dfbd77" stroke-width=".8"/>
      <path d="M-3.65 -28 L3.6 -28 L4.1 -21.4 Q0 -20 -4.2 -21.4Z" fill="#393b33" stroke="#302b24" stroke-width=".65"/>
      <path d="M-3.7 -27.3 Q0 -26.7 3.6 -27.3 M-4 -22.1 Q0 -21.4 3.9 -22.1" fill="none" stroke="#c3a572" stroke-width="1.1"/>
      <path d="M-4.1 -21.3 Q0 -19.9 4 -21.3 C5.2 -15.6 2.3 -10.6 1.5 -6.3 L0 0 C-1.2 -7 -6.4 -12.2 -4.1 -21.3Z" fill="url(#${id}-h)"/>
      <path d="M-3.4 -12.8 L-1.5 -10.7 L-.8 -12.4 L.1 -10.1 L1.2 -12 L1.7 -10 L3.6 -14 C2.7 -8.7 .9 -4.4 0 0 C-.9 -5.6 -2.6 -9.1 -3.4 -12.8Z" fill="#27322d"/>
      <path d="M-2.7 -20 Q-3.8 -14 -1.35 -8 M-.8 -19 Q-1.6 -15 -.9 -12 M2 -19 Q2.9 -16 1.4 -12" fill="none" stroke="#e0cbb0" stroke-width=".44" opacity=".82"/>
    </g>`);
    return svg.lastElementChild;
  }

  function mount(stage) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const abort = new AbortController();
    const live = document.createElement('span');
    live.className = 'sr-only';
    live.setAttribute('role', 'status');
    stage.append(live);
    let frame = 0, timer = 0, mark, note, nib, reveal;

    function cancel() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      mark?.remove();
      note?.remove();
      mark = note = nib = reveal = null;
      live.textContent = '';
    }

    function finish() {
      cancelAnimationFrame(frame);
      reveal?.setAttribute('stroke-dashoffset', '0');
      nib?.remove();
      nib = null;
      if (mark) mark.dataset.phase = 'dry';
    }

    function write(kind, parent) {
      mark = makeMark(kind);
      parent.append(mark);
      const svg = mark.firstElementChild;
      reveal = svg.querySelector('.ds-ink-reveal');
      if (reduced.matches) {
        finish();
        return;
      }
      nib = makePen(svg);
      const length = reveal.getTotalLength();
      const bounds = mark.getBoundingClientRect();
      const tilt = bounds.left + bounds.width / 2 > innerWidth / 2 ? -26 : 26;
      const duration = kind === 'saved' ? 1100 : 840;
      const started = performance.now();

      function draw(now) {
        // Lift and set the brush before and after the writing phase. During contact
        // its pointed tip is at the path position used to uncover the deposited ink.
        const elapsed = Math.max(0, (now - started) / duration);
        const travel = Math.min(1, Math.max(0, (elapsed - .14) / .66));
        const written = (1 - Math.cos(Math.PI * travel)) / 2;
        const raise = Math.max(0, 1 - elapsed / .14, (elapsed - .8) / .2);
        const tip = reveal.getPointAtLength(written * length);
        const angle = tilt + Math.sin(written * Math.PI * 1.65) * 6;
        const lift = Math.min(1, raise);
        nib.setAttribute('transform', 'translate(' + tip.x + ' ' + (tip.y - lift * 10) + ') rotate(' + angle + ')');
        nib.setAttribute('opacity', String(1 - lift));
        reveal.setAttribute('stroke-dashoffset', String(1 - written));
        mark.dataset.phase = travel < 1 && elapsed >= .14 ? 'writing' : 'lift';
        if (elapsed < 1) frame = requestAnimationFrame(draw);
        else finish();
      }
      draw(started);
    }

    function chapter(button) {
      cancel();
      if (!abort.signal.aborted && stage.contains(button)) write('chapter', button);
    }

    function saved(code) {
      cancel();
      if (abort.signal.aborted || !stage.isConnected || !code) return;
      note = document.createElement('div');
      note.className = 'ds-brush-note';
      note.dataset.placement = 'page';
      note.setAttribute('aria-hidden', 'true');
      note.innerHTML = '<span class="ds-brush-status"></span><strong class="ds-brush-code"></strong>';
      const label = window.CampusI18n.t('已记入修读卷', 'Recorded in your scroll');
      note.firstElementChild.textContent = label;
      note.lastElementChild.textContent = code;
      const view = stage.querySelector('.ds-view');
      (view || stage).append(note);
      const box = note.getBoundingClientRect(), viewport = window.visualViewport;
      const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
      if (!box.width || box.left < left || box.right > left + (viewport?.width || innerWidth) ||
          box.top < top + 60 || box.bottom > top + (viewport?.height || innerHeight)) {
        note.dataset.placement = 'viewport';
        document.body.append(note);
      }
      live.textContent = label + ' · ' + code;
      write('saved', note);
      timer = setTimeout(cancel, 3300);
    }

    reduced.addEventListener('change', () => { if (reduced.matches) finish(); }, {signal: abort.signal});
    return {chapter, saved, cancel, destroy() {
      abort.abort();
      cancel();
      live.remove();
    }};
  }

  window.DuanBrush = {mount};
})();
