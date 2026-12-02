(() => {
  'use strict';
  const t = (zh,en) => window.CampusI18n.t(zh,en);
  const mix = (a,b,p) => a+(b-a)*p;
  const ease = n => { const p=Math.max(0,Math.min(1,n)); return p*p*(3-2*p); };
  const duration = 1700;

  // Both flower borders were composed from these same two botanical cutouts.
  // Keep the original pigment and separate the upper sprigs at a narrow stem.
  function flowerBorder() {
    const border=document.createElement('div');
    border.className='la-scenery la-flowers';
    border.setAttribute('aria-hidden','true');
    const ns='http://www.w3.org/2000/svg';
    function node(tag,attrs,parent) {
      const el=document.createElementNS(ns,tag);
      for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
      parent.append(el);
      return el;
    }
    const crowns=[
      {side:'left',x:0,w:352,stem:[28,779],root:[25,984],
        outline:'M24 777 L33 781 L43 763 L61 753 L83 748 L112 740 L116 697 L32 695 L30 747 Z'},
      {side:'right',x:1120,w:480,stem:[1543,735],root:[1573,987],
        outline:'M1538 736 L1547 737 L1553 723 L1556 709 L1550 698 L1542 696 L1537 704 L1522 699 L1496 700 L1500 715 L1520 723 Z'}
    ];
    for (const {side,x,w,stem,root,outline} of crowns) {
      const art=node('svg',{class:'la-border-'+side,viewBox:[x,680,w,320].join(' '),preserveAspectRatio:'none',focusable:'false'},border);
      const defs=node('defs',{},art);
      const id='la-botany-'+side;
      node('image',{id,href:'ling-poem-flowers.webp',width:1600,height:1000},defs);
      const keep=node('clipPath',{id:id+'-root'},defs);
      node('path',{d:'M'+x+' 680 h'+w+' v320 h-'+w+'Z '+outline,'clip-rule':'evenodd'},keep);
      const tip=node('clipPath',{id:id+'-tip'},defs);
      node('path',{d:outline},tip);
      const plants=node('g',{class:'la-rooted-grass'},art);
      const sprig=node('g',{class:'la-tender-sprig'},plants);
      plants.style.transformOrigin=root[0]+'px '+root[1]+'px';
      sprig.style.transformOrigin=stem[0]+'px '+stem[1]+'px';
      node('use',{href:'#'+id,'clip-path':'url(#'+id+'-tip)'},sprig);
      node('use',{href:'#'+id,'clip-path':'url(#'+id+'-root)'},plants);
    }
    return border;
  }

  function layer(name) {
    const picture = document.createElement('picture');
    picture.className = 'la-scenery la-'+name;
    const mobile = document.createElement('source');
    mobile.media = '(orientation:portrait)';
    mobile.srcset = 'ling-poem-'+name+'-mobile.webp';
    const img = new Image();
    img.alt = '';
    img.src = 'ling-poem-'+name+'.webp';
    picture.append(mobile,img);
    return picture;
  }

  function mount(section, sectionLink) {
    const hero = section.querySelector('.cd-intro');
    const main = section.closest('main');
    const original = hero.querySelector('.ling-atlas-art');
    const canvas = document.createElement('canvas');
    canvas.className = 'ling-painting';
    canvas.setAttribute('aria-hidden','true');
    original.after(canvas);
    const painting = window.LingPainting.mount(canvas,original);
    const viewport = painting.viewport;
    const ridge=document.createElement('div');
    ridge.className='la-next-ridge';
    viewport.prepend(ridge);
    const ridgeLife=window.LingForestLife.mount(ridge,'ridge');
    const detail = hero.querySelector('.cd-detail');
    const line = document.createElement('div');
    line.className = 'la-line-slot';
    detail.before(line);
    detail.classList.add('la-atlas-line');
    line.append(detail);
    const companion = window.LingCompanion.mount(hero,original,painting,hero.querySelector('.ling-summon'));
    const back = document.createElement('button');
    back.type='button';
    back.className='ling-forest-return';
    hero.append(back);
    const events = new AbortController(), listen = {signal:events.signal};
    const quiet = matchMedia('(prefers-reduced-motion:reduce), (forced-colors:active)');
    const locked = [];
    let mode = 'reading', raf = 0, progress = 0, keyboard = false, dead = false;
    let entry, verse, summon, skip, shade, forestLife, flowersSource, layers = [];
    let layout, transition=0;

    function update() {
      back.textContent=t('返回林中','Return to the forest');
      companion.update();
      if (!entry) return;
      const english = document.documentElement.lang.startsWith('en');
      verse.lang = english ? 'en' : 'zh-CN';
      verse.children[0].textContent = t('野芳发而幽香','Wildflowers open, fragrant.');
      verse.children[1].textContent = t('佳木秀而繁阴','Fine trees flourish in deep shade.');
      summon.firstElementChild.textContent = t('轻触白泽','Touch Bai Ze');
      summon.setAttribute('aria-label',t('轻触白泽，进入修读图鉴','Touch Bai Ze to enter the course atlas'));
      skip.textContent = t('直接进入','Skip intro');
    }

    function measure() {
      if (mode === 'reading') return;
      const {width:w,height:h,left,top} = viewport.getBoundingClientRect();
      const home = painting.framing();
      const portrait = h>w;
      // The last grounded paw lies at (925, 374) in the 1080-unit master.
      // Its position registers to the sloping stone in each landscape plate.
      const scale = Math.min(w*(portrait?.85:.52)/500,h*.46/373);
      const x = w*.5-830*scale;
      const y = (portrait ? h*.641-.8*373*scale : h*.742-373*scale)-4*scale;
      const r = home.rect;
      const corner = getComputedStyle(hero);
      const rounded = ['borderTopLeftRadius','borderTopRightRadius','borderBottomRightRadius','borderBottomLeftRadius']
        .map((key,i) => r.bottom<hero.getBoundingClientRect().bottom-1 && i>=2 ? 0 : parseFloat(corner[key])||0);
      layout={w,h,x,y,scale,toX:home.x-left,toY:home.y-top,toScale:home.scale,
        clip:[Math.max(0,r.top-top),Math.max(0,w-r.right+left),Math.max(0,h-r.bottom+top),Math.max(0,r.left-left)],rounded};
      Object.assign(summon.style,{left:(left+x+575*scale)+'px',top:(top+y)+'px',
        width:(505*scale)+'px',height:(378*scale)+'px'});
      render(progress);
    }

    function render(p) {
      if (!layout) return;
      progress=p;
      const {x,y,scale,toX,toY,toScale,clip,rounded,h}=layout;
      const travel=ease((p-.065)/.855);
      // The subject is projected once, through the same lens throughout.
      // This small arc lifts the gaze from the stone before settling onto the ridge.
      painting.place(mix(x,toX,travel),mix(y,toY,travel)-Math.sin(Math.PI*travel)*Math.min(24,h*.028),
        mix(scale,toScale,travel));
      const aperture=ease((p-.22)/.73);
      const edges=clip.map(v=>v*aperture+'px');
      viewport.style.clipPath='inset('+edges.join(' ')+' round '+
        rounded.map(v=>v*aperture+'px').join(' ')+')';
      viewport.style.setProperty('--la-drift',String(ease(p/.92)));
      ridge.style.inset=shade.style.inset=edges.join(' ');
      painting.joinPlume(1-ease((p-.88)/.115));
      shade.style.opacity=ease((p-.45)/.5);
      viewport.style.setProperty('--la-seam',(-27+154*ease((p-.18)/.59))+'%');
      viewport.style.setProperty('--la-woods',String(1-ease((p-.14)/.55)));
      viewport.style.setProperty('--la-flora',String(1-ease((p-.055)/.52)));
      layers[2].toggleAttribute('data-resting',p>=.575 || document.hidden);
      const woodland=1-ease((p-.14)/.49), summit=ease((p-.34)/.50);
      forestLife.element.style.opacity=woodland;
      ridgeLife.element.style.opacity=summit;
      forestLife.setActive(woodland>0);
      ridgeLife.setActive(summit>0);
      main.style.setProperty('--la-ink',String(layout.w<=640 ? ease((p-.79)/.20) : ease((p-.50)/.44)));
      document.body.style.setProperty('--la-page-ink',String(ease((p-.45)/.41)));
    }

    function finish(focus=false) {
      if (mode==='reading') return;
      cancelAnimationFrame(raf);
      transition++;
      mode='reading';
      delete main.dataset.lingArrival;
      delete document.documentElement.dataset.lingOpening;
      main.style.removeProperty('--la-ink');
      document.body.style.removeProperty('--la-page-ink');
      viewport.classList.remove('ling-poem');
      viewport.removeAttribute('style');
      for (const picture of layers) picture.remove();
      forestLife.setActive(false);
      forestLife.element.remove();
      shade.remove();
      ridge.style.removeProperty('inset');
      ridgeLife.element.style.removeProperty('opacity');
      ridgeLife.setActive(true);
      painting.joinPlume(0);
      entry.remove();
      painting.home();
      painting.setProgress(1);
      for (const node of locked) node.inert=false;
      locked.length=0;
      if (focus && !document.hidden && !document.querySelector('dialog[open]'))
        hero.querySelector('.ling-guide-action')?.focus({preventScroll:true});
    }

    function waitInForest(focus) {
      cancelAnimationFrame(raf);
      transition++;
      mode='waiting';
      main.dataset.lingArrival=mode;
      delete entry.dataset.running;
      entry.inert=false;
      summon.disabled=false;
      render(0);
      if (focus && !document.hidden && !document.querySelector('dialog[open]')) summon.focus({preventScroll:true});
    }

    function settleMotion() {
      if (mode==='returning') waitInForest(keyboard);
      else if (mode==='running') finish(keyboard);
    }

    async function travel(returning) {
      const id=++transition;
      mode=returning?'returning':'running';
      main.dataset.lingArrival=mode;
      entry.dataset.running='';
      entry.inert=returning;
      summon.disabled=true;
      if (quiet.matches || document.hidden) {settleMotion();return;}
      if (returning) {
        // A course deep link can reach the atlas before any forest plate was loaded.
        const plates=[layers[0].lastElementChild,layers[1].lastElementChild,flowersSource];
        await Promise.allSettled(plates.map(image=>image.decode()));
        if (id!==transition) return;
      }
      const started=performance.now(), length=returning?1100:duration;
      function tick(now) {
        const p=Math.min(1,(now-started)/length);
        render(returning?1-p:p);
        if (p===1) settleMotion();
        else raf=requestAnimationFrame(tick);
      }
      raf=requestAnimationFrame(tick);
    }

    function begin(event) {
      if (mode!=='waiting') return;
      keyboard=event.detail===0;
      travel(false);
    }

    function createEntry() {
      layers=[layer('distance'),layer('woods'),flowerBorder()];
      flowersSource=new Image();
      flowersSource.src='ling-poem-flowers.webp';
      // The destination extends to the edge of the moving frame. Revealing
      // it across the paper keeps the two moons from dissolving into each other.
      forestLife=window.LingForestLife.mount(viewport,'forest');
      forestLife.setActive(false);
      shade=document.createElement('div');
      shade.className='la-ridge-shade';
      entry=document.createElement('div');
      entry.className='la-entry';
      entry.setAttribute('role','region');
      entry.setAttribute('aria-labelledby','ling-poem-verse');
      verse=document.createElement('p');
      verse.id='ling-poem-verse';verse.className='la-inscription';
      verse.append(document.createElement('span'),document.createElement('span'));
      summon=document.createElement('button');
      summon.type='button';summon.className='la-summon';summon.append(document.createElement('span'));
      skip=document.createElement('button');skip.type='button';skip.className='la-skip';
      entry.append(verse,summon,skip);
      summon.addEventListener('click',begin,listen);
      skip.addEventListener('click',e=>finish(e.detail===0),listen);
    }

    function openPainting(returning=false) {
      if (mode!=='reading') return;
      if (!entry) createEntry();
      companion.reset();
      progress=returning?1:0;
      mode=returning?'returning':'waiting';
      main.dataset.lingArrival=mode;
      document.documentElement.dataset.lingOpening='';
      viewport.classList.add('ling-poem');
      ridge.after(layers[0],layers[1],forestLife.element);
      viewport.append(layers[2],shade);
      document.body.append(entry);
      for (const node of document.querySelectorAll('.degree-header,#skip-ledger,main')) {
        if (!node.inert) {node.inert=true;locked.push(node);}
      }
      update();
      window.scrollTo({top:0,behavior:'instant'});
      measure();
      if (returning) travel(true);
      else waitInForest(false);
    }

    back.addEventListener('click',e=>{keyboard=e.detail===0;openPainting(true);},listen);
    const resize = new ResizeObserver(measure);
    resize.observe(original);
    window.addEventListener('resize',measure,listen);
    window.visualViewport?.addEventListener('resize',measure,listen);
    window.addEventListener('hashchange',()=>finish(),listen);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) settleMotion();
      if(mode==='waiting') layers[2].toggleAttribute('data-resting',document.hidden);
    },listen);
    document.addEventListener('keydown',e=>{
      if (mode==='reading' || document.querySelector('dialog[open]')) return;
      if (e.key==='Escape' || (e.key==='Tab' && mode!=='waiting')) {
        e.preventDefault();
        if (mode==='returning') waitInForest(true);
        else finish(true);
      }
    },listen);
    quiet.addEventListener('change',()=>{if(quiet.matches) settleMotion();},listen);
    painting.ready.then(ok=>{if(ok && !dead) hero.dataset.paintReady='';});
    if (!sectionLink) openPainting();
    return {update,destroy() {
      dead=true;finish();events.abort();resize.disconnect();
      forestLife?.destroy();ridgeLife.destroy();
      companion.destroy();painting.destroy();canvas.remove();
    }};
  }
  window.LingArrival={mount};
})();
