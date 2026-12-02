(() => {
  'use strict';
  const seenKey = 'credittrail.minerva.letters-opened.v1';
  const t = (zh, en) => window.CampusI18n.t(zh, en);

  function mount({board, copy, primary, sign, sectionLink}) {
    const {slot, traveler} = sign;
    const root = document.documentElement;
    const events = new AbortController();
    const listen = {signal: events.signal};
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const forced = matchMedia('(forced-colors: active)');
    const parts = [
      document.querySelector('.degree-header'), copy,
      ...board.querySelectorAll(':scope > :not(.mv-hero)'),
      document.querySelector('#workspace'), document.querySelector('.degree-credits'),
      document.getElementById('skip-ledger')
    ];
    const locked = new Set();
    let mode, flight, resizeObserver, keyboardFlight = false;

    function update() {
      const label = mode === 'reading' || mode === 'returning'
        ? t('点击 MINERVA 字母灯牌，返回开场', 'Return to the opening with the MINERVA letter lights')
        : t('点击 MINERVA 字母灯牌，进入修读经纬', 'Enter Course Weave with the MINERVA letter lights');
      traveler.setAttribute('aria-label', label);
    }
    function access(available) {
      if (available) {
        for (const el of locked) el.inert = false;
        locked.clear();
      } else {
        for (const el of parts) {
          if (el && !el.inert) { el.inert = true; locked.add(el); }
        }
      }
    }
    function setMode(next) {
      mode = next;
      board.dataset.arrival = next;
      if (next === 'reading') delete root.dataset.minervaArrival;
      else root.dataset.minervaArrival = next;
      if (next === 'revealing' || next === 'returning') traveler.setAttribute('aria-disabled', 'true');
      else traveler.removeAttribute('aria-disabled');
      update();
    }
    // Only the frame travels. All seven letters keep their individual beats in both directions.
    function centeredTransform(lift = 0) {
      const box = slot.getBoundingClientRect();
      if (!box.width) return 'none';
      const width = root.clientWidth, height = window.innerHeight;
      const signWidth = Math.min(width * .91, height * 1.95, 820);
      const scale = signWidth / box.width;
      const x = (width - signWidth) / 2 - box.left;
      // Optical centre of the contours and plinths in the 814-unit viewBox.
      const y = height / 2 - box.top - signWidth * 178 / 814 - lift;
      return 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
    }
    function frames() {
      const center = centeredTransform(), lifted = centeredTransform(Math.min(8, slot.clientWidth * .014));
      if (mode === 'returning') return [
        {transform:'none', offset:0, easing:'cubic-bezier(.40,0,.19,1)'},
        {transform:lifted, offset:.84, easing:'cubic-bezier(.25,.45,.32,1)'},
        {transform:center}
      ];
      return [
        {transform:center, offset:0, easing:'cubic-bezier(.2,.55,.38,1)'},
        {transform:lifted, offset:.14, easing:'cubic-bezier(.36,0,.15,1)'},
        {transform:'none'}
      ];
    }
    function place() {
      if (mode === 'waiting') traveler.style.transform = centeredTransform();
      else if (flight) flight.effect.setKeyframes(frames());
    }
    function stopFlight() {
      if (!flight) return;
      flight.onfinish = null;
      flight.cancel();
      flight = null;
    }
    function settle(destination, remember, focus) {
      stopFlight();
      setMode(destination);
      const reading = destination === 'reading';
      access(reading);
      if (reading) traveler.style.removeProperty('transform');
      else {
        window.scrollTo({top:0, behavior:'instant'});
        place();
      }
      if (remember) {
        try {
          if (reading) sessionStorage.setItem(seenKey, '1');
          else sessionStorage.removeItem(seenKey);
        } catch {}
      }
      if (focus && !document.hidden && !document.querySelector('dialog[open]')) {
        (reading ? primary : traveler).focus({preventScroll:true});
      }
    }
    function finishTravel() {
      if (mode === 'revealing' || mode === 'returning') {
        settle(mode === 'returning' ? 'waiting' : 'reading', true, keyboardFlight);
      }
    }
    traveler.addEventListener('click', event => {
      if (mode !== 'waiting' && mode !== 'reading') return;
      keyboardFlight = event.detail === 0;
      const returning = mode === 'reading';
      setMode(returning ? 'returning' : 'revealing');
      access(false);
      if (document.hidden || reduced.matches || forced.matches || !traveler.animate) {
        finishTravel();
        return;
      }
      flight = traveler.animate(frames(), {duration:returning ? 1100 : 1200, fill:'both'});
      flight.onfinish = finishTravel;
    }, listen);
    window.addEventListener('resize', place, listen);
    window.addEventListener('scroll', place, {passive:true, signal:events.signal});
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(place);
      resizeObserver.observe(board);
      resizeObserver.observe(slot);
    }
    window.addEventListener('hashchange', () => {
      if (mode !== 'reading') settle('reading', false, false);
    }, listen);
    document.addEventListener('keydown', event => {
      if (mode !== 'reading' && event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        settle('reading', true, true);
      }
    }, listen);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) finishTravel();
    }, listen);
    for (const query of [reduced, forced]) query.addEventListener('change', () => {
      if (query.matches) finishTravel();
    }, listen);

    let seen = false;
    try { seen = sessionStorage.getItem(seenKey) === '1'; } catch {}
    settle(seen || sectionLink ? 'reading' : 'waiting', false, false);
    return {update, destroy() {
      events.abort();
      resizeObserver?.disconnect();
      stopFlight();
      access(true);
      delete root.dataset.minervaArrival;
    }};
  }
  window.MinervaOpening = {mount};
})();
