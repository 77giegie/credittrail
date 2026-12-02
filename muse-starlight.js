(() => {
  'use strict';

  const controls = [
    'button', 'summary', '[role="button"]', '[role="tab"]', 'a.btn', 'a.degree-brand', '.skip-link',
    'input:is([type="button"],[type="submit"],[type="reset"])', 'select:not([multiple]):not([size])',
    'label.college-follow', 'label.gr-ack'
  ].join(',');
  const faceSelectors = [
    ['.muse-pin', '.muse-pin-name'],
    ['.muse-sky-anchor', '.ms-anchor-caption'],
    ['.degree-brand', '.trail-mark'],
    ['.college-choice', '.college-choice-caption']
  ];
  function faceOf(control) {
    for (const [match, face] of faceSelectors) {
      if (control.matches(match)) return control.querySelector(face) || control;
    }
    return control;
  }

  function mount() {
    const root = document.documentElement;
    const abort = new AbortController();
    const listen = {signal: abort.signal};
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = matchMedia('(forced-colors: active)');
    const layer = document.createElement('div');
    layer.className = 'mss-dust-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.inert = true;
    if (layer.showPopover) layer.popover = 'manual';
    const bursts = new Map();
    const palette = [183, 216, 263, 287, 328, 21, 44, 148];
    const recentHues = [];
    const skipLink = document.querySelector('.skip-link');
    const scrollAreas = new Set();
    let frame = 0, scrollFrame = 0, disposed = false;
    let lightMap = null;
    // Read the luminance of the local print once. Gold gas clouds need more ink
    // behind white lettering than indigo dust. The colour layer is untouched.
    const source = new Image();
    source.onload = () => {
      if (disposed) return;
      const canvas = document.createElement('canvas');
      canvas.width = 192;
      canvas.height = Math.round(canvas.width * source.height / source.width);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(source,0,0,canvas.width,canvas.height);
      const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const linear = Array.from({length:256},(_,i)=>i<=10 ? i/3294.6 : ((i/255+.055)/1.055)**2.4);
      const values = new Uint8Array(canvas.width * canvas.height);
      for (let i=0;i<values.length;i++) {
        const j=i*4;
        const luminance=.2126*linear[pixels[j]]+.7152*linear[pixels[j+1]]+.0722*linear[pixels[j+2]];
        values[i]=Math.round(255*(luminance<=.0031308 ? luminance*12.92 : 1.055*luminance**(1/2.4)-.055));
      }
      lightMap={values,width:canvas.width,height:canvas.height};
      refresh();
    };
    if (location.protocol !== 'file:') source.src = window.MuseGalaxy.field().url;
    function inkDensity(map,rect,x,y) {
      if (!lightMap) return .52;
      const {values,width,height}=lightMap;
      let peak=0;
      // Across the text band only. Ignore isolated star pinpricks.
      for (const v of [.32,.5,.68]) {
        const row=Math.floor(((-y+v*rect.height)/map.height%1+1)%1 * height);
        for (const u of [.08,.22,.36,.5,.64,.78,.92]) {
          const col=Math.floor(((-x+u*rect.width)/map.width%1+1)%1 * width);
          peak=Math.max(peak,values[row*width+col]);
        }
      }
      return Math.max(.06,1-98/Math.max(1,peak-12));
    }

    // Crop the same repeatable print used by the full-screen galaxy. Using
    // border-box as the CSS origin makes the first painted pixel unambiguous.
    function sample() {
      if (disposed || root.dataset.college !== 'muse') return;
      const map = window.MuseGalaxy.field();
      const faces = new Set(Array.from(document.querySelectorAll(controls))
        .filter(control=>!control.closest('.mp-opening')).map(faceOf));
      // Rounded labels and dialog footers can change a surface's geometry.
      // Let all the material styles take effect before registering any crops.
      for (const face of faces) {
        if (!face.hasAttribute('data-muse-film')) face.setAttribute('data-muse-film','');
      }
      root.style.setProperty('--mss-sky', 'url("'+map.url+'")');
      root.style.setProperty('--mss-size', map.width+'px '+map.height+'px');
      register(faces,map);
    }
    function register(faces,map) {
      const samples = [];
      for (const face of faces) {
        const r = face.getBoundingClientRect();
        if (r.width && r.height) {
          const x=map.left-r.left,y=map.top-r.top;
          samples.push([face,x,y,inkDensity(map,r,x,y)]);
        }
      }
      for (const [face,x,y,ink] of samples) {
        face.style.setProperty('--mss-position', x.toFixed(2)+'px '+y.toFixed(2)+'px');
        face.style.setProperty('--mss-ink',ink.toFixed(3));
      }
    }
    // Normal page buttons travel with the field, so they need no measurements
    // during document scroll. The fixed skip link and modal controls do.
    function trackScroll(event) {
      if (event.target instanceof Element && event.type==='scroll') scrollAreas.add(event.target);
      if (scrollFrame) return;
      scrollFrame=requestAnimationFrame(()=>{
        scrollFrame=0;
        if (disposed || root.dataset.college!=='muse') return;
        const faces = new Set(skipLink ? [skipLink] : []);
        for (const dialog of document.querySelectorAll('dialog[open]')) scrollAreas.add(dialog);
        for (const area of scrollAreas) {
          for (const face of area.querySelectorAll('[data-muse-film]')) faces.add(face);
        }
        scrollAreas.clear();
        register(faces,window.MuseGalaxy.field());
      });
    }
    function refresh() {
      if (!frame && !disposed) frame = requestAnimationFrame(() => {
        frame=0;
        sample();
      });
    }
    function placeLayer() {
      const dialogs = document.querySelectorAll('dialog[open]');
      const parent = dialogs[dialogs.length-1] || document.body;
      if (parent !== layer.parentNode) parent.append(layer);
      if (layer.showPopover && !layer.matches(':popover-open')) layer.showPopover();
    }
    function removeBurst(star) {
      clearTimeout(bursts.get(star));
      bursts.delete(star);
      star.remove();
      if (!bursts.size) layer.remove();
    }
    function clearBursts() { for (const star of bursts.keys()) removeBurst(star); }
    function sparkle(x,y) {
      if (disposed || document.hidden || root.dataset.college !== 'muse') return;
      const available=palette.filter(hue=>!recentHues.includes(hue));
      const hue=available[Math.floor(Math.random()*available.length)];
      recentHues.push(hue);
      if (recentHues.length>2) recentHues.shift();
      const burst=document.createElement('span');
      burst.className='mss-burst';
      burst.style.left=x+'px'; burst.style.top=y+'px';
      burst.style.setProperty('--mss-hue', String(hue));
      const still = reduced.matches || contrast.matches;
      burst.toggleAttribute('data-still', still);
      if (!still) {
        const count=8;
        const turn=Math.random()*Math.PI*2;
        for (let i=0;i<count;i++) {
          const speck=document.createElement('i');
          const angle=turn+(i+Math.random()*.48)*Math.PI*2/count;
          const radius=19+Math.random()*32;
          speck.style.setProperty('--mss-x', (Math.cos(angle)*radius).toFixed(1)+'px');
          speck.style.setProperty('--mss-y', (Math.sin(angle)*radius*.73-13).toFixed(1)+'px');
          speck.style.setProperty('--mss-angle', (Math.random()*55-27).toFixed(1)+'deg');
          speck.style.setProperty('--mss-span', (5+Math.random()*6).toFixed(1)+'px');
          speck.style.setProperty('--mss-delay', Math.round(Math.random()*76)+'ms');
          speck.style.setProperty('--mss-accent', String(hue+Math.round(Math.random()*62)-31));
          burst.append(speck);
        }
      }
      if (bursts.size>=4) removeBurst(bursts.keys().next().value);
      placeLayer();
      layer.append(burst);
      bursts.set(burst,setTimeout(()=>removeBurst(burst),still?250:780));
    }
    function activate(event) {
      if (event.button>0 || root.dataset.college!=='muse') return;
      const control=event.target.closest?.(controls);
      if (!control || control.matches(':disabled,[aria-disabled="true"]')) return;
      if (event.type==='change' && !control.matches('select:focus-visible')) return;
      // Native labels forward one further click to their checkbox.
      if (control.matches('label') && !event.target.matches('input')) return;
      const box=faceOf(control).getBoundingClientRect();
      if (!box.width || !box.height) return;
      const pointer=event.detail>0;
      const x=pointer?event.clientX:box.left+box.width/2;
      const y=pointer?event.clientY:box.top+box.height/2;
      // A native click may open or close a dialog or rebuild the clicked
      // control. Remember its coordinates, then put the light above the new UI.
      requestAnimationFrame(()=>sparkle(x,y));
    }

    const observer = new MutationObserver(records=>{
      // Build the effect outside the document. Ignore the few moves made to
      // insert those finished bursts; they do not move any material surface.
      if (records.every(record=>layer.contains(record.target) ||
          (record.type==='childList' && [...record.addedNodes,...record.removedNodes].every(node=>node===layer)))) return;
      if (bursts.size) placeLayer();
      refresh();
    });
    observer.observe(document.body,{subtree:true,childList:true,attributes:true,
      attributeFilter:['open','hidden','data-muse-sky','data-mg-rise']});
    const sizes = new ResizeObserver(refresh);
    for (const node of document.querySelectorAll('main,.degree-header')) sizes.observe(node);
    document.addEventListener('muse:field-ready',sample,listen);
    document.addEventListener('scroll',trackScroll,{capture:true,passive:true,signal:abort.signal});
    skipLink?.addEventListener('focus',trackScroll,listen);
    skipLink?.addEventListener('blur',trackScroll,listen);
    document.addEventListener('click',activate,{capture:true,signal:abort.signal});
    document.addEventListener('change',activate,{capture:true,signal:abort.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clearBursts();},listen);
    document.addEventListener('toggle',refresh,{capture:true,signal:abort.signal});
    window.addEventListener('resize',refresh,listen);
    reduced.addEventListener('change',clearBursts,listen);
    contrast.addEventListener('change',clearBursts,listen);
    refresh();
    return {refresh,destroy(){
      disposed=true;source.onload=null;lightMap=null;abort.abort();observer.disconnect();sizes.disconnect();
      cancelAnimationFrame(frame);cancelAnimationFrame(scrollFrame);scrollAreas.clear();clearBursts();layer.remove();
      for (const face of document.querySelectorAll('[data-muse-film]')) {
        face.removeAttribute('data-muse-film');face.style.removeProperty('--mss-position');face.style.removeProperty('--mss-ink');
      }
      root.style.removeProperty('--mss-size');root.style.removeProperty('--mss-sky');
    }};
  }
  window.MuseStarlight={mount};
})();
