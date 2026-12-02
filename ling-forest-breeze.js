(() => {
  'use strict';
  // Registration matches the 1920 × 819 painting. All positions are in its
  // 1080-wide design space, including the tips of the gold pines.
  const width = 1080, height = 819 * width / 1920, duration = 1750;
  const tau = 2 * Math.PI;
  const clamp = value => Math.min(1, Math.max(0, value));
  const smooth = value => { const x = clamp(value); return x*x*(3-2*x); };
  const ns = 'http://www.w3.org/2000/svg';
  function element(type, attributes, parent) {
    const el = document.createElementNS(ns, type);
    for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
    if (parent) parent.append(el);
    return el;
  }

  // A tapered, double-sided brush mark with a travelling tip and vanishing heel.
  // Sample a cubic and its analytic tangent; the width never pinches at a join.
  function brush(parent, curve, colour, thickness, start, life, opacity) {
    const path = element('path', {fill:colour}, parent);
    const [ax,ay,bx,by,cx,cy,dx,dy] = curve;
    const samples = 19;
    return (time, weight) => {
      const p = (time - start) / life;
      if (p <= 0 || p >= 1) { path.setAttribute('opacity', 0); return; }
      const lead = 1 - Math.pow(1 - p, 1.48);
      const heel = Math.pow(p, 2.3);
      const up = [], down = [];
      for (let i = 0; i <= samples; i++) {
        const u = i / samples, t = heel + (lead - heel) * u, q = 1 - t;
        const x = q*q*q*ax + 3*q*q*t*bx + 3*q*t*t*cx + t*t*t*dx;
        const y = q*q*q*ay + 3*q*q*t*by + 3*q*t*t*cy + t*t*t*dy;
        const vx = q*q*(bx-ax) + 2*q*t*(cx-bx) + t*t*(dx-cx);
        const vy = q*q*(by-ay) + 2*q*t*(cy-by) + t*t*(dy-cy);
        const radius = thickness * weight * Math.sin(Math.PI*u) * (1.17 - .42*u) / Math.max(.1,Math.hypot(vx,vy));
        up.push((x-vy*radius).toFixed(2) + ' ' + (y+vx*radius).toFixed(2));
        down.push((x+vy*radius).toFixed(2) + ' ' + (y-vx*radius).toFixed(2));
      }
      path.setAttribute('d', 'M' + up.join('L') + 'L' + down.reverse().join('L') + 'Z');
      path.setAttribute('opacity', opacity * smooth(p/.10) * smooth((1-p)/.19));
    };
  }

  // Fascicles release from specific pine tips. Their two or three needles
  // share a sheath and turn together in the wind.
  const sprigs = [
    // x, y, release (s), lifetime, travel x/y, arc, size, initial angle
    [1032,202,.53,.76,-66, 7,15, .78,-16], [1048,199,.60,.77,-49,16, 9,.54, 21],
    [1024,367,.67,.78,-61,-5,18, .82, 23], [1038,373,.72,.75,-46, 3,13,.56,-12],
    [ 839,377,.77,.87,-89,-4,19, .96, 16], [ 853,374,.81,.78,-64, 1,16,.64,-24],
    [ 810,388,.84,.69,-60, 9,12, .61,  9],
    [ 555,298,.99,.70,-65, 4,15, .73, 18], [ 567,289,1.04,.65,-48, 9,12,.57,-25],
    [ 492,223,1.11,.59,-41, 9,11, .51, 14]
  ];
  const needles = ['#edbd6d','#efad54','#f4c477'];
  function pine(parent, [x,y,start,life,dx,dy,arc,size,angle], index) {
    const g = element('g', {}, parent);
    const twist = index % 2 ? -36 : 27;
    element('path', {d:'M-.4 .3 Q4.6 -2.2 11 -1 Q5.2 -1.25 .1 .75Z', fill:needles[index%3]}, g);
    element('path', {d:'M0 .2 Q3.8 -3.1 7.9 -5 Q4.9 -2.3 .7 .5Z', fill:index%2?'#e0a355':'#ce913f'}, g);
    if (index%3 === 0) element('path', {d:'M0 .4 Q4.9 -.05 9 1.8 Q5 .8 .4 .85Z', fill:'#e9b765'}, g);
    element('path', {d:'M-1 .6 L.75 -.02 L1.3 .55 L-.5 1.1Z',fill:'#ac7942'},g);
    return (time, weight) => {
      const p = (time - start)/life;
      if (p <= 0 || p >= 1) { g.setAttribute('opacity',0); return; }
      const drift = p * (1.48 - .48*p), lift = Math.sin(Math.PI*p);
      const px = x + dx*drift, py = y + dy*p - arc*lift + 1.6*Math.sin(tau*p)*lift;
      const turn = angle + twist*p + 19*Math.sin(tau*p - .6) * lift;
      g.setAttribute('transform', 'translate('+px+' '+py+') rotate('+turn+') scale('+(size*weight)+')');
      g.setAttribute('opacity', .89*smooth(p/.14)*smooth((1-p)/.31));
    };
  }

  // Dust travels in small local pockets rather than radiating in all directions.
  const dust = [
    [1036,203,.58,-47,-9],[1043,200,.64,-53,3],[1028,367,.74,-44,-17],
    [841,376,.82,-69,-20],[846,378,.88,-72,-10],[833,380,.86,-61,-14],
    [554,300,1.06,-49,-10],[561,296,1.11,-42,-6],[494,224,1.13,-36,-6]
  ];
  function pollen(parent,[x,y,start,dx,dy],i) {
    const grain = element('ellipse',{rx:i%3===0?1.18:.83,ry:i%3===0?.70:.55,fill:i%2?'#f5d08a':'#ecd49f'},parent);
    return (time, weight) => {
      const p = (time-start)/.58;
      if (p <= 0 || p >= 1) { grain.setAttribute('opacity',0); return; }
      const px = x + dx*p, py = y + dy*p - 5*Math.sin(Math.PI*p);
      grain.setAttribute('transform','translate('+px+' '+py+') rotate('+(i*19+27*p)+') scale('+weight+')');
      grain.setAttribute('opacity',.83*smooth(p/.15)*smooth((1-p)/.34));
    };
  }

  // Every interactive layer follows the exact cover crop of the painted image.
  function followPainting(artImage,svg,onScale) {
    function register() {
      const box=artImage.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const scale=Math.max(box.width/width,box.height/height);
      const visibleW=box.width/scale, visibleH=box.height/scale;
      const [posX,posY]=getComputedStyle(artImage).objectPosition.split(/\s+/);
      const anchor = v => v==='right'||v==='bottom'?1:v==='center'?.5:parseFloat(v)/100||0;
      const x=(width-visibleW)*anchor(posX), y=(height-visibleH)*anchor(posY);
      svg?.setAttribute('viewBox',[x,y,visibleW,visibleH].join(' '));
      onScale?.(scale, x, y, visibleW, visibleH);
    }
    const observer = typeof ResizeObserver==='undefined'?null:new ResizeObserver(register);
    observer?.observe(artImage);
    if (!observer) window.addEventListener('resize',register);
    register();
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize',register);
    };
  }

  function mount(artImage) {
    const svg = element('svg', {class:'ling-forest-air','aria-hidden':'true',focusable:'false',preserveAspectRatio:'none'});
    svg.style.pointerEvents = 'none';
    svg.style.visibility = 'hidden';
    artImage.after(svg);
    const marks = [
      // A pale breath with a hairline of old gold clears the muzzle, drifting
      // into the dark gap between Bai Ze's face and the sweep of its tail.
      brush(svg,[704,148.6, 726,149.2, 736,117.7, 783,116.7],'#e3c586',2.40,.25,.72,.52),
      brush(svg,[705,147.6, 724,150.3, 739,119.2, 781,116.3],'#f5e9ca',.93,.26,.69,.94),
      brush(svg,[717,149.7, 741,146.8, 745,127.5, 771,124.3],'#ecc578',.85,.34,.65,.78),
      // Two broken glints catch the current just above the actual pine crowns.
      brush(svg,[1028,201, 1007,192, 993,184, 963,192],'#e8c485',.83,.58,.65,.62),
      brush(svg,[847,377, 824,363, 806,359, 767,368],'#efcf88',.84,.81,.67,.65),
      brush(svg,[562,296, 544,281, 525,283, 503,291],'#e1ba75',.71,1.03,.57,.60),
      ...sprigs.map((config,i)=>pine(svg,config,i)), ...dust.map((config,i)=>pollen(svg,config,i))
    ];
    let frame=0, weight=1, disposed=false;
    const release = followPainting(artImage,svg,scale => {
      weight=Math.min(1.40,Math.max(.93,1/Math.sqrt(scale)));
    });
    function reset() {
      cancelAnimationFrame(frame);frame=0;
      svg.style.visibility = 'hidden';
    }
    function play() {
      reset();
      if (disposed || document.hidden || matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)').matches) return;
      const start=performance.now();
      marks.forEach(draw=>draw(0,weight));
      svg.style.visibility='visible';
      function drawFrame(now) {
        const elapsed=now-start;
        if (elapsed>=duration) {reset();return;}
        for(const draw of marks) draw(elapsed/1000,weight);
        frame=requestAnimationFrame(drawFrame);
      }
      frame=requestAnimationFrame(drawFrame);
    }
    return {play,reset,destroy() {
      disposed=true;reset();release();svg.remove();
    }};
  }
  window.LingForestBreeze = {mount,followPainting};
})();
