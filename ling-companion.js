(() => {
  'use strict';
  const t = (zh, en) => window.CampusI18n.t(zh, en);
  const gestures = {
    listen: {ms:1300, words:['白泽竖起耳朵，听了听。','Bai Ze perks up its ears.']},
    blink:  {ms:1080, words:['白泽朝你眨了两下眼。','Bai Ze blinks at you twice.']},
    nod:    {ms:1280, words:['白泽向你点了点头。','Bai Ze gives you a nod.']},
    paw:    {ms:1220, words:['白泽探出前爪，轻轻一拍。','Bai Ze reaches out for a gentle tap.']},
    tail:   {ms:1480, words:['白泽甩了甩蓬松的长尾。','Bai Ze swishes its long tail.']},
    breath: {ms:1580, words:['白泽轻嗅两下，吐出一缕云气。','Bai Ze sniffs, then exhales a wisp of cloud.']}
  };

  function mount(hero, art, painting, call) {
    const choose = window.LingReactions.makePicker(Object.keys(gestures));
    const marks = window.LingCompanionMarks?.mount(art);
    const ns = 'http://www.w3.org/2000/svg';
    const map = document.createElementNS(ns, 'svg');
    map.setAttribute('class', 'ling-companion-map');
    map.setAttribute('preserveAspectRatio', 'none');
    // The adjacent native “Call Bai Ze” button is the keyboard equivalent.
    map.setAttribute('aria-hidden', 'true');
    map.setAttribute('focusable', 'false');
    const shape = document.createElementNS(ns, 'path');
    shape.setAttribute('class', 'ling-companion-shape');
    // A lightly expanded trace of the original alpha matte includes the fine
    // horns, plume tips and paws. All parts call the same shuffle.
    shape.setAttribute('d',
      'M1007,0 1051,1 1065,20 1058,42 1080,37 1080,115 1024,144 1022,184 966,232 965,247 989,249 1010,270 1002,303 975,309' +
      ' 982,279 921,258 943,276 942,290 921,284 916,289 944,340 946,380 904,379 908,350 897,328 845,286 843,300 821,308' +
      ' 797,344 757,339 758,322 777,314 792,291 772,280 755,254 748,267 701,277 691,301 676,313 639,308 642,289 671,264' +
      ' 655,253 641,248 641,288 620,289 611,281 611,223 634,215 616,198 612,168 595,163 583,115 574,109 582,74 595,72' +
      ' 595,60 606,55 596,42 579,36 579,22 617,26 635,46 668,40 692,47 699,14 716,5 742,7 745,24 726,21' +
      ' 717,30 735,51 746,86 754,88 742,126 769,115 770,123 798,133 795,165 821,159 821,151 793,115 794,90 827,71' +
      ' 833,54 855,42 909,45 914,34 966,6Z');
    map.append(shape);
    hero.append(map);
    const releaseMap = window.LingForestBreeze.followPainting(art, map);
    const status = document.createElement('span');
    status.className = 'cd-detail ling-companion-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-atomic', 'true');
    hero.querySelector('.la-line-slot').append(status);

    const events = new AbortController();
    const listen = {signal:events.signal};
    const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    let active = null, queued = false, frame = 0, stillTimer = 0;
    let next = choose(), request = 0;
    painting?.prepare(next);
    function update() {
      const text = active ? t(...gestures[active].words) : '';
      if (status.textContent !== text) status.textContent = text;
    }
    function reset() {
      request++;
      cancelAnimationFrame(frame);
      clearTimeout(stillTimer);
      frame = stillTimer = 0;
      queued = false;
      active = null;
      delete hero.dataset.baizeReaction;
      painting?.setReaction(null, 0);
      marks?.reset();
      update();
    }
    function complete() {
      const again = queued;
      reset();
      if (again && !document.hidden) respond();
    }
    async function respond() {
      if (document.hidden || hero.closest('main[data-ling-arrival]')) return;
      if (active) { queued = true; return; }
      active = next;
      next = choose();
      const activation = ++request;
      hero.dataset.baizeReaction = active;
      update();
      if (quiet.matches) {
        marks?.paint(active,.5);
        stillTimer = setTimeout(complete,1100);
        return;
      }
      const loading = painting?.prepare(active);
      if (loading) await loading;
      if (request !== activation) return;
      painting?.prepare(next);
      const start = performance.now();
      const duration = gestures[active].ms;
      function paint(now) {
        const progress = Math.min(1,Math.max(0,(now-start)/duration));
        painting?.setReaction(active,progress);
        marks?.paint(active,progress);
        if (progress < 1) frame = requestAnimationFrame(paint);
        else complete();
      }
      paint(start);
    }
    shape.addEventListener('click', respond, listen);
    call.addEventListener('click', respond, listen);
    document.addEventListener('visibilitychange', () => { if (document.hidden && active) reset(); }, listen);
    quiet.addEventListener('change', () => { if (active) reset(); }, listen);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && active) reset();
    });
    observer.observe(art);
    return {update, reset, destroy() {
      events.abort();
      observer.disconnect();
      releaseMap();
      reset();
      marks?.destroy();
      map.remove();
      status.remove();
    }};
  }
  window.LingCompanion = {mount};
})();
