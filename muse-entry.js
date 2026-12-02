(() => {
  'use strict';
  const dialArt = window.MusePlanisphere;
  const t = (zh,en) => window.CampusI18n.t(zh,en);
  const preference = 'credittrail.muse.constellation.v1';

  function mount(atlas, direct, {setShape, shapeRect}) {
    const main = atlas.closest('main');
    const door = document.createElement('div');
    door.className = 'ms-observatory';
    door.id = 'muse-observatory';
    atlas.before(door);

    const recall = document.createElement('button');
    recall.type = 'button';
    recall.className = 'muse-return-dial';
    recall.setAttribute('aria-controls',door.id);
    atlas.querySelector('.muse-atlas-count').before(recall);

    const anchor = document.createElement('button');
    anchor.type = 'button';
    anchor.className = 'muse-sky-anchor';
    anchor.innerHTML = '<span class="ms-anchor-sky"></span><span class="ms-anchor-caption"><span></span><i class="ms-next-arrow" aria-hidden="true"></i></span>';
    atlas.append(anchor);
    const socket = anchor.querySelector('.ms-anchor-sky');
    const label = anchor.querySelector('.ms-anchor-caption span');

    const events = new AbortController();
    const listen = {signal:events.signal};
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = matchMedia('(forced-colors: active)');
    const skipMotion = () => reduced.matches || contrast.matches || document.hidden || !anchor.animate;
    let selected = 'dipper', dial, timer, passage, incoming, outgoing, night, cancelWater;
    let suspended = [];
    let language = window.CampusI18n.lang;
    try {
      const saved = localStorage.getItem(preference);
      if (dialArt.ids.includes(saved)) selected = saved;
    } catch {}

    function preview() {
      recall.textContent = t('回到星盘','Back to the star dial');
      const next = dialArt.ids[(dialArt.ids.indexOf(selected) + 1) % dialArt.ids.length];
      anchor.dataset.nextShape = next;
      if (socket.firstElementChild?.dataset.shape !== next) socket.replaceChildren(dialArt.glyph(next));
      label.textContent = dialArt.name(next);
      anchor.title = t('下一幅星图 · ','Next star chart · ') + label.textContent;
      anchor.setAttribute('aria-label', anchor.title);
    }
    function select(id) {
      selected = id;
      try { localStorage.setItem(preference,id); } catch {}
      setShape(id);
      preview();
    }
    function removeFlight() {
      if (passage) { passage.onfinish = null; passage.cancel(); passage = null; }
      incoming?.remove(); outgoing?.remove();
      incoming = outgoing = null;
    }
    function releaseBackground() {
      for (const node of suspended) node.inert = false;
      suspended = [];
    }
    function finish(focus = false) {
      const transfer = focus && (door.contains(document.activeElement) || document.activeElement === document.body);
      clearTimeout(timer);
      removeFlight();
      releaseBackground();
      cancelWater?.(); cancelWater = null;
      night?.remove(); night = null;
      delete main.dataset.museSky; delete main.dataset.museDocked; delete atlas.dataset.msSwitch;
      door.hidden = true; door.inert = false;
      dial?.destroy(); dial = null;
      if (transfer && !document.hidden && !document.querySelector('dialog[open]')) {
        atlas.querySelector('.muse-pin[aria-selected=true]')?.focus({preventScroll:true});
      }
    }
    function layer(glyph,rect,kind) {
      const node = document.createElement('div');
      node.className = 'ms-ferry ' + kind;
      node.inert = true;
      node.setAttribute('aria-hidden','true');
      Object.assign(node.style,{left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px'});
      node.append(glyph);
      document.body.append(node);
      return node;
    }
    // Use the actual SVG viewBox at both ends, including any letterboxing.
    // A fresh vector is drawn at its final size for a sharp zoom on high-DPI screens.
    function glyphRect(svg) {
      const m = svg.getScreenCTM(), view = svg.viewBox.baseVal;
      if (!m) return svg.getBoundingClientRect();
      const center = new DOMPoint(view.x+view.width/2,view.y+view.height/2).matrixTransform(m);
      const width = view.width*Math.hypot(m.a,m.b), height = view.height*Math.hypot(m.c,m.d);
      return {left:center.x-width/2,top:center.y-height/2,width,height,angle:Math.atan2(m.b,m.a)*180/Math.PI};
    }
    function fly(start,duration,land,homeward=false) {
      const end = shapeRect();
      if (!start.width || !end?.width) { land(); return; }
      incoming = layer(dialArt.glyph(selected),end,homeward?'ms-incoming ms-homeward':'ms-incoming');
      incoming.style.setProperty('--ms-travel-time',duration+'ms');
      const dx = start.left + start.width/2 - end.left - end.width/2;
      const dy = start.top + start.height/2 - end.top - end.height/2;
      const scale = start.width/end.width;
      const tilt = start.angle || 0;
      const arc = Math.min(32,Math.hypot(dx,dy)*.07);
      const from = 'translate('+dx+'px,'+dy+'px) rotate('+tilt+'deg) scale('+scale+')';
      const mid = 'translate('+dx*.54+'px,'+(dy*.54-arc)+'px) rotate('+tilt*.54+'deg) scale('+(scale+(1-scale)*.42)+')';
      passage = incoming.animate([
        {transform:from, offset:0, easing:'cubic-bezier(.38,.15,.62,.95)'},
        {transform:mid, offset:.43, easing:'cubic-bezier(.2,.68,.28,1)'},
        {transform:'none', offset:1}
      ],{duration, fill:'both',direction:homeward?'reverse':'normal'});
      passage.onfinish = () => { removeFlight(); land(); };
    }
    function reveal() {
      main.dataset.museSky = 'revealing';
      door.hidden = true;
      const stop = window.MuseGalaxy.reveal({main,atlas,anchor:atlas.querySelector('.muse-chart-figure'),onLand:()=>finish(true)});
      night?.remove(); night = null;
      if (main.dataset.museSky === 'revealing') cancelWater = stop;
    }
    function leaveDial(button) {
      const start = glyphRect(button.querySelector('.mp-figure'));
      button.dataset.lifted = '';
      night = document.createElement('div');
      night.className = 'ms-cross-night'; night.setAttribute('aria-hidden','true');
      main.before(night);
      main.dataset.museSky = 'crossing'; door.inert = true;
      fly(start,830,()=>{
        main.dataset.museDocked = '';
        timer = setTimeout(reveal,190);
      });
    }
    function pick(id,button) {
      if (main.dataset.museSky !== 'choosing') return;
      select(id);
      if (skipMotion()) { finish(true); return; }
      main.dataset.museSky = 'igniting';
      dialArt.ignite(button.querySelector('.mp-figure'),id);
      timer = setTimeout(()=>leaveDial(button),480);
    }
    function showDial(goBack=false) {
      finish();
      door.hidden = false;
      dial = dialArt.mount(door,{onPick:pick,onSkip:()=>finish(true)});
      const choice = door.querySelector('[data-constellation="'+selected+'"]');
      function ready() {
        delete choice.dataset.lifted;
        main.dataset.museSky = 'choosing';
        door.inert = false;
        releaseBackground();
        if (goBack && !document.hidden) choice.focus({preventScroll:true});
      }
      if (!goBack || skipMotion()) { ready(); return; }
      main.dataset.museSky = 'returning';
      door.inert = true;
      suspended = [atlas,main.querySelector('#workspace'),main.querySelector('.degree-credits'),
        document.querySelector('.degree-header'),document.querySelector('#skip-ledger')].filter(node=>node && !node.inert);
      for (const node of suspended) node.inert = true;
      choice.dataset.lifted = '';
      fly(glyphRect(choice.querySelector('.mp-figure')),530,ready,true);
    }
    function advance() {
      // Repeated taps advance immediately from the constellation just requested.
      finish();
      const start = glyphRect(socket.firstElementChild);
      const previous = selected, oldRect = shapeRect(), next = anchor.dataset.nextShape;
      if (skipMotion()) { select(next); return; }
      if (oldRect?.width) outgoing = layer(dialArt.glyph(previous),oldRect,'ms-outgoing');
      atlas.dataset.msSwitch = 'flight';
      select(next);
      fly(start,645,()=>{
        atlas.dataset.msSwitch = 'landed';
        timer = setTimeout(()=>delete atlas.dataset.msSwitch,290);
      });
    }

    anchor.addEventListener('click', advance, listen);
    recall.addEventListener('click',()=>showDial(true),listen);
    main.addEventListener('click', event=>{
      if ((main.dataset.museSky === 'revealing' || atlas.dataset.msSwitch) &&
          !anchor.contains(event.target) && event.target.closest?.('button,a,summary,input,select,label')) finish();
    },{capture:true,signal:events.signal});
    document.addEventListener('click',event=>{
      if (!event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
          event.target.closest?.('#skip-ledger,.degree-brand')) finish();
    },{capture:true,signal:events.signal});
    const moving = () => Boolean((main.dataset.museSky && main.dataset.museSky !== 'choosing') || atlas.dataset.msSwitch);
    function settleMotion(focus=false) {
      if (main.dataset.museSky === 'returning') {
        passage?.finish();
      } else finish(focus);
    }
    document.addEventListener('keydown',event=>{
      if (moving() && (event.key === 'Tab' || event.key === 'Escape')) {
        if (main.dataset.museSky === 'returning') event.preventDefault();
        settleMotion(true);
      }
      else if (main.dataset.museSky === 'choosing' && event.key === 'Escape' && !document.querySelector('dialog[open]')) finish(true);
    },{capture:true,signal:events.signal});
    for (const name of ['hashchange','degree:course-saved']) window.addEventListener(name,()=>finish(),listen);
    window.addEventListener('resize',()=>{ if (moving()) settleMotion(true); },listen);
    window.addEventListener('scroll',()=>{
      if (main.dataset.museSky === 'crossing' || main.dataset.museSky === 'revealing' || atlas.dataset.msSwitch) finish();
    },{passive:true,signal:events.signal});
    document.addEventListener('visibilitychange',()=>{ if (document.hidden && moving()) settleMotion(); },listen);
    for (const query of [reduced,contrast]) query.addEventListener('change',()=>{ if (query.matches && moving()) settleMotion(true); },listen);

    setShape(selected); preview();
    if (direct) finish();
    else showDial();
    return {
      update() {
        if (language === window.CampusI18n.lang) return;
        if (moving()) settleMotion();
        language = window.CampusI18n.lang;
        dial?.update(); preview();
      },
      destroy() { events.abort(); finish(); door.remove(); anchor.remove(); recall.remove(); }
    };
  }
  window.MuseEntry = {mount};
})();
