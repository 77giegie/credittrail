(() => {
  'use strict';

  const script = document.currentScript.src;
  const tau = Math.PI * 2;
  const band = width => Math.max(118, Math.min(360, width * .34));
  const clamp = n => Math.max(0, Math.min(1, n));
  const motion = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  let water, loading;

  // CSS coordinates, shared with the masks on the outgoing and incoming ink.
  function edge(p, y, width, height) {
    const depth = band(width);
    const span = Math.max(135, Math.min(height, 640));
    const phase = y / span * tau;
    const swell = .064 * Math.sin(phase * 1.12 - p * 4.9)
      + .028 * Math.sin(phase * 2.6 + p * 5.1)
      + .013 * Math.sin(phase * 6.3 - p * 7);
    return -depth * .27 - 34 + (width + depth * 1.27 + 68) * p + depth * swell;
  }

  function asset(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = new URL(file, script).href;
    });
  }

  function primeWater() {
    if (loading) return;
    loading = Promise.all([asset('harmonia-surf-water.webp'), asset('harmonia-surf-mask.webp')]).then(([sea, mask]) => {
      const plate = document.createElement('canvas');
      const w = mask.width, h = mask.height;
      plate.width = w;
      plate.height = h * 2;
      const g = plate.getContext('2d');
      if (!g) return;
      g.drawImage(sea, 0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(mask, 0, 0);
      // A reflected second tile meets the first at the exact same waterline.
      g.globalCompositeOperation = 'source-over';
      g.translate(0, h * 2);
      g.scale(1, -1);
      g.drawImage(plate, 0, 0, w, h, 0, 0, w, h);
      water = plate;
    }).catch(() => {});
  }

  function randomSource(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function simpleWater(ctx, p, w, h) {
    const depth = band(w);
    const left = edge(p, h / 2, w, h);
    const sheen = ctx.createLinearGradient(left - depth, 0, left + depth * .05, 0);
    sheen.addColorStop(0, 'rgba(11,89,120,0)');
    sheen.addColorStop(.48, 'rgba(16,98,127,.52)');
    sheen.addColorStop(.77, 'rgba(17,133,149,.85)');
    sheen.addColorStop(.92, 'rgba(133,212,207,.87)');
    sheen.addColorStop(1, 'rgba(230,245,239,.97)');
    for (let y = 0; y < h; y += 4) {
      const x = edge(p, y, w, h);
      ctx.fillStyle = sheen;
      ctx.fillRect(x-depth, y, depth, 4);
      ctx.fillStyle = '#e7f5ec';
      ctx.fillRect(x - 3 - Math.sin(y * .1 + p * 11) * 2, y, 2, 4);
    }
  }

  function make(canvas) {
    let ctx;
    try { ctx = canvas.getContext('2d'); } catch {}
    let stageWidth = 0, stageHeight = 0, ratio = 1, previous = null;
    const seed = randomSource(29836);
    const spray = Array.from({length: 62}, () => ({
      y:seed(), group:seed(), start:seed(), span: .14 + seed() * .31, size:.4 + seed() ** 2 * 1.8,
      speed:.22 + seed() * .76, lift:seed() * .9
    }));
    if (ctx) primeWater();
    else canvas.classList.add('ha-foam-fallback');

    function draw(p) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      if (!ctx) {
        canvas.style.setProperty('--ha-foam-x', edge(p, h / 2, w, h) + 'px');
        canvas.style.setProperty('--ha-foam-band', band(w) + 'px');
        return;
      }
      if (w !== stageWidth || h !== stageHeight) {
        stageWidth = w; stageHeight = h;
        ratio = Math.min(devicePixelRatio || 1, 1.45, Math.sqrt(1250000 / (w*h)));
        canvas.width = Math.max(1, Math.round(w * ratio));
        canvas.height = Math.max(1, Math.round(h * ratio));
        ctx.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
        previous = null;
      }
      const depth = band(w), mid = edge(p, h / 2, w, h);
      if (previous === null || Math.abs(mid - previous) > depth / 2) ctx.clearRect(0, 0, w, h);
      else ctx.clearRect(Math.min(mid, previous) - depth * 1.27 - 4, 0,
        Math.abs(mid - previous) + depth * 1.80 + 17, h);
      previous = mid;
      if (p <= 0 || p >= 1) return;
      if (water) {
        // Small adjacent strips sample the same moving photographic surface.
        // Its longitudinal drift and cross-flow are different from the crest's travel.
        const stride = Math.max(3, Math.ceil(canvas.height / 210));
        const syScale = water.width / (depth * 1.08);
        const advect = p * depth * .23;
        for (let row = 0; row < canvas.height; row += stride) {
          const y = row * h / canvas.height;
          const dh = Math.min(stride, canvas.height - row) * h / canvas.height;
          const swell = Math.sin(y * .009 + p * 4.1);
          const stretch = 1 + .026 * swell + .012 * Math.sin(y * .033 - p * 6);
          const dx = edge(p, y, w, h) - .916 * depth * stretch;
          const sy = ((y + advect + 9 * swell + 2.5 * Math.sin(y * .045 - p * 6)) * syScale + water.height) % water.height;
          const sh = dh * syScale;
          const first = Math.min(water.height - sy, sh);
          ctx.drawImage(water, 0, sy, water.width, first, dx, y, depth * stretch, dh*first/sh);
          if (first < sh) ctx.drawImage(water, 0, 0, water.width, sh-first,
            dx, y + dh*first/sh, depth*stretch, dh*(1-first/sh));
        }
      } else simpleWater(ctx, p, w, h);

      const count = Math.min(spray.length, Math.max(12, Math.round(h / 9)));
      for (let i = 0; i < count; i++) {
        const drop = spray[i], age = (p / drop.span + drop.start) % 1;
        const foam = Math.sin(Math.PI * age);
        const baseY = drop.y * (h + 55) - 23;
        const x = edge(p, baseY, w, h) + depth * (.015 + .142 * age * drop.speed)
          + 1.8 * Math.sin(i + p * 8);
        const y = baseY + age*age*18 - foam*15*drop.lift;
        ctx.beginPath();
        ctx.ellipse(x, y, drop.size * (1.35 + drop.speed * .7), drop.size * .76, -.48 + age * .7, 0, tau);
        ctx.fillStyle = drop.group > .36 ? 'rgba(235,249,246,' + (foam*.84) + ')' : 'rgba(35,125,143,'+(foam*.49)+')';
        ctx.fill();
      }
    }
    draw.dispose = () => {
      canvas.classList.remove('ha-foam-fallback');
      canvas.style.removeProperty('--ha-foam-x');
      canvas.style.removeProperty('--ha-foam-band');
    };
    return draw;
  }

  // Four distinct water impulses share the same curved, translucent surfaces.
  function splashFrame(g, kind, p, drops, handed, size) {
    g.clearRect(0, 0, size, size);
    const pulse = Math.sin(Math.PI * Math.min(1, p * 1.08));
    const spread = 1 - (1-p)**2;
    const fade = Math.min(1, p*13) * (1 - clamp((p-.65)/.35));
    g.save(); g.translate(size/2, size*.61); g.scale(handed, 1);
    g.globalAlpha = fade;
    g.lineJoin = g.lineCap = 'round';
    function ripple(rx, ry, x, y, opacity) {
      if (rx < 1) return;
      g.beginPath();
      g.ellipse(x,y,rx,ry,-.11,.08,tau-.18);
      g.strokeStyle = 'rgba(12,94,124,'+opacity*.72+')'; g.lineWidth = 2.3; g.stroke();
      g.beginPath(); g.ellipse(x,y-.8,rx,ry,-.11,.2,Math.PI*1.52);
      g.strokeStyle = 'rgba(216,253,250,'+opacity+')'; g.lineWidth = 1.1; g.stroke();
    }
    function sheet(outline) {
      const glaze = g.createLinearGradient(0,-37*pulse,0,3);
      glaze.addColorStop(0,'rgba(225,254,250,.93)');
      glaze.addColorStop(.22,'rgba(116,212,215,.75)');
      glaze.addColorStop(.67,'rgba(15,121,151,.63)');
      glaze.addColorStop(1,'rgba(22,92,128,.23)');
      g.beginPath(); outline(); g.closePath();
      g.fillStyle = glaze; g.fill();
      g.strokeStyle = 'rgba(27,108,137,.66)'; g.lineWidth = 1.6; g.stroke();
      g.strokeStyle = 'rgba(210,248,246,.92)'; g.lineWidth = .85; g.stroke();
    }
    if (kind === 'ripple') {
      for (let i=0; i<3; i++) {
        const run=clamp((p-i*.13)/.89);
        ripple(57*run,16*run,-2*run,i*1.3,Math.sin(Math.PI*run));
      }
    } else {
      ripple(43*spread,9*spread,0,2,.71-p*.36);
      if (kind === 'crown') {
        const xs=[-32,-23,-15,-5,3,11,19,31];
        const heights=[12,27,16,32,11,23,19,11];
        sheet(()=>{
          g.moveTo(-18*spread,1);
          for (let i=0; i<xs.length; i++) {
            const x=xs[i]*spread, y=-heights[i]*pulse;
            g.quadraticCurveTo(x-1,4*pulse,x,y);
            g.quadraticCurveTo(x+1.6,y-1,x+2.8,y+4*pulse);
          }
          g.quadraticCurveTo(21*spread,8*pulse,-18*spread,1);
        });
      } else if (kind === 'curl') {
        const w=42*spread, h=35*pulse;
        sheet(()=>{
          g.moveTo(-w*.92,2); g.bezierCurveTo(-w*.25,3,w*.06,-h*.12,w*.18,-h*.61);
          g.bezierCurveTo(w*.29,-h*1.32,w*.95,-h*1.03,w*.93,-h*.48);
          g.bezierCurveTo(w*.81,-h*.83,w*.53,-h*.75,w*.51,-h*.40);
          g.bezierCurveTo(w*.45,-h*.08,w*.71,-1,w*.84,1);
          g.quadraticCurveTo(-w*.1,5,-w*.92,2);
        });
      } else {
        for(let i=0;i<3;i++){
          const tip=(35-i*16)*spread, height=(29+i*5)*pulse;
          sheet(()=>{
            g.moveTo(-9+i*4,1);g.quadraticCurveTo(tip*.7,-height*.48,tip,-height);
            g.quadraticCurveTo(tip*1.09+4,-height*.86,tip*.69+4,-height*.45);
            g.quadraticCurveTo(tip*.38+6,-2,7+i*2,3);
          });
        }
      }
    }
    for (const d of drops) {
      const age=clamp((p-d.delay)/(.73-d.delay*.3));
      if (age<=0 || age>=1) continue;
      const height=kind==='ripple'?9:kind==='fan'?45:33;
      const dir=kind==='fan'?.15+d.direction*1.19:d.direction*Math.PI;
      const x=Math.sin(dir)*age*(26+37*d.speed);
      const y=-Math.sin(age*Math.PI)*height*(.37+.73*d.lift)+Math.cos(dir)*6*age;
      const r=d.size*(1-.4*age);
      g.beginPath();g.ellipse(x,y,r*(1.08+.65*Math.abs(x)/56),r,-.52+age*.8,0,tau);
      g.fillStyle='rgba(36,136,159,'+Math.sin(age*Math.PI)*.87+')';g.fill();
      g.beginPath();g.ellipse(x-.3,y-.55,Math.max(.42,r*.86),r*.44,-.5,0,tau);
      g.fillStyle='#d5f8f6';g.fill();
    }
    g.restore();
  }

  function mountSplashes(doc=document) {
    if (!motion.matches) primeWater();
    const bag=[], variants=['crown','curl','fan','ripple'];
    let last, serial=0;
    const live=new Set();
    function pick() {
      if(!bag.length){
        bag.push(...variants);
        for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}
        if(bag.at(-1)===last)[bag[0],bag[bag.length-1]]=[bag.at(-1),bag[0]];
      }
      return last=bag.pop();
    }
    function clear(){for(const cancel of live)cancel();}
    function click(event) {
      if(event.button>0 || document.hidden || document.documentElement.dataset.college!=='harmonia')return;
      const target=event.target;
      if (target instanceof Element && target.closest('.ha-sea-entry, .ha-return-shore')) return;
      if(!(target instanceof Element)||target.closest('textarea,select,option,[contenteditable=true],input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),:disabled,[aria-disabled=true]'))return;
      if(target.closest('label') && !target.closest('input,button'))return;
      if(event.detail===0 && !target.closest('button,a,summary,input,[role=button],[role=tab]'))return;
      const r=target.getBoundingClientRect();
      const x=event.detail ? event.clientX : r.left+r.width/2, y=event.detail ? event.clientY : r.top+r.height/2;
      if(x<0||y<0||x>innerWidth||y>innerHeight)return;
      if(live.size>=3)live.values().next().value();
      const kind=pick(), seed=randomSource(++serial*3931);
      const handed=seed()>.5?1:-1;
      const size=132;
      const drops=Array.from({length:kind==='ripple'?7:18},()=>({
        delay:seed()*.16,speed:seed(),lift:seed(),direction:seed()*2-1,size:.65+seed()*1.5
      }));
      let frame=0, timer=0, effect;
      function cancel(){
        cancelAnimationFrame(frame);clearTimeout(timer);effect?.remove();live.delete(cancel);
      }
      live.add(cancel);
      frame=requestAnimationFrame(()=>{
        if(document.hidden||document.documentElement.dataset.college!=='harmonia'){cancel();return;}
        const dialogs=doc.querySelectorAll('dialog[open]');
        const host=dialogs[dialogs.length-1]||doc.body;
        effect=document.createElement('span');
        effect.className='ha-surf-splash';effect.dataset.splash=kind;
        effect.setAttribute('aria-hidden','true');effect.inert=true;
        effect.style.left=x+'px';effect.style.top=y+'px';
        host.append(effect);
        if(!motion.matches){
          const canvas=document.createElement('canvas');
          const scale=Math.min(devicePixelRatio||1,2);
          canvas.width=canvas.height=Math.round(size*scale);
          let g;
          try{g=canvas.getContext('2d');}catch{}
          if(g){
            effect.append(canvas);g.scale(scale,scale);
            const start=performance.now(),duration=kind==='ripple'?640:560;
            function draw(now){
              const p=clamp((now-start)/duration);
              splashFrame(g,kind,p,drops,handed,size);
              if(p===1)cancel();else frame=requestAnimationFrame(draw);
            }
            draw(start);return;
          }
        }
        effect.classList.add('ha-surf-imprint');
        timer=setTimeout(cancel,230);
      });
    }
    const hidden=()=>{if(document.hidden)clear();};
    doc.addEventListener('click',click,true);
    doc.addEventListener('visibilitychange',hidden);
    motion.addEventListener('change',clear);
    return ()=>{
      doc.removeEventListener('click',click,true);
      doc.removeEventListener('visibilitychange',hidden);
      motion.removeEventListener('change',clear);clear();
    };
  }
  window.HarmoniaSurf={make,edge,band,mountSplashes};
})();
