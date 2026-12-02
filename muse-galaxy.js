(() => {
  'use strict';

  const url = 'muse-nebula.webp';
  const aspect = 9 / 7;
  const clamp = value => Math.max(0,Math.min(1,value));
  const smooth = value => { const x=clamp(value); return x*x*(3-2*x); };

  // Page, controls and the moving water all use this single registered print.
  function field() {
    const viewport = document.documentElement.clientWidth;
    const width = Math.max(viewport, Math.min(1024, innerHeight) * aspect);
    return {url, width, height: width / aspect,
      left: (viewport - width) / 2 - scrollX, top: -scrollY};
  }

  // Each emerging plate displaces the water differently. Both the silhouette
  // and the optical highlight are made from its exact same moving contour.
  function shoreline(path) {
    function image(contents) {
      const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 80" preserveAspectRatio="none">'+contents+'</svg>';
      return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
    }
    return {
      mask:image('<defs><filter id="soft" x="-5%" width="110%" y="-50%" height="220%"><feGaussianBlur stdDeviation="1 5"/></filter></defs>'+
        '<path d="'+path+'" fill="none" stroke="black" stroke-width="17" opacity=".58" filter="url(#soft)"/>'+
        '<path d="'+path+'V0H0Z" fill="black"/>'),
      glint:image('<defs><linearGradient id="ref"><stop stop-color="#86d5df" stop-opacity=".25"/><stop offset=".19" stop-color="#c2fdff"/>'+
        '<stop offset=".42" stop-color="#a5cbdc" stop-opacity=".4"/><stop offset=".65" stop-color="#fff4d8"/>'+
        '<stop offset=".9" stop-color="#c7e6ff"/><stop offset="1" stop-color="#88dfdd" stop-opacity=".25"/></linearGradient></defs>'+
        '<g fill="none"><path d="'+path+'" stroke="#65acba" stroke-width="9" opacity=".35"/>'+
        '<path d="'+path+'" transform="translate(0,3)" stroke="#264f73" stroke-width="2" opacity=".64"/>'+
        '<path d="'+path+'" stroke="url(#ref)" stroke-width="2.3"/></g>')
    };
  }
  const shores={
    atlas:shoreline('M0 42C74 55 111 64 178 42S289 7 378 27S506 68 576 48S653 33 700 42'),
    ledger:shoreline('M0 34C73 14 122 8 198 29S308 70 390 53S512 13 581 27S651 48 700 34'),
    overview:shoreline('M0 51C95 67 148 55 217 32S352 8 427 33S565 64 631 48Q666 44 700 51')
  };

  function waterSurface(sky, bounds, map) {
    const canvas = document.createElement('canvas');
    canvas.className='mg-ripples';
    sky.append(canvas);
    const ctx=canvas.getContext('2d');
    const width=bounds.width, height=bounds.height;
    if (!ctx || !width || !height) return () => {};
    const ratio=Math.min(1.4,devicePixelRatio||1);
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);

    const image=new Image();
    image.src=map.url;
    let print=null;
    // The band between two contours shows displaced pixels of the actual
    // nebula. A bright lip and a darker trough catch opposite sides of it.
    function contour(x,y,rx,ry,t) {
      const path=new Path2D();
      const steps=76;
      for(let i=0;i<=steps;i++) {
        const a=i/steps*Math.PI*2;
        const bend=1+.022*Math.sin(3*a+t)+.016*Math.cos(5*a-t*.8);
        const px=x+Math.cos(a)*rx*bend, py=y+Math.sin(a)*ry*bend+Math.cos(a)*ry*.12;
        if(i===0)path.moveTo(px,py);else path.lineTo(px,py);
      }
      path.closePath();
      return path;
    }
    function ripple(wave,elapsed) {
      const p=(elapsed-wave.start)/wave.span;
      if(p<=0 || p>=1)return;
      const glow=Math.sin(Math.PI*p)**.8*wave.strength;
      const rx=12+wave.radius*(1-(1-p)**1.38), ry=rx*wave.slope;
      const x=wave.x-bounds.left,y=wave.y-bounds.top,t=wave.phase+p*2.1;
      const outer=contour(x,y,rx,ry,t);
      const inner=contour(x,y,rx*.973,ry*.94,t);
      if(print) {
        const band=new Path2D(outer);band.addPath(inner);
        ctx.save();ctx.clip(band,'evenodd');
        ctx.translate(0,5+6*(1-p));ctx.fillStyle=print;ctx.globalAlpha=Math.min(1,glow*1.65);
        ctx.fillRect(x-rx-8,y-ry-17,rx*2+16,ry*2+34);
        ctx.restore();
      }
      const glint=ctx.createLinearGradient(x-rx,y+ry*.4,x+rx,y-ry*.4);
      glint.addColorStop(0,'#36bcc31c');glint.addColorStop(.19,'#98f4ff');
      glint.addColorStop(.36,'#9edfff50');glint.addColorStop(.53,'#cfc8ff0d');
      glint.addColorStop(.72,'#f1dbbcd4');glint.addColorStop(.84,'#e5f8ff');glint.addColorStop(1,'#659cb21a');
      ctx.globalAlpha=glow*.33;ctx.lineWidth=2.25;ctx.strokeStyle='#132340';ctx.stroke(inner);
      ctx.lineWidth=1.22;ctx.globalAlpha=glow;ctx.strokeStyle=glint;ctx.stroke(outer);
    }
    return (waves,time) => {
      if(!print&&image.complete&&image.naturalWidth) {
        print=ctx.createPattern(image,'repeat');
        print?.setTransform(new DOMMatrix().translate(map.left-bounds.left,map.top-bounds.top)
          .scale(map.width/image.naturalWidth,map.height/image.naturalHeight));
      }
      ctx.clearRect(0,0,width,height);
      for(const wave of waves)ripple(wave,time);
      ctx.globalAlpha=1;
    };
  }

  function reveal({main, atlas, anchor, onLand}) {
    if(document.hidden || matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) {
      onLand?.();return () => {};
    }
    const sky=document.createElement('div');
    sky.className='mg-river';sky.inert=true;sky.setAttribute('aria-hidden','true');
    sky.style.top=Math.max(0,Math.min(innerHeight,main.getBoundingClientRect().top))+'px';
    const material=document.createElement('div');material.className='mg-material';
    sky.append(material);main.before(sky);
    const bounds=sky.getBoundingClientRect(),map=field();
    material.style.backgroundSize=map.width+'px '+map.height+'px';
    material.style.backgroundPosition=(map.left-bounds.left)+'px '+(map.top-bounds.top)+'px';
    const drawWater=waterSurface(sky,bounds,map);

    // Only the backing of the atlas rises. The main constellation is already
    // docked at its final geometry. Never transform its parent or its SVG.
    const plate=document.createElement('div');
    plate.className='muse-atlas mg-plate';plate.inert=true;plate.setAttribute('aria-hidden','true');
    atlas.prepend(plate);atlas.dataset.mgShell='';main.dataset.mgRise='';
    document.dispatchEvent(new Event('muse:field-ready'));

    const origin=anchor.getBoundingClientRect();
    const ox=origin.left+origin.width*.5,oy=origin.top+origin.height*.55;
    const ripples=[],parts=[];
    function disturb(x,y,radius,start,strength,slope=.22) {
      for(let i=0;i<2;i++) {
        ripples.push({x,y,radius:radius*(1-i*.18),start:start+i*128,span:1020-i*105,
          strength:strength*(1-i*.27),slope,phase:.65+i*.38});
      }
    }
    disturb(ox,oy,Math.min(345,bounds.width*.40),-44,1,.24);

    function float(el,kind,start,span,depth) {
      if(!el)return;
      const rect=el.getBoundingClientRect();
      if(!rect.width||!rect.height||rect.top>=innerHeight||rect.bottom<=bounds.top)return;
      const part={el,kind,start,span,depth,height:Math.min(rect.height,innerHeight-rect.top+65),
        oldOpacity:el.style.opacity,oldInert:el.inert,done:false,started:false};
      parts.push(part);el.style.opacity='0';el.inert=true;
      if(kind==='surface'&&el!==plate) {
        disturb(rect.left+rect.width*.46,rect.top+Math.min(62,rect.height*.21),
          Math.min(440,rect.width*.66),start-120,.85,.15);
      }
    }
    float(plate,'surface',248,1160,20);
    atlas.querySelectorAll('.muse-pin').forEach((pin,i)=>float(pin,'label',290+[90,180,8,145,54,112][i%6],560,9));
    float(atlas.querySelector('.muse-chart-path'),'detail',348,510,0);
    float(atlas.querySelector('.muse-atlas-intro'),'detail',380,760,21);
    float(atlas.querySelector('.muse-sky-art'),'detail',520,800,28);
    float(atlas.querySelector('.muse-sky-anchor'),'detail',630,740,13);

    const workspace=main.querySelector('#workspace');
    float(workspace.querySelector('.gr-break'),'detail',590,690,14);
    const panels=workspace.querySelectorAll('.gr-panels > .card,.gr-wrap > .gr-overview');
    if(panels.length) {
      panels.forEach((card,i)=>{
        const near=card.classList.contains('gr-overview');
        float(card,'surface',near?500:655+i%3*55,near?1090:1150,near?37:48);
      });
    } else {
      float(workspace,'detail',590,810,24);
    }
    float(main.querySelector('.degree-credits'),'detail',740,700,18);

    let frame=0,closed=false;
    function restore(part) {
      const {el}=part;
      el.style.opacity=part.oldOpacity;el.inert=part.oldInert;
      delete el.dataset.mgFloat;
      for(const key of ['--mg-lift','--mg-tilt','--mg-scale','--mg-level','--mg-drift','--mg-water-mask','--mg-water-glint'])el.style.removeProperty(key);
      part.done=true;
    }
    function clear() {
      if(closed)return;
      closed=true;cancelAnimationFrame(frame);
      for(const part of parts)if(!part.done)restore(part);
      delete atlas.dataset.mgShell;delete main.dataset.mgRise;
      plate.remove();sky.remove();
      document.dispatchEvent(new Event('muse:field-ready'));
    }
    const began=performance.now();
    function paint(now) {
      const elapsed=now-began;
      if(elapsed>=1900) {clear();onLand?.();return;}
      material.style.opacity=String(smooth(elapsed/245));
      drawWater(ripples,elapsed);
      for(const part of parts) {
        const p=(elapsed-part.start)/part.span;
        if(part.done || p<0)continue;
        if(p>=1) {restore(part);continue;}
        const {el,kind,depth}=part;
        if(!part.started) {
          el.dataset.mgFloat=kind;part.started=true;
          if(kind==='surface') {
            const shore=el===plate?shores.atlas:el.classList.contains('gr-overview')?shores.overview:shores.ledger;
            el.style.setProperty('--mg-water-mask',shore.mask);
            el.style.setProperty('--mg-water-glint',shore.glint);
          }
        }
        // A real card breaches top edge first, levels out, then settles a few
        // pixels back towards its reflection. Small labels have a shorter lift.
        const lift=depth*(1-smooth(p/.73))-depth*.105*Math.sin(Math.PI*clamp((p-.48)/.52));
        el.style.setProperty('--mg-lift',lift.toFixed(2)+'px');
        el.style.opacity=String(smooth(p/(kind==='surface'?.59:.68)));
        el.inert=part.oldInert||p<(kind==='surface'?.57:.38);
        if(kind==='surface') {
          const tilt=10*(1-smooth(p/.74))-.9*Math.sin(Math.PI*clamp((p-.52)/.48));
          const level=-18+(part.height+49)*smooth(p/.84);
          el.style.setProperty('--mg-tilt',tilt.toFixed(2)+'deg');
          el.style.setProperty('--mg-scale',(1-.037*(1-smooth(p/.77))).toFixed(4));
          el.style.setProperty('--mg-level',level.toFixed(1)+'px');
          el.style.setProperty('--mg-drift',(23+smooth(p)*61).toFixed(1)+'%');
        }
      }
      frame=requestAnimationFrame(paint);
    }
    paint(began);return clear;
  }
  window.MuseGalaxy={field,reveal};
})();
