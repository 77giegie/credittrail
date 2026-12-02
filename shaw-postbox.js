(() => {
  'use strict';

  const t = (zh, en) => window.CampusI18n.t(zh, en);

  function mount(board, sectionLink) {
    const main = board.closest('main');
    const entry = document.createElement('section');
    entry.className = 'spb-entry';
    entry.id = 'shaw-postbox';
    entry.setAttribute('aria-labelledby', 'spb-instructions');
    entry.innerHTML = `
      <button class="spb-model" type="button" aria-describedby="spb-instructions" aria-controls="shaw-journal">
        <span class="spb-rest" data-shaw-cloud-face aria-hidden="true"></span>
        <span class="spb-object" aria-hidden="true"></span>
      </button>
      <p id="spb-instructions"></p>`;
    board.before(entry);
    board.id = 'shaw-journal';
    const replay = document.createElement('button');
    replay.className = 'spb-replay';
    replay.type = 'button';
    replay.setAttribute('aria-controls', entry.id);
    board.querySelector('.sd-college').append(replay);

    const box = entry.querySelector('.spb-model');
    const journalTitle = board.querySelector('h1');
    journalTitle.tabIndex = -1;
    let model = null, coverUrl = '', keyboardOpen = false;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const abort = new AbortController();
    const listen = {signal: abort.signal};
    let phase = 'closed', launchTimer = 0, cancelFlight = null;
    let drag = null, ignoreClick = false, panel = null;

    function update() {
      entry.querySelector('#spb-instructions').textContent = t('把盒子左右摇一摇，取出你的修课手记', 'Shake the box from side to side to unpack your course journal.');
      box.setAttribute('aria-label', t('摇开逸夫明信片盒', 'Shake open the Shaw postcard box'));
      replay.textContent = t('收回盒中', 'Repack box');
      if (phase === 'closed') model?.update();
      // A new chapter, profile or language can replace the actual landing targets.
      const nextPanel = main.querySelector('#degree-section-panel')?.firstElementChild;
      if (phase === 'flying' && nextPanel !== panel) read();
      panel = nextPanel;
    }

    function read(focus = false, keyboard = keyboardOpen) {
      if (phase === 'reading') return;
      const transferFocus = focus && (entry.contains(document.activeElement) || document.activeElement === document.body);
      phase = 'reading';
      clearTimeout(launchTimer);
      cancelFlight?.();
      cancelFlight = null;
      drag = null;
      entry.hidden = true;
      entry.inert = false;
      main.removeAttribute('data-shaw-box');
      if (transferFocus && !document.querySelector('dialog[open]')) {
        journalTitle.toggleAttribute('data-spb-pointer', !keyboard);
        journalTitle.focus({preventScroll: true});
      }
    }
    journalTitle.addEventListener('blur', () => journalTitle.removeAttribute('data-spb-pointer'), listen);

    function ensureModel(){
      if(model)return;
      model=window.ShawPostboxModel.mount(entry.querySelector('.spb-object'));
      if(coverUrl)model.setCover?.(coverUrl);
    }

    function pack(focus = true) {
      const wasReturning=phase==='returning';
      if(wasReturning){cancelFlight?.();cancelFlight=null;}
      if (phase === 'flying') read();
      phase = 'closed';
      drag = null;
      ignoreClick = false;
      main.dataset.shawBox = 'closed';
      entry.hidden = false;
      entry.inert = false;
      ensureModel();
      model.reset();
      if(window.scrollY)window.scrollTo({top:0,behavior:'instant'});
      if(focus&&!document.querySelector('dialog[open]'))box.focus({preventScroll: true});
    }

    function repack(){
      if(phase!=='reading')return;
      if(reduced.matches||document.hidden){pack();return;}
      phase='returning';
      main.dataset.shawBox=phase;
      entry.hidden=false;entry.inert=true;
      ensureModel();
      const cleanup=window.ShawPostboxFlight.repack({main,board,model,onClosed:()=>pack()});
      if(phase==='returning')cancelFlight=cleanup;
    }

    function launch() {
      if (phase !== 'opening') return;
      const origin = model.origin();
      if (!(origin?.width > 0 && origin.height > 0)) { read(true); return; }
      const boxFace = model.face?.();
      const corners = model.originCorners?.();
      phase = 'flying';
      main.dataset.shawBox = 'flying';
      entry.inert = true;
      const cancel = window.ShawPostboxFlight.start({
        main, board, origin, corners, face: boxFace,
        getFace: () => model.face?.(), getOrigin: () => model.origin(),
        originCorners: () => model.originCorners?.(), release: () => model.release?.(),
        onLand: () => read(true)
      });
      if (phase === 'flying') cancelFlight = cancel;
    }

    function open(keyboard = false) {
      if (phase !== 'closed') return;
      keyboardOpen = keyboard;
      drag = null;
      if (reduced.matches || document.hidden) { read(true); return; }
      phase = 'opening';
      main.dataset.shawBox = 'opening';
      model.open();
      launchTimer = setTimeout(launch, 620);
    }

    box.addEventListener('pointerdown', event => {
      if (phase !== 'closed' || !event.isPrimary || event.button !== 0) return;
      ignoreClick = false;
      drag = {id: event.pointerId, start: event.clientX, extreme: event.clientX, direction: 0};
      box.setPointerCapture(event.pointerId);
    });
    box.addEventListener('pointermove', event => {
      if (!drag || drag.id !== event.pointerId) return;
      const x = event.clientX, dx = x - drag.start;
      if (Math.abs(dx) > 8) ignoreClick = true;
      model.shake(Math.max(-1, Math.min(1, dx / 55)));
      if (!drag.direction && Math.abs(dx) >= 22) drag.direction = Math.sign(dx);
      if (drag.direction * (x - drag.extreme) > 0) drag.extreme = x;
      if (drag.direction * (drag.extreme - x) >= 22) open();
    });
    function releasePointer(event) {
      if (!drag || drag.id !== event.pointerId) return;
      drag = null;
      model.shake(0);
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(name, releasePointer);
    box.addEventListener('click', event => {
      if (!ignoreClick || event.detail === 0) open(event.detail === 0);
      ignoreClick = false;
    });
    replay.addEventListener('click',repack);
    const moving = () => phase === 'opening' || phase === 'flying';
    document.addEventListener('keydown', event => {
      if(event.key!=='Escape'&&event.key!=='Tab')return;
      if(document.querySelector('dialog[open]'))return;
      if(phase==='closed'&&event.key==='Escape'){
        event.preventDefault();
        read(true,true);
        return;
      }
      if(phase==='returning')pack();
      else if(moving())read(true,true);
    }, {capture: true, signal: abort.signal});
    document.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (event.target.closest?.('#skip-ledger, .degree-brand')) read();
    }, {capture: true, signal: abort.signal});
    window.addEventListener('hashchange', () => read(), listen);
    window.addEventListener('degree:course-saved', () => read(), listen);
    function finishMotion(){
      if(phase==='returning')pack();
      else if(moving())read(true);
    }
    document.addEventListener('visibilitychange', () => {if(document.hidden)finishMotion();}, listen);
    window.addEventListener('resize', () => { if(phase==='flying'||phase==='returning')finishMotion(); }, listen);
    window.addEventListener('scroll', () => { if (phase === 'flying') read(); }, {passive: true, signal: abort.signal});
    reduced.addEventListener('change', () => { if(reduced.matches)finishMotion(); }, listen);

    if (sectionLink) read();
    else pack(false);
    update();
    return { update, setCover(url) {
      coverUrl = url;
      model?.setCover?.(url);
    }, destroy() {
      abort.abort();
      read();
      model?.destroy();
      entry.remove();
      replay.remove();
    }};
  }

  window.ShawPostbox = {mount};
})();
