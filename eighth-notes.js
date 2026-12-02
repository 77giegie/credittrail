(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const kinds = ['half','quarter','eighth','sixteenth'];
  function glyph(kind) {
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 27 44');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    svg.setAttribute('fill','currentColor');
    svg.dataset.noteValue = kind;
    function path(d,evenOdd=false) {
      const ink = document.createElementNS(ns,'path');
      ink.setAttribute('d',d);
      if (evenOdd) ink.setAttribute('fill-rule','evenodd');
      svg.append(ink);
    }
    // The half note has a cut-out head. Quavers carry one flag and semiquavers two.
    const head = 'M14.8 32.4C15.2 35.4 12.4 38.4 8.7 39.6C5.1 40.9 1.7 40.2 1.2 37.6C.6 34.8 3.6 31.6 7.3 30.3C11.1 29 14.2 29.7 14.8 32.4Z';
    path(kind==='half' ? head+'M3.4 37.8C5.7 37.5 11.2 34.4 12.8 32.1C10.8 31.9 5.1 35 3.4 37.8Z' : head,true);
    path('M13.15 4H14.85V33.1H13.15Z');
    if (kind==='eighth' || kind==='sixteenth') {
      path('M14.4 3.75C15.8 9.6 22.6 10.7 23 17.5C23.2 20.5 21.8 23.5 19.9 25L19.2 24.5C21.8 20.1 21.6 16.7 18.8 14.4C17.4 13.1 15.6 11.9 14.1 11.1Z');
      if (kind==='sixteenth') path('M14.4 12.1C15.9 16.3 20.9 17.5 21.1 22.5C21.2 25 20.1 27.1 18.3 28.8L17.7 28.3C19.6 25.1 19.5 22.2 17.5 20.6L14.1 18.2Z');
    }
    return svg;
  }

  function mount() {
    const events = new AbortController(), listen = {capture:true,signal:events.signal};
    const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const live = new Map();
    const limit = 8;
    let bag = [], previous, lastControl, lastClick = -Infinity, frame = 0;
    const pending = [];
    const root = document.documentElement;
    function next() {
      if (!bag.length) {
        bag = kinds.slice();
        for (let i=bag.length-1;i>0;i--) {
          const j=Math.floor(Math.random()*(i+1));
          [bag[i],bag[j]]=[bag[j],bag[i]];
        }
        if (bag[0]===previous) [bag[0],bag[1]]=[bag[1],bag[0]];
      }
      previous=bag.shift();
      return previous;
    }
    function remove(node) {
      const motion = live.get(node);
      live.delete(node);
      if (motion) { motion.onfinish=null; motion.cancel(); }
      node.remove();
    }
    function clear() {
      cancelAnimationFrame(frame); frame=0; pending.length=0;
      for (const node of live.keys()) remove(node);
    }
    function burst(x,y,parent,onDark) {
      const size=24+Math.random()*8;
      const left=Math.max(0,Math.min(innerWidth-size,x-size*.38));
      const top=Math.max(0,Math.min(innerHeight-size,y-size*.76));
      const note=glyph(next());
      const paint=document.createElement('div');
      paint.className='e8-note-burst';
      paint.setAttribute('aria-hidden','true');
      paint.inert=true;
      const direction=left<50 ? 1 : left>innerWidth-75 ? -1 : Math.random()<.5 ? -1 : 1;
      const drop=top<65 ? 1 : -1;
      const drift=direction*(15+Math.random()*18);
      const lift=drop*(30+Math.random()*18);
      const tilt=direction*(7+Math.random()*15);
      Object.assign(paint.style,{left:left+'px',top:top+'px',height:size+'px',color:onDark?'#ffdf9b':'#883d38'});
      paint.append(note);
      if (live.size>=limit) remove(live.keys().next().value);
      // A manual popover can paint above a native modal and stays pointer-transparent.
      if (paint.showPopover) {
        paint.popover='manual';
        parent.append(paint);
        try { paint.showPopover(); } catch { /* The origin dialog may have just closed. */ }
      } else parent.append(paint);
      const motion=paint.animate([
        {transform:'translate(0,0) rotate(0) scale(.65)',opacity:0,offset:0},
        {transform:'translate('+drift*.14+'px,'+lift*.51+'px) rotate('+tilt*.60+'deg) scale(1.04)',opacity:1,offset:.22},
        {transform:'translate('+drift*.52+'px,'+lift+'px) rotate('+tilt+'deg) scale(1)',opacity:1,offset:.54},
        {transform:'translate('+drift+'px,'+lift*.79+'px) rotate('+tilt*.44+'deg) scale(.9)',opacity:0,offset:1}
      ],{duration:550+Math.random()*160,easing:'ease-out'});
      live.set(paint,motion);
      motion.onfinish=()=>remove(paint);
    }
    function handle(event) {
      if (document.hidden || root.hasAttribute('data-eighth-arrival') ||
          root.dataset.college!=='eighth' || quiet.matches || !Element.prototype.animate) return;
      const target=event.target;
      if (!(target instanceof Element) || target.closest('.e8-note-burst,.e8-grand-play')) return;
      const control=target.closest('button, a, label, summary, input, select, textarea, [role="button"], [role="tab"]');
      if (control?.closest('[disabled],[aria-disabled="true"],[inert]')) return;
      const now=performance.now();
      if (event.type==='change') {
        if (!target.matches('select,input[type=checkbox],input[type=radio],input[type=range]') ||
            (now-lastClick<240 && control===lastControl)) return;
      } else {
        if (event.button>0 || (target.closest('label') && !target.matches('input,select,textarea') &&
          target.closest('label').control)) return;
        lastClick=now;lastControl=control;
      }
      const pointer=event.type==='click' && event.detail>0 && (event.clientX!==0 || event.clientY!==0);
      const rect=pointer ? null : (control||target).getBoundingClientRect();
      const x=pointer ? event.clientX : rect.left+rect.width*.5;
      const y=pointer ? event.clientY : rect.top+rect.height*.45;
      const dark=Boolean(target.closest('.e8-cover,.e8-sound,.e8-record,#profile-edit,button.primary,.e8-black-key'));
      pending.push({x,y,dark});
      if (pending.length>limit) pending.shift();
      if (!frame) frame=requestAnimationFrame(()=>{
        frame=0;
        // Forms and filters may replace their controls in the click handler.
        // Land the feedback at the recorded point in the current top layer.
        const dialogs=document.querySelectorAll('dialog[open]');
        const parent=dialogs[dialogs.length-1]||document.body;
        for (const hit of pending.splice(0)) burst(hit.x,hit.y,parent,hit.dark);
      });
    }
    document.addEventListener('click',handle,listen);
    document.addEventListener('change',handle,listen);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();},listen);
    quiet.addEventListener('change',clear,{signal:events.signal});
    return {destroy(){events.abort();clear();}};
  }
  window.EighthNotes={glyph,mount};
})();
