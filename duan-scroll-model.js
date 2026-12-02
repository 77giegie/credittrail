(() => {
  'use strict';
  const turn = Math.PI * 2;
  const length = 224;
  const radius = 32;
  const duration = 1250;
  const clamp = x => Math.max(0, Math.min(1, x));
  function smooth(x) { x = clamp(x); return x * x * (3 - 2 * x); }
  const mix = (a, b, t) => a + (b - a) * t;
  const t = (zh, en) => window.CampusI18n.t(zh, en);

  function cloth(painting) {
    const fabric = document.createElement('canvas');
    fabric.width = 1024; fabric.height = 900;
    const g = fabric.getContext('2d');
    if (!g) return null;
    const w = fabric.width, h = fabric.height;
    g.fillStyle = '#8eaa91'; g.fillRect(0, 0, w, h);
    // A repeating cloud-head brocade, plus fine warp and weft across the mounting silk.
    g.lineWidth = 2;
    for (let row = -1; row < 17; row++) {
      for (let col = -1; col < 18; col++) {
        const x = col * 66 + (row % 2) * 33, y = row * 60;
        g.beginPath(); g.moveTo(x - 32, y + 18);
        g.bezierCurveTo(x - 22, y + 14, x - 23, y - 2, x - 10, y);
        g.bezierCurveTo(x - 5, y - 17, x + 10, y - 17, x + 12, y);
        g.bezierCurveTo(x + 28, y - 2, x + 28, y + 15, x + 34, y + 17);
        g.strokeStyle = '#d8ddaf'; g.stroke();
        g.save(); g.translate(0, 4); g.strokeStyle = '#678673'; g.stroke(); g.restore();
      }
    }
    g.fillStyle = '#f4ebcd43';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.fillStyle = '#284f4430';
    for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h);
    // The painted leading margin and paper title slip face the viewer when the roll is at rest.
    g.save(); g.translate(w * .5, h / 2); g.rotate(Math.PI / 2);
    if (painting?.naturalWidth) {
      g.fillStyle = '#e3d7b4'; g.fillRect(-h * .445, -w * .25, h * .89, w * .162);
      g.drawImage(painting, -h * .43, -w * .24, h * .86, w * .146);
    }
    g.fillStyle = '#786e56'; g.fillRect(-h * .28, -w * .080, h * .56, w * .163);
    g.fillStyle = '#f2e4bb'; g.fillRect(-h * .278, -w * .077, h * .556, w * .152);
    g.strokeStyle = '#a99872'; g.lineWidth = 2; g.strokeRect(-h * .267, -w * .068, h * .533, w * .133);
    const collegeFont = getComputedStyle(document.documentElement).getPropertyValue('--college-ui-font').trim();
    g.fillStyle = '#283e31'; g.font = '600 69px ' + (collegeFont || '"Songti SC", STSong, serif'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('平芜春山', -19, 1);
    g.fillStyle = '#984e37'; g.fillRect(h * .19, -19, 36, 36); g.fillStyle = '#fcf0ce'; g.font = '23px ' + (collegeFont || '"Songti SC", serif'); g.fillText('平', h * .19 + 18, 0);
    g.restore();
    for (const y of [h * .046, h * .944]) {
      g.fillStyle = '#496d59'; g.fillRect(0, y, w, h * .009);
      g.fillStyle = '#c3ad70'; g.fillRect(0, y + 3, w, 2);
    }
    const band = h * .184;
    g.fillStyle = '#713a2c'; g.fillRect(0, band, w, 28);
    g.fillStyle = '#b27553'; g.fillRect(0, band + 4, w, 3); g.fillRect(0, band + 20, w, 3);
    return fabric;
  }

  function paper(painting) {
    const surface = document.createElement('canvas');
    surface.width = 1500; surface.height = 520;
    const g = surface.getContext('2d');
    if (!g) return null;
    g.fillStyle = '#e8ddbe'; g.fillRect(0, 0, 1500, 520);
    g.fillStyle = '#a2af87'; g.fillRect(0, 7, 1500, 10); g.fillRect(0, 503, 1500, 10);
    if (painting?.naturalWidth) g.drawImage(painting, 0, 18, 1500, 484);
    return surface;
  }

  function draw(ctx, size, progress, phase, silk, landscape) {
    const width = size.w, height = size.h;
    const orient = smooth(progress / .59), out = smooth((progress - .22) / .78);
    const idle = 1 - orient;
    const z = mix(-1.485 + .038 * Math.sin(phase), 0, orient);
    const yaw = mix(-.38 + .15 * Math.sin(phase * .7), 0, orient);
    const pitch = mix(-.25 + .10 * Math.cos(phase), 0, orient);
    const cz = Math.cos(z), sz = Math.sin(z), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const closedScale = Math.min(width * .88, 580) / (length + 51);
    const openScale = Math.min((width - 14) / 720, (height - 22) / (length + 51));
    // As the long axis tips upright it needs a taller aperture than the closed roll.
    const projectedHeight = Math.abs(cz) * (length + 44) + Math.abs(sz) * radius * 2 + 8;
    const scale = Math.min(mix(closedScale, openScale, orient), (height * .93) / projectedHeight);
    const centerY = height * .48;
    function rotate(x, y, depth) {
      const a = x * cz - y * sz, b = x * sz + y * cz;
      const d = depth * cy - a * sy;
      return [a * cy + depth * sy, b * cp - d * sp, b * sp + d * cp];
    }
    function point(x, y, depth) {
      const p = rotate(x, y, depth);
      return {x: width / 2 + p[0] * scale, y: centerY + p[1] * scale};
    }
    function shape(points, color) {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
      ctx.closePath(); ctx.fill();
    }
    function texture(points, src, x, w, shade = 0, tint = 0, nextShade = shade) {
      if (w < .05) return;
      const [a,b,,d] = points, h = src.height;
      ctx.save(); ctx.transform((b.x-a.x)/w, (b.y-a.y)/w, (d.x-a.x)/h, (d.y-a.y)/h, a.x,a.y);
      // Slightly overlap the adjacent strips to close raster antialiasing hairlines.
      const span = w + Math.min(w * .12, .55 / Math.max(.025, Math.hypot(b.x-a.x,b.y-a.y)/w));
      ctx.drawImage(src, x,0,w,h,0,0,span,h);
      if (tint > 0) { ctx.fillStyle = `rgba(227,217,183,${tint})`; ctx.fillRect(0,0,span,h); }
      if (Math.max(shade, nextShade) > .005) {
        const falloff = ctx.createLinearGradient(0, 0, w, 0);
        falloff.addColorStop(0, `rgba(34,33,18,${shade})`);
        falloff.addColorStop(1, `rgba(34,33,18,${nextShade})`);
        ctx.fillStyle = falloff; ctx.fillRect(0, 0, span, h);
      }
      ctx.restore();
    }
    function around(x, y, d, r, angle) { return point(x + r * Math.sin(angle), y, d + r * Math.cos(angle)); }
    function disk(x,y,d,r,color) {
      const pts = Array.from({length:48},(_,i)=>around(x,y,d,r,i*turn/48));
      shape(pts,color);
    }
    function end(x, y, d, r, sign) {
      if (rotate(0,sign,0)[2] < .007) return;
      disk(x,y,d,r,'#d9cda7');
      ctx.beginPath();
      for (let i=0;i<=220;i++) {
        const f=i/220, p=around(x,y,d,r*(.99-.67*f),f*turn*6);
        if (i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
      }
      ctx.strokeStyle='#877749';ctx.lineWidth=Math.max(.45,.47*scale);ctx.stroke();
    }
    function knob(x, y, d, sign) {
      const profile = [[0,6.7],[4,6.7],[5,9.4],[8,9.8],[9,7.2],[13,7.4],[14,9.0],[19,9.5],[21,8.7],[22,7.2]];
      const sides = 22;
      for(let k=0;k<profile.length-1;k++) {
        const [ay,ar]=profile[k], [by,br]=profile[k+1];
        for(let i=0;i<sides;i++) {
          const a=i*turn/sides,b=(i+1)*turn/sides,m=(a+b)/2, normal=rotate(Math.sin(m),0,Math.cos(m));
          if(normal[2]<-.08)continue;
          const diffuse=Math.max(0,-normal[0]*.42-normal[1]*.64+normal[2]*.54);
          const light=.50+.43*diffuse+.26*Math.pow(diffuse,12);
          const grain=.94+.06*Math.sin(5*m+k*.13);
          const patina=(k===2||k===5)?1.18:1;
          shape([around(x,y+sign*ay,d,ar,a),around(x,y+sign*ay,d,ar,b),around(x,y+sign*by,d,br,b),around(x,y+sign*by,d,br,a)],
            `rgb(${Math.round(157*light*patina*grain)},${Math.round(98*light*patina*grain)},${Math.round(59*light*patina*grain)})`);
        }
      }
      if(rotate(0,sign,0)[2]>0) {
        for(const [r,c] of [[7.2,'#67472e'],[5.5,'#9b714c'],[4.8,'#7a5638'],[2.4,'#9c7650']])disk(x,y+sign*22,d,r,c);
      }
    }
    function shadeAt(angle) {
      const n=rotate(Math.sin(angle),0,Math.cos(angle));
      return .42*(1-Math.max(0,-n[0]*.44-n[1]*.67+n[2]*.54));
    }
    function roll(x,d,r,spin,unwrapped, back) {
      const n=40, y0=-length/2, y1=length/2;
      const near=rotate(0,1,0)[2]>=0?1:-1;
      knob(x,-near*length/2,d,-near);
      for(let i=0;i<n;i++) {
        const a=(i/n-.5)*turn+spin,b=((i+1)/n-.5)*turn+spin,m=(a+b)/2;
        const normal=rotate(Math.sin(m),0,Math.cos(m)); if(normal[2]<=0)continue;
        const corners=[around(x,y0,d,r,a),around(x,y0,d,r,b),around(x,y1,d,r,b),around(x,y1,d,r,a)];
        // The inner mounting is an unmarked length of paper wound onto the second spindle.
        if (back) {
          const value = 1 - shadeAt(m);
          shape(corners, `rgb(${Math.round(232*value)},${Math.round(221*value)},${Math.round(188*value)})`);
        } else {
          texture(corners,silk,i*silk.width/n,silk.width/n,shadeAt(a),unwrapped*.90,shadeAt(b));
        }
      }
      end(x,near*length/2,d,r,near);knob(x,near*length/2,d,near);
    }
    ctx.setTransform(size.dpr,0,0,size.dpr,0,0);ctx.clearRect(0,0,width,height);
    const shadowW=mix(Math.min(width*.42,260),width*.42,out), shadowH=mix(10,6,out);
    ctx.save();ctx.translate(width/2,Math.min(height-8,centerY+mix(47*scale, length*scale*.54,out)));ctx.scale(shadowW,shadowH);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,1);shadow.addColorStop(0,'#463b2934');shadow.addColorStop(.68,'#554a3516');shadow.addColorStop(1,'#62543e00');
    ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
    const half=326*out, r=mix(radius,12,out), depth=-2;
    const corners=[point(-half,-length/2,depth),point(half,-length/2,depth),point(half,length/2,depth),point(-half,length/2,depth)];
    if(out>.0001)texture(corners,landscape,(1-out)*landscape.width/2,out*landscape.width);
    const spin=.12*Math.sin(phase)*idle;
    // The second roll starts behind the wrapped volume and emerges as the mount straightens.
    const second=smooth((progress-.19)/.27);
    if(second>.001)roll(-half, mix(-radius*.9,0,second),r*mix(.7,1,second),spin-out*5,second,true);
    roll(half,0,r,spin+out*5,smooth((progress-.23)/.57),false);
    if(progress<.30) {
      const slip=1-smooth(progress/.30), beltY=-length*(.5-.2);
      const anchor=point(half+radius*.66,beltY,radius*.73);
      ctx.save();ctx.globalAlpha=slip;ctx.translate(anchor.x,anchor.y);ctx.scale(scale,scale);
      const sweep=3*Math.sin(phase*.7);
      for(const [offset,h,c] of [[1,32,'#88513b'],[-2,23,'#a3684b']]) {
        ctx.beginPath();ctx.moveTo(offset-2,0);ctx.bezierCurveTo(offset-5,9,offset+8,15,offset+8+sweep,h);
        ctx.lineTo(offset+6+sweep,h-3);ctx.lineTo(offset+3+sweep,h+1);ctx.bezierCurveTo(offset+5,17,offset-9,9,offset-2,0);
        ctx.fillStyle=c;ctx.fill();
      }
      ctx.restore();
    }
    // The painted opening ends at the inside edges of the spindles and silk borders.
    const start=point(-half+r, -length/2+length*18/520, depth);
    const endPoint=point(half-r, length/2-length*18/520, depth);
    return {left:start.x, right:endPoint.x, top:start.y, bottom:endPoint.y};
  }

  function mount(host, onOpen) {
    const section = document.createElement('section');
    section.className = 'dsm-entry';
    section.innerHTML = `<p class="dsm-college"></p><h1 class="dsm-title"></h1>
      <button type="button" class="dsm-open">
        <canvas class="dsm-canvas" aria-hidden="true"></canvas><span class="dsm-open-label"></span>
      </button>`;
    host.append(section);
    const button = section.querySelector('button');
    const canvas = section.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const abort = new AbortController();
    const listen = {signal: abort.signal};
    const image = new Image();
    let silk = ctx && cloth(null), landscape = ctx && paper(null);
    let size = {w: 0, h: 0, dpr: 1};
    let frame = 0, progress = 0, motion = null;
    let phase = 0, last = 0, hovered = false, visible = true, gone = false, painted = null;
    const modeled = Boolean(ctx && silk && landscape);
    section.toggleAttribute('data-static', !modeled);

    function display() {
      if (modeled && size.w && size.h) painted = draw(ctx, size, progress, phase, silk, landscape);
    }
    function paperBounds() {
      const box = canvas.getBoundingClientRect();
      return !still.matches && painted && box.width ? new DOMRect(
        box.left + painted.left, box.top + painted.top,
        painted.right - painted.left, painted.bottom - painted.top
      ) : undefined;
    }
    function finish() {
      const {target, callback} = motion;
      motion = null;
      progress = target;
      display();
      callback(target ? paperBounds() : undefined);
    }
    function tick(time) {
      frame = 0;
      if (gone || !visible || document.hidden) return;
      if (motion) {
        const elapsed = clamp((time - motion.start) / duration);
        if (elapsed === 1) { finish(); return; }
        progress = motion.target ? elapsed : 1 - elapsed;
        display();
        frame = requestAnimationFrame(tick);
        return;
      }
      if (progress) return;
      if (!last || time - last > 1000) last = time;
      if (time - last >= 32) {
        phase += (time - last) / 3400;
        last = time;
        display();
      }
      if (!still.matches && !hovered && !button.matches(':focus-visible')) frame = requestAnimationFrame(tick);
    }
    function wake() {
      if (modeled && !frame && !gone && visible && !document.hidden && (motion || !progress)) frame = requestAnimationFrame(tick);
    }
    function resize() {
      if (!modeled) return;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      size = {w, h, dpr};
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      display();
      wake();
    }
    function update() {
      section.querySelector('.dsm-college').textContent = t('永平书院', 'Duan Family College');
      section.querySelector('.dsm-title').textContent = t('春山修读卷', 'My spring scroll');
      section.querySelector('.dsm-open-label').textContent = t('展开画卷', 'Unroll the scroll');
      button.setAttribute('aria-label', t('展开春山修读卷', 'Unroll my spring scroll'));
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0; motion = null; progress = 0; last = 0;
      section.removeAttribute('data-opening');
      section.removeAttribute('data-closing');
      display();
      wake();
    }
    function openFrame() {
      progress = 1;
      resize();
      return paperBounds();
    }
    function travel(target, callback) {
      if (gone || motion) return;
      section.toggleAttribute('data-opening', target === 1);
      section.toggleAttribute('data-closing', target === 0);
      motion = {target, callback, start: performance.now()};
      // The observer still describes the previous frame when the reading page hands back the canvas.
      const box = canvas.getBoundingClientRect();
      visible = box.height > 0 && box.bottom > 0 && box.top < innerHeight;
      if (still.matches || !modeled || document.hidden || !visible) { finish(); return; }
      wake();
    }
    button.addEventListener('click', () => { if (!motion && !progress) onOpen(); }, listen);
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') hovered = true; }, listen);
    button.addEventListener('pointerleave', () => { hovered = false; last = 0; wake(); }, listen);
    button.addEventListener('blur', () => { last = 0; wake(); }, listen);
    still.addEventListener('change', () => {
      if (motion && still.matches) finish();
      else { display(); wake(); }
    }, listen);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && motion) finish();
      else { last = 0; wake(); }
    }, listen);
    image.onload = () => {
      if (gone) return;
      silk = cloth(image) || silk;
      landscape = paper(image) || landscape;
      resize();
    };
    window.addEventListener('campus:language-change', () => {
      if (modeled) { silk = cloth(image); resize(); }
    }, listen);
    if (modeled) image.src = 'duan-spring-scroll.webp';
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    const visibility = new IntersectionObserver(items => {
      visible = items[0].isIntersecting;
      if (!visible && motion) finish();
      else wake();
    });
    visibility.observe(section);
    update();
    resize();
    return {
      update, reset, openFrame,
      reveal(callback) { travel(1, callback); },
      reroll(callback) { travel(0, callback); },
      destroy() {
        gone = true;
        motion = null;
        image.onload = null;
        cancelAnimationFrame(frame);
        observer.disconnect();
        visibility.disconnect();
        abort.abort();
        section.remove();
      }
    };
  }
  window.DuanScrollModel = {mount};
})();
