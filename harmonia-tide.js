(() => {
  'use strict';

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = (tag, attributes) => {
    const el = document.createElementNS(svgNS, tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return el;
  };
  function block(className) {
    const el = document.createElement('div');
    el.className = className;
    return el;
  }

  // A shared contour keeps the breaking water, the dissolving old type and
  // the fresh type in its wake in register even on a tall, narrow sheet.
  function makeMasks(stage, band, width, height, reverse) {
    const defs = svg('defs', {});
    const wrapper = svg('svg', {class:'ha-tide-defs','aria-hidden':'true',focusable:'false'});
    const front = svg('path', {id:'ha-tide-front'});
    defs.append(front);
    const salt = svg('pattern', {id:'ha-tide-salt',patternUnits:'userSpaceOnUse',width:31,height:23});
    // Irregular flecks break the letterforms up just before the last ink runs.
    for (const [x,y,rx,ry] of [[3,5,1.8,.8],[9,17,1.1,1.7],[16,7,2.2,1.2],[26,12,2,.75],[22,22,1.2,1.6],[29,2,.8,.9]]) {
      salt.append(svg('ellipse',{cx:x,cy:y,rx,ry,fill:'white'}));
    }
    defs.append(salt);
    function fade(id, offset, feather) {
      const mask = svg('mask', {id,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse',
        x:0,y:0,width,height});
      // Reflect the entire ink contour, including its staggered feather, so
      // the old and new text stay upright as the return current moves left.
      const wash = svg('g', reverse ? {transform:'translate('+width+' 0) scale(-1 1)'} : {});
      mask.append(wash);
      const stripes = 12;
      for(let i=0;i<=stripes;i++) {
        wash.append(svg('use',{href:'#ha-tide-front',x:offset+feather*i/stripes,
          fill:i===0?'url(#ha-tide-salt)':'white',opacity:i===0?.8:1/(stripes+1-i)}));
      }
      defs.append(mask);
    }
    fade('ha-tide-dissolve',-.10*band,.30*band);
    fade('ha-tide-reveal',-.87*band,.46*band);
    wrapper.append(defs);
    stage.append(wrapper);
    return front;
  }

  function mount(workspace) {
    const events = new AbortController();
    const listen = {signal:events.signal};
    const quiet = matchMedia('(prefers-reduced-motion:reduce), (forced-colors:active)');
    let pending = null, current = null;

    function finish() {
      if(current) {
        cancelAnimationFrame(current.frame);
        current.draw?.dispose?.();
        current.stage.remove();
        current=null;
      }
      if(pending) {
        pending.panel.style.minHeight = pending.minHeight;
        pending=null;
      }
    }

    function capture(event) {
      finish();
      // If the next section is shorter, keep enough paper below the tabs
      // for the browser to maintain the reader's scroll position at low tide.
      const sheet = workspace.getBoundingClientRect();
      const footer = document.documentElement.scrollHeight - (sheet.bottom + window.scrollY);
      const keep = window.scrollY ? Math.max(0, Math.ceil(innerHeight - sheet.top - footer)) : 0;
      workspace.style.setProperty('--ha-sheet-depth', keep + 'px');
      if(quiet.matches || document.hidden || !window.HarmoniaSurf) return;
      const panel = workspace.querySelector('#degree-section-panel');
      if(!panel?.firstElementChild) return;
      const old = panel.getBoundingClientRect();
      const navigation = workspace.querySelector('.gr-break nav');
      const nav = navigation.getBoundingClientRect();
      const height = document.documentElement.clientHeight;
      const visible = Math.min(height,old.bottom)-Math.max(0,old.top);
      const navVisible = Math.min(height,nav.bottom)-Math.max(0,nav.top);
      // A mobile tab can be touched at the very foot of the screen. Carry the
      // crest over those tabs too without scrolling or moving keyboard focus.
      const washNav = innerWidth<760 && visible<100 && navVisible>16;
      if(visible<12 && !washNav) return;
      const {from,to} = event.detail;
      const buttons = Array.from(navigation.querySelectorAll('[data-tab]'));
      const source = buttons.findIndex(button=>button.dataset.tab===from);
      const target = buttons.findIndex(button=>button.dataset.tab===to);
      if(source<0 || target<0) return;
      const a = buttons[source].getBoundingClientRect(), b = buttons[target].getBoundingClientRect();
      const travelX = (b.left+b.width/2) - (a.left+a.width/2);
      // Wrapped rows can take the eye left even when advancing one section.
      // Vertically aligned buttons use reading order to break the tie.
      const reverse = Math.abs(travelX)<1 ? target<source : travelX<0;
      pending = {old,nav,washNav,panel,to,reverse,minHeight:panel.style.minHeight,
        children:Array.from(panel.children)};
      if(visible>0) panel.style.minHeight = Math.min(old.height, height-old.top)+'px';
    }

    function show(event) {
      if(!pending) return;
      if(current || event.detail.tab!==pending.to || document.hidden || quiet.matches) {
        finish();
        return;
      }
      const {panel,old,nav,washNav,children,reverse} = pending;
      const next=panel.getBoundingClientRect(), origin=workspace.getBoundingClientRect();
      const viewHeight=document.documentElement.clientHeight;
      const pageTop=Math.max(0,Math.min(old.top,next.top));
      const pageBottom=Math.min(viewHeight,Math.max(old.bottom,next.bottom));
      const top = washNav ? Math.max(0,Math.min(nav.top,pageTop)) : pageTop;
      const bottom = washNav ? Math.min(viewHeight,Math.max(nav.bottom,pageBottom)) : pageBottom;
      const left=next.left, width=next.width, height=bottom-top;
      if(width<2 || height<12) {finish();return;}
      const stage = block('ha-tide-stage');
      stage.dataset.flow = reverse ? 'left' : 'right';
      Object.assign(stage.style,{left:(left-origin.left)+'px',top:(top-origin.top)+'px',
        width:width+'px',height:height+'px'});
      stage.inert=true;
      stage.setAttribute('aria-hidden','true');

      const page=block('ha-tide-page');
      const pageY=pageTop-top, pageHeight=Math.max(0,pageBottom-pageTop);
      Object.assign(page.style,{left:0,top:pageY+'px',width:'100%',height:pageHeight+'px'});
      const paper=block('ha-tide-paper'), ink=block('ha-tide-ink');
      const copy=block('gr-panels ha-tide-print');
      // Keep the outgoing DOM, including expanded course groups and native
      // form values. It has already been retired by the synchronous renderer.
      for(const child of children) {
        if(child.isConnected) continue;
        child.removeAttribute('id');
        for(const node of child.querySelectorAll('[id]')) node.removeAttribute('id');
        copy.append(child);
      }
      Object.assign(copy.style,{left:(old.left-left)+'px',top:(old.top-pageTop)+'px',width:old.width+'px'});
      ink.append(copy);
      page.append(paper,ink);
      stage.append(page);
      const surf=window.HarmoniaSurf, band=surf.band(width);
      const front=makeMasks(stage,band,width,pageHeight,reverse);
      const canvas=document.createElement('canvas');
      canvas.className='ha-tide-surf';
      stage.append(canvas);
      workspace.append(stage);
      // Only the visible portion ever receives a canvas or an animated mask.
      const draw=surf.make(canvas);
      const active={stage,draw,frame:0};
      current=active;
      const duration=960, segments=Math.max(4,Math.ceil(pageHeight/18));
      let start;
      function paint(now) {
        if(start===undefined) start=now;
        const p=Math.min(1,(now-start)/duration);
        if(p>=1){finish();return;}
        if(pageHeight>0){
          const points=[];
          for(let i=0;i<=segments;i++){
            const y=pageHeight*i/segments;
            const x=surf.edge(p,y+pageY,width,height);
            points.push(x.toFixed(1)+' '+y.toFixed(1));
          }
          // The right edge stays outside the viewport for every offset of the feather.
          front.setAttribute('d','M'+points.join('L')+'H'+(width+band*2)+'V0Z');
        }
        draw(p);
        active.frame=requestAnimationFrame(paint);
      }
      paint(performance.now());
    }

    workspace.addEventListener('degree:section-leave',capture,listen);
    window.addEventListener('degree:view-change',show,listen);
    // The live incoming page is usable throughout. Clear the visual copy if
    // someone reaches for a course, starts scrolling or opens a dialog.
    function interact(e) {
      if(current && !e.target.closest?.('[data-tab]')) finish();
    }
    document.addEventListener('pointerdown',interact,{capture:true,signal:events.signal});
    document.addEventListener('keydown',interact,{capture:true,signal:events.signal});
    workspace.addEventListener('focusin',interact,listen);
    window.addEventListener('resize',finish,listen);
    window.addEventListener('scroll',finish,{passive:true,signal:events.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)finish();},listen);
    quiet.addEventListener('change',finish,listen);
    return {destroy(){events.abort();finish();workspace.style.removeProperty('--ha-sheet-depth');}};
  }
  window.HarmoniaTide={mount};
})();
