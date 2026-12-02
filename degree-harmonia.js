(() => {
  'use strict';
  const t = (zh, en) => window.CampusI18n.t(zh, en);

  // The three outlets are the tips of the fingers of foam in the original carving.
  function addSpindrift(media, listen) {
    const lip = media.querySelector('.ha-spume');
    const air = media.querySelector('.ha-airborne');
    const ns = 'http://www.w3.org/2000/svg';
    const outlets = [
      {x:602,y:322,stream:'M0 0Q-11 2 -16 10T-30 35',width:2.5,segment:18},
      {x:655,y:445,stream:'M0 0C-10 2 -18 13 -18 29S-12 54 -16 84',width:3.8,segment:27},
      {x:791,y:451,stream:'M0 0C2 8 8 10 4 21S-7 40 -11 55',width:3.1,segment:21}
    ];
    const shapes = [
      'M-2 1Q-3 -2 1 -3Q3 -2 2 1Q1 4 -1 3Z',
      'M-1 4Q-4 3 -2 -1L1 -4Q3 -2 2 1Z',
      'M-2 1Q-3 -1 0 -2Q3 -3 3 0Q2 2 0 2Z',
      'M-3 -1Q-3.5 -3 -1.5 -3Q0 -5.5 2.5 -4Q4 -3 2.7 -1Q4.4 1.7 1.6 3.7Q-1.2 5.8 -2.6 3Q-4 2.1 -3 -1Z'
    ];
    // The heavier bead stays near the water; fine mist travels farther on the wind.
    const spray = [
      {shape:0,size:.74,drift:-46,lift:24,fall:43},
      {shape:3,size:2.1,drift:-19,lift:10,fall:91},
      {shape:1,size:1.1,drift:-45,lift:21,fall:53},
      {shape:2,size:.70,drift:-62,lift:31,fall:36},
      {shape:1,size:1.6,drift:-26,lift:15,fall:77},
      {shape:0,size:.87,drift:-34,lift:20,fall:64},
      {shape:2,size:.61,drift:-53,lift:27,fall:43}
    ];
    const element = name => document.createElementNS(ns,name);
    outlets.forEach(({x,y,stream,width,segment},outlet) => {
      const origin = element('g');
      origin.setAttribute('transform','translate('+x+' '+y+')');
      lip.append(origin);

      // Brief slivers of water peel off the lip, draw out and break apart.
      for (const rim of [true,false]) {
        const filament = element('path');
        filament.setAttribute('d',stream);
        filament.setAttribute('pathLength','100');
        filament.setAttribute('class','ha-foam-thread');
        filament.setAttribute('stroke',rim ? '#5f7884' : '#fff1cc');
        filament.setAttribute('stroke-width',rim ? width+1.65 : width);
        filament.setAttribute('stroke-dasharray',segment+' 110');
        filament.style.animationDelay = (outlet*.15)+'s';
        origin.append(filament);
      }

      spray.forEach(({shape,size,drift,lift,fall},index) => {
        const launch = element('g');
        const drop = element('path');
        drop.setAttribute('d',shapes[shape]);
        drop.setAttribute('class','ha-loose-foam');
        const style = drop.style;
        style.setProperty('--drift',(drift-outlet*4)+'px');
        style.setProperty('--lift',(-lift+outlet*2)+'px');
        style.setProperty('--fall',(fall+outlet*9)+'px');
        style.setProperty('--size',size);
        style.setProperty('--release-delay',(.07*index + .13*outlet)+'s');
        launch.setAttribute('transform','translate('+x+' '+y+')');
        launch.append(drop);
        air.append(launch);

        // Sample the lip at release. Afterwards only wind and gravity move
        // this drop; the next roll of the breaker cannot pull it back.
        function release() {
          const from = origin.getScreenCTM(), world = air.getScreenCTM();
          if (!from || !world) return;
          const point = new DOMPoint().matrixTransform(from).matrixTransform(world.inverse());
          launch.setAttribute('transform','translate('+point.x+' '+point.y+')');
        }
        drop.addEventListener('animationstart',release,listen);
        drop.addEventListener('animationiteration',release,listen);
      });
    });
  }

  function animatePrint(media) {
    const layers = [...media.querySelectorAll('img[data-src]')];
    const quiet = matchMedia('(prefers-reduced-motion:reduce), (forced-colors:active)');
    const events = new AbortController();
    const listen = {signal:events.signal};
    let visible = false, requested = false, ready = false;

    function sync() {
      const opening = document.documentElement.dataset.harmoniaOpening;
      const onScreen = visible && !document.hidden && (!opening || opening === 'entering');
      media.toggleAttribute('data-layered',ready);
      media.toggleAttribute('data-moving',ready && onScreen && !quiet.matches);
      if (!onScreen || requested) return;
      requested = true;
      // Keep the complete print on screen until every registered plate can
      // be composited in the same frame, including on a cold or slow load.
      Promise.all(layers.map(image => {
        image.src = image.dataset.src;
        return image.decode();
      })).then(() => {
        if (events.signal.aborted) return;
        ready = true;
        sync();
      }).catch(() => { /* The static print remains available. */ });
    }

    addSpindrift(media,listen);
    const intersection = new IntersectionObserver(([item]) => {
      visible = item.isIntersecting;
      sync();
    });
    intersection.observe(media);
    const entrance = new MutationObserver(sync);
    entrance.observe(document.documentElement,{attributes:true,attributeFilter:['data-harmonia-opening']});
    quiet.addEventListener('change',sync,listen);
    document.addEventListener('visibilitychange',sync,listen);
    return () => {
      events.abort();
      intersection.disconnect();
      entrance.disconnect();
    };
  }

  function mount(host, actions, {sectionLink}={}) {
    const board = document.createElement('section');
    board.className = 'ha-logbook';
    board.innerHTML = `
      <header class="ha-cover">
        <div class="ha-media" aria-hidden="true"><div class="ha-print">
          <img class="ha-cover-art" src="harmonia-print-poster.webp"
            srcset="harmonia-print-poster-small.webp 768w, harmonia-print-poster.webp 1536w"
            sizes="(max-width: 650px) 100vw, (max-width: 1600px) 92vw, 1460px"
            alt="" fetchpriority="high" width="1536" height="1024">
          <div class="ha-print-plates">
            <img class="ha-print-distance" data-src="harmonia-print-distance.webp" width="1536" height="1024" alt="">
            <div class="ha-breaker-body">
              <img class="ha-print-breaker" data-src="harmonia-print-breaker.webp" width="1536" height="1024" alt="">
              <div class="ha-lip">
                <img class="ha-print-lip" data-src="harmonia-print-lip.webp" width="1536" height="1024" alt="">
                <svg class="ha-spume" viewBox="0 0 1536 1024" preserveAspectRatio="none" aria-hidden="true"></svg>
              </div>
            </div>
            <svg class="ha-airborne" viewBox="0 0 1536 1024" preserveAspectRatio="none" aria-hidden="true"></svg>
            <img class="ha-print-swell" data-src="harmonia-print-swell.webp" width="1536" height="1024" alt="">
          </div>
        </div></div>
        <div class="ha-cover-type">
          <p class="ha-college"><img src="harmonia-emblem.webp" width="42" height="54" alt=""><span></span></p>
          <h1><span></span><span></span></h1>
          <p class="ha-motto"></p>
        </div>
        <div class="ha-cover-actions">
          <button type="button" class="ha-record"><span aria-hidden="true">＋</span><b></b></button>
          <button type="button" class="cd-tide-action"><b></b><span aria-hidden="true">↗</span></button>
        </div>
        <div class="ha-cover-actions ha-cover-return">
          <button type="button" class="ha-return-shore"><span aria-hidden="true">↶</span><b></b></button>
        </div>
      </header>`;
    host.append(board);
    const workspace = host.closest('main')?.querySelector('#workspace');
    const tide = workspace && window.HarmoniaTide?.mount(workspace);
    const entry = workspace && window.HarmoniaOpening?.mount(board,sectionLink);
    const stopSplashes = workspace && window.HarmoniaSurf?.mountSplashes(document);
    const el = selector => board.querySelector(selector);
    const stopPrint = animatePrint(el('.ha-media'));
    const record = el('.ha-record'), ledger=el('.cd-tide-action');
    const back = el('.ha-return-shore');
    let state = actions.getState();
    record.addEventListener('click', () => actions.record());
    ledger.addEventListener('click', () => state.profile ? actions.showLedger('all','') : actions.profile());
    back.addEventListener('click', () => entry.returnToSea());

    function update(next) {
      state = next || actions.getState();
      el('.ha-college span').textContent = t('祥波书院', 'Harmonia College');
      const title=el('h1');
      title.firstElementChild.textContent = t('远翔', 'Flight ');
      title.lastElementChild.textContent = t('学分志', 'logbook');
      el('.ha-motto').textContent = t('博学慎思　弘毅致远', 'Scholarship, Perseverance, and Excellence');
      record.querySelector('b').textContent = t('登记课程', 'Record a course');
      record.hidden = !state.profile;
      ledger.querySelector('b').textContent = state.profile ? t('查看课程账本', 'Open my ledger') : t('填写学习档案', 'Set up my profile');
      back.querySelector('b').textContent = t('回到海上', 'Return to sea');
      entry?.update();
    }
    update(state);
    return {update, destroy() {
      entry?.destroy();
      tide?.destroy();
      stopSplashes?.();
      stopPrint();
      board.remove();
    }};
  }
  window.DegreeHarmonia = {mount};
})();
