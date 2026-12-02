// Small painted figures live in their own viewports, so a wingbeat never
// invalidates the landscape bitmap. Coordinates refer to the scenery artwork.
(() => {
  'use strict';
  const ns = 'http://www.w3.org/2000/svg';
  const tau = 2 * Math.PI;
  function svg(tag, attrs) {
    const node = document.createElementNS(ns, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  }
  function path(fill, d) { return svg('path', {fill, d}); }
  function figure(layer, viewBox, kind) {
    const node = svg('svg', {viewBox, 'aria-hidden':'true', 'data-figure':kind});
    node.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none;transform-origin:center';
    layer.append(node);
    return node;
  }
  function bird(layer, index) {
    const node = figure(layer, '-22 -20 47 40', 'bird');
    node.dataset.flight = index;
    const far = path('#819a8a', '');
    const near = path('#cad0ae', '');
    far.dataset.wing = 'far';
    near.dataset.wing = 'near';
    // Pointed bill, tucked neck, and two trailing legs form a side-on heron.
    const legs = svg('path', {fill:'none',stroke:'#aaa586','stroke-width':.65,'stroke-linecap':'round',
      d:'M-4 2.8 L-17 4.4 l-2.8 -.6 M-4.5 3.6 l-10.2 2.8 -3.8 .1'});
    const body = path('#e5d8aa', 'M-12 2.3 Q-7 .8 -3 -.7 Q.3 -2.5 5 -.7 Q8.1 1.2 10 -.4 Q8.7 -1.2 8.6 -2.7 Q8.5 -5.4 11.8 -5.4 Q14.4 -5.2 15.4 -4.3 L22.4 -3.5 15 -3 Q13.2 -3.3 11.8 -2.7 Q15.3 .4 12.2 2.4 Q9.5 4.3 5.1 3.6 Q-1.2 6.1 -7.4 3.2Z');
    const bill = path('#bd9a63','M14.5 -4.5 L22.4 -3.5 14.7 -3.3Z');
    node.append(far, legs, body, near, bill);
    return {node, far, near};
  }
  function leaf(layer, index) {
    const node = figure(layer, '-15 -9 30 18', 'leaf');
    node.dataset.drift = index;
    const blade = path('#c89552','M-10 1.2 Q-6 -6.1 1 -4.2 Q8 -3.9 12 -6 Q8.6 -.3 5.7 2.2 Q-1.6 7.7 -10 1.2Z');
    const vein = svg('path', {fill:'none',stroke:'#edcd87','stroke-width':.7,'stroke-linecap':'round',
      d:'M-14 3.7 Q-10 1.3 -6.2 1.2 Q3 .8 9.1 -3.6 M-2.1 1 Q-.4 -1.3 .5 -2.3 M2.8 -.6 l3.1 1'});
    node.append(blade, vein);
    return {node, blade};
  }
  // Two outer forks of the summit pines, lifted from the ridge painting.
  // Each pair in the atlas contains the small sky repair and the original
  // needles. The uncut trunk stays in the underlying landscape.
  const pineForks = [
    {x:822,y:378,w:73,h:57,atlasY:0,rootX:64,rootY:36},
    {x:1734,y:375,w:105,h:54,atlasY:114,rootX:101,rootY:35}
  ];
  function bough(layer, fork, index) {
    const patch=document.createElement('div'), tip=document.createElement('div');
    patch.dataset.pine=index;
    const texture='background-image:url("ling-pine-boughs.png");background-repeat:no-repeat;';
    patch.style.cssText='position:absolute;top:0;left:0;transform-origin:0 0;'+texture;
    patch.style.width=fork.w+'px'; patch.style.height=fork.h+'px';
    patch.style.backgroundPosition='0 -'+fork.atlasY+'px';
    tip.style.cssText='position:absolute;inset:0;'+texture;
    tip.style.backgroundPosition='0 -'+(fork.atlasY+fork.h)+'px';
    tip.style.transformOrigin=fork.rootX+'px '+fork.rootY+'px';
    patch.append(tip); layer.append(patch);
    return {patch,tip,fork};
  }
  const views = {
    forest: {
      sky:[.19,.235, .30,.119, .48,.26, .68,.136],
      leaves:[[.139,.344,.32,.558],[.071,.43,.223,.625],[.168,.364,.30,.617]]
    },
    portrait: {
      sky:[.33,.28, .45,.23, .62,.29, .94,.189],
      leaves:[[.142,.394,.384,.633],[.074,.374,.29,.527],[.184,.416,.43,.616]]
    },
    ridge: {
      sky:[.066,.20, .23,.082, .335,.253, .525,.125],
      leaves:[[.45,.491,.543,.701],[.917,.482,.855,.66],[.777,.799,.861,.958]]
    },
    phoneRidge: {
      sky:[.335,.334, .419,.24, .51,.263, .635,.139],
      leaves:[[.45,.491,.543,.701],[.917,.482,.855,.66],[.777,.799,.89,.962]]
    }
  };
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => {x = clamp(x); return x*x*(3-2*x);};
  function bezier(a,b,c,d,t) {
    const v = 1-t;
    return v*v*v*a + 3*v*v*t*b + 3*v*t*t*c + t*t*t*d;
  }
  function reveal(node, phase, duration, opacity) {
    const alpha = ease(phase/.09)*ease((duration-phase)/.13)*opacity;
    if (!alpha) {
      if (!node.hidden) { node.style.display='none'; node.hidden = true; }
      return false;
    }
    if (node.hidden) { node.style.display=''; node.hidden = false; }
    node.style.opacity = alpha.toFixed(3);
    return true;
  }
  function place(node, x, y, angle, roll=1) {
    node.style.transform = 'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0) translate(-50%,-50%) rotate('+angle.toFixed(2)+'deg) scaleY('+roll.toFixed(3)+')';
  }
  // The elbow leads the lift, the wrist follows. The nearer wing has a
  // visibly longer span, and both settle into an extended glide between beats.
  function wing(beat, strength, far) {
    const lift = Math.sin(beat);
    const flick = Math.sin(beat-.68);
    const elbow = -7 + strength*lift*13;
    const tip = -8 + strength*flick*24;
    const span = (far?.73:1)*(1-.16*strength*(1+lift)/2);
    const shoulder = far ? 1.2 : -1.5;
    const wristX = shoulder-(far?6:10)*span;
    const tipX = shoulder-(far?14:19)*span;
    const y = v => (v*(far?.65:1)).toFixed(2);
    return 'M'+shoulder+' .5 Q'+(shoulder+1)+' '+y(elbow-.8)+' '+wristX+' '+y(elbow)+
      ' Q'+(wristX-4)+' '+y(elbow+1)+' '+tipX+' '+y(tip)+
      ' Q'+(tipX+1.5)+' '+y(tip+3.1)+' '+(tipX+4)+' '+y(tip+4.4)+
      ' L'+(tipX+3.2)+' '+y(tip+4.5)+' Q'+(wristX-2)+' '+y(elbow+5.7)+' '+(wristX+2.5)+' '+y(elbow+4.7)+
      ' Q'+(shoulder-2.7)+' 4 '+(shoulder+2.4)+' 2Z';
  }
  function mount(host, kind) {
    const forest = kind==='forest';
    const element = document.createElement('div');
    element.dataset.lingForestLife = kind;
    element.setAttribute('aria-hidden', 'true');
    element.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
    host.append(element);
    const boughs=forest?[]:pineForks.map((fork,i)=>bough(element,fork,i));
    const birds = [0,1,2].map(i=>bird(element,i));
    const leaves = [0,1,2].map(i=>leaf(element,i));
    const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const phone = matchMedia('(max-width:640px)');
    let width=0, height=0, ox=0, oy=0, view;
    let raf=0, last=null, clock=0, visible=false, active=true, dead=false;
    function layout(w,h) {
      const narrow = phone.matches;
      view = forest ? (h>w?views.portrait:views.forest) : (narrow?views.phoneRidge:views.ridge);
      const scale = Math.max(w/1920,h/819);
      width = forest ? w : 1920*scale;
      height = forest ? h : 819*scale;
      ox = (w-width)*(narrow?1:.5);
      oy = (h-height)*(narrow?.03:.08);
      for (const {patch,fork} of boughs) {
        patch.style.transform='translate3d('+(ox+fork.x*scale)+'px,'+(oy+fork.y*scale)+'px,0) scale('+scale+')';
      }
      birds.forEach(({node},i)=>{
        const size = Math.max(19,Math.min(53,width*.036))*(1-i*.14);
        node.style.width=size+'px'; node.style.height=(size*40/47)+'px';
      });
      leaves.forEach(({node},i)=>{
        const size = Math.max(12,Math.min(26,width*.021))*(1-i*.12);
        node.style.width=size+'px'; node.style.height=(size*.6)+'px';
      });
      draw();
    }
    function draw() {
      if (!width || !height) return;
      boughs.forEach(({tip},i)=>{
        const t=clock-i*.77;
        // A broad gust presses down the long outside needles. Shorter,
        // diminishing oscillations are the branch springing back at the root.
        const phase=(t+7.35)%6.8;
        const press=phase<2.3 ? -(Math.sin(Math.PI*phase/2.3)**2) : 0;
        const release=Math.max(0,phase-2.3);
        const recoil=Math.sin(release*4.2)*Math.exp(-release*1.65);
        const angle=press*(i?3.6:4.3)+recoil*1.1+.36*Math.sin(t*1.7);
        tip.style.transform='rotate('+angle.toFixed(3)+'deg)';
      });
      const s=view.sky;
      birds.forEach(({node,far,near},i)=>{
        const cycle=forest?14.5:16.5;
        const phase=((clock + 3.2 - i*.88)%cycle)/cycle;
        if (!reveal(node,phase,.76,.9-i*.10)) return;
        const p=phase/.76;
        const x=bezier(s[0],s[2],s[4],s[6],p);
        const y=bezier(s[1],s[3],s[5],s[7],p)+i*.011;
        const beat=(clock+i*.46)*9.6;
        const strength=.10+.90*ease((Math.sin((clock+i*.66)*1.55)+.66)/1.3);
        const dx=(1-p)**2*(s[2]-s[0])+2*p*(1-p)*(s[4]-s[2])+p*p*(s[6]-s[4]);
        const dy=(1-p)**2*(s[3]-s[1])+2*p*(1-p)*(s[5]-s[3])+p*p*(s[7]-s[5]);
        const angle = Math.atan2(dy*height,dx*width)*180/Math.PI*.53;
        place(node,ox+x*width,oy+y*height+strength*Math.cos(beat)*.75,angle);
        near.setAttribute('d',wing(beat,strength,false));
        far.setAttribute('d',wing(beat-.19,strength,true));
      });
      leaves.forEach(({node,blade},i)=>{
        const period=9.7+i*1.8;
        const phase=((clock+[1.2,8.3,5.8][i])%period)/period;
        if (!reveal(node,phase,.60,.93-i*.07)) return;
        const p=phase/.60, coords=view.leaves[i];
        const turn=p*tau*1.35+i;
        const gust=Math.sin(p*Math.PI)*Math.sin(turn);
        const x=coords[0]+(coords[2]-coords[0])*p+.021*gust;
        const y=coords[1]+(coords[3]-coords[1])*p+.011*Math.sin(p*Math.PI)*Math.cos(turn);
        const roll=Math.cos(p*tau*1.8+i*.9);
        place(node,ox+x*width,oy+y*height,22+gust*64+i*24,(roll<0?-1:1)*(.18+.82*Math.abs(roll)));
        const fill=roll<0?'#a97e48':(i===1?'#b59a66':'#d9a459');
        if (blade.getAttribute('fill')!==fill) blade.setAttribute('fill',fill);
      });
    }
    function frame(now) {
      if (last!==null) clock+=Math.min(.08,(now-last)/1000);
      last=now; draw(); raf=requestAnimationFrame(frame);
    }
    function sync() {
      const running=active && visible && !quiet.matches && !document.hidden && !dead;
      element.dataset.running=String(running);
      if (running) { if (!raf) raf=requestAnimationFrame(frame); }
      else { cancelAnimationFrame(raf); raf=0; last=null; }
    }
    const resize = new ResizeObserver(([entry])=>layout(entry.contentRect.width,entry.contentRect.height));
    const intersection = new IntersectionObserver(([entry])=>{ visible=entry.isIntersecting; sync(); });
    resize.observe(element);
    intersection.observe(element);
    const events=new AbortController(), options={signal:events.signal};
    quiet.addEventListener('change',sync,options);
    phone.addEventListener('change',measure,options);
    document.addEventListener('visibilitychange',sync,options);
    function measure() {
      const box=element.getBoundingClientRect();
      layout(box.width,box.height);
    }
    measure(); sync();
    return {element, setActive(value){
      value=Boolean(value); if (active===value) return;
      active=value; sync();
    }, destroy(){
      dead=true; sync(); events.abort(); resize.disconnect(); intersection.disconnect(); element.remove();
    }};
  }
  window.LingForestLife={mount};
})();
