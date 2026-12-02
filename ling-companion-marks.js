(() => {
  'use strict';
  const clamp = value => Math.min(1, Math.max(0, value));
  const interval = (p, a, b) => clamp((p-a)/(b-a));
  const ease = p => p*p*(3-2*p);
  const fade = (p, rise, fall) => ease(clamp(p/rise))*ease(clamp((1-p)/fall));

  const maple = new Path2D('M0 0 Q-3 -1 -8 -1 L-6 -3 L-11 -6 L-6 -6 L-7 -11 L-2.4 -8 L-2.2 -16 L1.2 -12 L2.7 -20 L5 -11 L8 -12 L6.5 -6.5 L11 -9 L9.5 -4.6 L14 -4.5 L9 -1.7 L10 -.25 L2 .1 Q-.1 .5 0 0 Z');
  const veins = new Path2D('M-1.6 3.6 Q.2 -.4 .7 -2.2 L2.7 -17 M.65 -2 Q-2.1 -4.7 -5.4 -7.6 M1.25 -3.7 Q4.3 -4.4 8.7 -6');

  function point(curve,t) {
    const v=1-t, a=v*v*v, b=3*v*v*t, c=3*v*t*t, d=t*t*t;
    return [a*curve[0]+b*curve[2]+c*curve[4]+d*curve[6],
            a*curve[1]+b*curve[3]+c*curve[5]+d*curve[7]];
  }
  // Contact is registered to the fully extended paw (art coordinates).
  function paw(ctx,p) {
    const contact=.46, departing=p>contact;
    const u=departing?interval(p,contact,1):interval(p,0,contact);
    const [x,y]=point(departing?[603,261,588,247,575,256,567,275]
                                   :[570,215,587,209,593,245,603,261],u);
    const angle=departing?.35+u*2.75:-.49+.84*u+.17*Math.sin(2*Math.PI*u);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(.73*(.68+.32*Math.abs(Math.cos(u*Math.PI))),.73);
    ctx.globalAlpha=fade(p,.12,.21);
    ctx.fillStyle='#cf8646';ctx.fill(maple);
    ctx.strokeStyle='#f3c782';ctx.lineWidth=1;ctx.lineCap='round';ctx.stroke(veins);
    ctx.restore();
  }
  function breath(ctx,p) {
    // A short wisp leaves the moving muzzle on the exhale and thins into the air.
    const u=interval(p,.49,.97);
    if (u<=0||u>=1) return;
    const travel=interval(u,.25,1);
    ctx.save();
    ctx.translate(708+travel*19,142-travel*6);
    ctx.scale(.16+.84*ease(u),.48+.52*ease(u));
    ctx.globalAlpha=.55*fade(u,.33,.48);
    const vapour=ctx.createLinearGradient(0,0,38,0);
    vapour.addColorStop(0,'rgba(238,231,195,0)');
    vapour.addColorStop(.38,'rgba(246,241,210,.83)');
    vapour.addColorStop(.74,'rgba(204,226,213,.67)');
    vapour.addColorStop(1,'rgba(204,226,213,0)');
    ctx.strokeStyle=vapour;ctx.lineWidth=1.65;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(14,5,17,-7,25,-9);
    ctx.bezierCurveTo(30,-11-u*2,34,-11-u,38,-9);ctx.stroke();
    ctx.restore();
  }

  const painters={paw,breath};
  const regions={paw:[548,189,75,110],breath:[701,115,70,39]};
  function mount(original) {
    const canvas=document.createElement('canvas');
    canvas.className='ling-companion-marks';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.visibility='hidden';
    canvas.style.pointerEvents='none';
    original.after(canvas);
    const ctx=canvas.getContext('2d');
    let current='',scale=1,offsetX=0,offsetY=0;
    const release=window.LingForestBreeze.followPainting(original,null,(cssScale,x,y,w,h) => {
      const ratio=Math.min(3,window.devicePixelRatio||1);
      const width=Math.max(1,Math.round(w*cssScale*ratio));
      const height=Math.max(1,Math.round(h*cssScale*ratio));
      if (canvas.width!==width) canvas.width=width;
      if (canvas.height!==height) canvas.height=height;
      scale=width/w;offsetX=-x*scale;offsetY=-y*scale;
    });
    function clear() {
      if (ctx&&current) {
        ctx.setTransform(scale,0,0,scale,offsetX,offsetY);
        ctx.clearRect(...regions[current]);
      }
    }
    function reset() {
      if (!current) return;
      clear();current='';canvas.style.visibility='hidden';
    }
    return {
      paint(kind,p) {
        if (!ctx||!Object.hasOwn(painters,kind)||p<=0||p>=1) {reset();return;}
        clear();current=kind;
        ctx.setTransform(scale,0,0,scale,offsetX,offsetY);
        painters[kind](ctx,p);
        canvas.style.visibility='visible';
      },
      reset,
      destroy() {release();canvas.remove();}
    };
  }
  window.LingCompanionMarks={mount};
})();
