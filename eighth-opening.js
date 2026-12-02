(() => {
  'use strict';
  const t = (zh, en) => window.CampusI18n.t(zh, en);
  const ns = 'http://www.w3.org/2000/svg';
  const clamp = n => Math.min(1, Math.max(0,n));
  const ease = n => n*n*(3-2*n);
  const mix = (a,b,t) => a+(b-a)*t;
  const phase = (time,start,end) => clamp((time-start)/(end-start));
  function svg(parent,tag,attrs) {
    const el = document.createElementNS(ns,tag);
    for (const [key,value] of Object.entries(attrs)) el.setAttribute(key,value);
    parent.append(el);
    return el;
  }
  function makeNote(field,i) {
    const group=svg(field,'g',{opacity:0});
    const stem=svg(group,'g',{}), type=['eighth','quarter','sixteenth','half'][i%4];
    svg(stem,'path',{d:'M4.35,-.7V-23.8',fill:'none',stroke:'currentColor','stroke-width':1.75,'stroke-linecap':'round'});
    const flag='M3.6 -24 C4 -19.3 16 -18.6 11.8 -8.9 C19.2 -18.6 9.7 -21 5.4 -25 Z';
    if(type==='eighth'||type==='sixteenth')svg(stem,'path',{d:flag,fill:'currentColor'});
    if(type==='sixteenth')svg(stem,'path',{d:flag,transform:'translate(0 6.2)',fill:'currentColor'});
    const head=svg(group,'ellipse',{rx:5.45,ry:3.65,transform:'rotate(-20)',fill:type==='half'?'none':'currentColor',
      stroke:'currentColor','stroke-width':type==='half'?1.65:.6});
    return {group,head,stem};
  }
  function seedAt(rect,x,y){
    const left=x-rect.left,top=y-rect.top;
    return 'inset('+Math.max(0,top-3)+'px '+Math.max(0,rect.width-left-5)+'px '+
      Math.max(0,rect.height-top-3)+'px '+Math.max(0,left-5)+'px round 5px)';
  }
  function getLandings(section) {
    const main=section.closest('main');
    const parts=[document.querySelector('.degree-header'),...main.querySelectorAll('[data-e8-land],[data-e8-landing]')];
    // The degree engine builds its course sheet separately. Guest/returning
    // profiles may have different panels at the moment the piano is played.
    if(parts.length<3)parts.push(...main.querySelectorAll('.e8-cover,.e8-keys,.e8-record,.gr-panels,.gr-overview'));
    parts.push(main.querySelector('.degree-credits'));
    const width=document.documentElement.clientWidth, height=innerHeight;
    return [...new Set(parts)].filter(Boolean).map(node=>({node,rect:node.getBoundingClientRect()}))
      .filter(({rect:r})=>r.width>8&&r.height>8&&r.top<height-6&&r.bottom>6&&r.right>0&&r.left<width);
  }
  function mount(section,{sectionLink,playPitch}={}) {
    if(sectionLink)return {update(){},destroy(){}};
    const root=document.documentElement;
    const shell=document.createElement('div');
    shell.className='e8-overture';
    shell.innerHTML=`<div class="e8-overture-wash" aria-hidden="true"></div>
      <svg class="e8-overture-staff" aria-hidden="true" focusable="false" viewBox="0 0 1280 760" preserveAspectRatio="none"></svg>
      <header class="e8-overture-caption" lang="en"><span>Eighth College</span><h1>Credits in Concert</h1></header>
      <button class="e8-grand-play" type="button"><span class="e8-grand-stage">
        <span class="e8-grand-shadow" aria-hidden="true"></span><img class="e8-grand-art" src="eighth-grand.webp" alt="" fetchpriority="high">
      </span><span class="e8-grand-cue" aria-hidden="true"><i></i><span lang="en">Touch the piano to begin</span></span></button>
      <button class="e8-overture-skip" type="button"><i aria-hidden="true"></i></button>
      <svg class="e8-overture-flight" aria-hidden="true" focusable="false"></svg>`;
    const staff=shell.querySelector('.e8-overture-staff');
    for(let i=0;i<5;i++){
      const dy=(i-2)*11;
      svg(staff,'path',{d:'M-60 '+(548+dy)+' C210 '+(609+dy)+' 377 '+(365+dy*.62)+' 618 '+(380+dy*.65)+
        ' S985 '+(486+dy*.92)+' 1330 '+(229+dy*.72),fill:'none',stroke:'currentColor'});
    }
    const button=shell.querySelector('.e8-grand-play'),art=shell.querySelector('img');
    const skip=shell.querySelector('.e8-overture-skip');
    const field=shell.querySelector('.e8-overture-flight'),shadow=shell.querySelector('.e8-grand-shadow');
    const events=new AbortController(),listen={signal:events.signal};
    const quiet=matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const locked=[document.querySelector('.degree-header'),section.closest('main'),document.getElementById('skip-ledger')]
      .filter(node=>node&&!node.inert);
    const animations=[];
    let frame=0,mode='waiting',keyboard=false;
    function update(){
      button.setAttribute('aria-label',t('弹奏三角钢琴，进入学分总谱','Play the grand piano to enter Credits in Concert'));
      skip.setAttribute('aria-label',t('跳过开场，进入学分总谱','Skip the introduction and open Credits in Concert'));
    }
    function finish(focus=false){
      if(mode==='finished')return;
      mode='finished';
      events.abort();
      cancelAnimationFrame(frame);
      for(const animation of animations)animation.cancel();
      for(const node of locked)node.inert=false;
      delete root.dataset.eighthArrival;
      shell.remove();
      if(focus&&!document.hidden&&!document.querySelector('dialog[open]')){
        const target=section.querySelector('[aria-selected=true]')||section.querySelector('button');
        target?.focus({preventScroll:true});
      }
    }
    function animate(target,keyframes,options){
      const player=target.animate(keyframes,{fill:'both',...options});
      animations.push(player);
    }
    async function start(event){
      if(mode!=='waiting')return;
      mode='preparing';
      keyboard=event.detail===0;
      if(document.hidden){finish(keyboard);return;}
      playPitch?.(60);
      if(quiet.matches||!art.animate){finish(keyboard);return;}
      if(!art.naturalWidth){
        try {await art.decode();} catch {finish(keyboard);return;}
        if(mode!=='preparing')return;
      }
      mode='playing';root.dataset.eighthArrival='playing';
      button.setAttribute('aria-disabled','true');
      const width=root.clientWidth,height=innerHeight;
      field.setAttribute('viewBox','0 0 '+width+' '+height);
      field.setAttribute('preserveAspectRatio','none');
      const small=width<640;
      const artBox=art.getBoundingClientRect(),hop=Math.min(52,artBox.height*.17);
      const landings=getLandings(section);
      // On a small screen the instrument can occupy the first page. Keep its
      // visible landings distinct; the rest of the score is already laid out below.
      const spacing=Math.min(87,450/Math.max(1,landings.length-1));
      const flights=landings.map(({node,rect:r},i)=>{
        const targetX=r.left+Math.min(r.width*.17,48);
        const targetY=Math.max(9,Math.min(height-10, r.top+Math.min(r.height*.4,25)));
        const release=[148,213,305,433,500,576,642,708][i]??(708+25*(i-7));
        const landing=835+i*spacing, growth=425;
        const cue=makeNote(field,i);
        const tint=i%3===0?'#fff0c9':i%3===1?'#f1c17c':'#db906d';
        const dark=indexedTone(node);
        const aperture=seedAt(r,targetX,targetY);
        animate(node,[
          {clipPath:aperture,opacity:0,offset:0,easing:'ease-out'},
          {clipPath:aperture,opacity:1,offset:.04,easing:'cubic-bezier(.19,.78,.25,1)'},
          {clipPath:'inset(0px 0px 0px 0px round 0px)',opacity:1}
        ],{duration:growth,delay:landing-20});
        return {...cue,node,release,landing,growth,targetX,targetY,span:Math.min(94,r.width*.28),tint,dark,i,origin:null};
      });
      // A panel's paper, lacquer and borders arrive with its first note.
      // Its shell opens more quickly than its ink, leaving later notes free to
      // reveal individual controls within an already continuous surface.
      const main=section.closest('main');
      for(const surface of main.querySelectorAll('.e8-cover,.e8-instrument,#workspace .gr-wrap')){
        const first=flights.find(n=>surface.contains(n.node));
        if(!first){
          animate(surface,[{opacity:0},{opacity:1}],{duration:325,delay:1110});
          continue;
        }
        const seed=seedAt(surface.getBoundingClientRect(),first.targetX,first.targetY);
        animate(surface,[{clipPath:seed,opacity:0},{clipPath:'inset(-20px round 0px)',opacity:1}],
          {duration:290,delay:first.landing-35,easing:'cubic-bezier(.26,.7,.29,1)'});
      }
      function indexedTone(node){
        return node.closest('.e8-cover,.e8-instrument')?'#e7bd7a':'#9a5038';
      }
      animate(art,[
        {transform:'none',offset:0,easing:'ease-out'},
        {transform:'translateY(2px) rotate(-1.6deg) scale(1.015,.975)',offset:.085,easing:'cubic-bezier(.13,.67,.29,1)'},
        {transform:'translateY(-'+hop+'px) rotate(-4.8deg) scale(.995,1.01)',offset:.265,easing:'cubic-bezier(.57,.02,.86,.48)'},
        {transform:'translateY(1px) rotate(1.7deg) scale(1.018,.975)',offset:.426,easing:'cubic-bezier(.13,.68,.3,1)'},
        {transform:'translateY(-'+(hop*.53)+'px) rotate(3.1deg)',offset:.55,easing:'cubic-bezier(.54,.04,.86,.45)'},
        {transform:'translateY(1px) rotate(-.6deg) scale(1.009,.988)',offset:.69,easing:'ease-out'},
        {transform:'translateY(-'+(hop*.14)+'px) rotate(-.6deg)',offset:.79,easing:'ease-in-out'},
        {transform:'none'}
      ],{duration:1050});
      animate(shadow,[{transform:'scaleX(1)',opacity:.56},{transform:'scaleX(.70)',opacity:.23,offset:.265},
        {transform:'scaleX(1.03)',opacity:.62,offset:.426},{transform:'scaleX(.84)',opacity:.36,offset:.55},
        {transform:'scaleX(1)',opacity:.56,offset:.69},{transform:'scaleX(1)',opacity:.56}],{duration:1050});
      animate(shell.querySelector('.e8-overture-caption'),[{opacity:1},{opacity:0}],{duration:360,delay:180});
      animate(shell.querySelector('.e8-grand-cue'),[{opacity:1},{opacity:0}],{duration:130});
      animate(shell.querySelector('.e8-grand-stage'),[{opacity:1},{opacity:0}],{duration:405,delay:670,easing:'ease-in-out'});
      animate(staff,[{opacity:.24},{opacity:0}],{duration:520,delay:595});
      animate(shell.querySelector('.e8-overture-wash'),[{opacity:1},{opacity:0}],{duration:580,delay:600,easing:'ease-in-out'});
      // Each note is born on the jumping keybed. Its ink head opens into the
      // live target at precisely the point where the component's mask begins.
      const started=performance.now();
      const end=Math.max(1190,...flights.map(note=>note.landing+note.growth+45));
      const beats=[[448,64],[725,67]];
      let beat=0;
      function draw(now){
        const elapsed=now-started;
        while(beat<beats.length&&elapsed>=beats[beat][0]){
          if(elapsed-beats[beat][0]<150)playPitch?.(beats[beat][1]);
          beat++;
        }
        for(const n of flights){
          if(elapsed<n.release)continue;
          if(elapsed>=n.landing+n.growth){n.group.setAttribute('opacity',0);continue;}
          if(!n.origin){
            const b=art.parentElement.getBoundingClientRect();
            // Coordinates of the actual key tops in the 1084 × 1024 piano plate.
            const fraction=.13+.065*(n.i%5), x=b.width*fraction,y=b.height*(.554+.35*fraction);
            const style=getComputedStyle(art),[ox,oy]=style.transformOrigin.split(' ').map(parseFloat);
            const matrix=new DOMMatrixReadOnly(style.transform==='none'?undefined:style.transform);
            const tip=new DOMPoint(x-ox,y-oy).matrixTransform(matrix);
            n.origin=[b.left+ox+tip.x,b.top+oy+tip.y];
          }
          const [x0,y0]=n.origin,direction=n.targetX<x0?-1:1;
          const f=phase(elapsed,n.release,n.landing),p=1-Math.pow(1-f,1.31),q=1-p;
          const spread=(n.i%3-1)*(small?18:32);
          const lift=Math.max(38,Math.min(height*.24, small?112:202));
          const x1=x0+direction*(small?20:35)+spread,x2=n.targetX-direction*(small?29:68);
          const y1=Math.max(6,y0-lift*(1+.12*(n.i%3))),y2=n.targetY-Math.min(lift*.48,Math.max(9,n.targetY-8));
          const x=q*q*q*x0+3*q*q*p*x1+3*q*p*p*x2+p*p*p*n.targetX;
          const y=q*q*q*y0+3*q*q*p*y1+3*q*p*p*y2+p*p*p*n.targetY;
          const morph=phase(elapsed,n.landing,n.landing+n.growth);
          const stretch=ease(phase(morph,0,.76));
          const scale=(small?.8:1)*mix(.40,1.16,ease(phase(f,0,.23)));
          n.group.setAttribute('transform','translate('+x+' '+y+') rotate('+
            ((direction*15+spread*.25)*Math.sin(p*Math.PI))+') scale('+scale+')');
          n.group.style.color=morph>.03?n.dark:elapsed>935?'#954734':n.tint;
          n.group.setAttribute('opacity',ease(phase(f,0,.13))*(1-ease(phase(morph,.28,.80))));
          n.stem.setAttribute('transform','scale(1 '+(1-ease(phase(morph,0,.42)))+')');
          n.head.setAttribute('rx',mix(5.45,n.span/2,stretch));n.head.setAttribute('ry',mix(3.65,.68,stretch));
          n.head.setAttribute('cx',n.span/2*stretch);
          n.head.setAttribute('transform','rotate('+(-20*(1-stretch))+')');
        }
        if(elapsed>=end){finish(keyboard);return;}
        frame=requestAnimationFrame(draw);
      }
      frame=requestAnimationFrame(draw);
    }
    locked.forEach(node=>{node.inert=true;});
    root.dataset.eighthArrival='waiting';
    document.body.append(shell);update();
    scrollTo({top:0,behavior:'instant'});
    button.addEventListener('click',start,listen);
    skip.addEventListener('click',event=>finish(event.detail===0),listen);
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!document.querySelector('dialog[open]')){event.preventDefault();finish(true);}
    },listen);
    window.addEventListener('hashchange',()=>finish(),listen);
    window.addEventListener('degree:course-saved',()=>finish(),listen);
    window.addEventListener('resize',()=>{if(mode==='playing')finish(keyboard);},listen);
    quiet.addEventListener('change',()=>{if(mode!=='waiting'&&quiet.matches)finish(keyboard);},listen);
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode!=='waiting')finish();},listen);
    return {update,destroy:()=>finish()};
  }
  window.EighthOpening={mount};
})();
