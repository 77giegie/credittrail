(() => {
  'use strict';

  // These schematic star charts share a view box with the degree atlas. The
  // six station indices attach course controls to actual vertices in each drawing.
  const patterns = {
    cassiopeia: {
      names:['仙后座','Cassiopeia'], accent:'#ffdfa8',
      // κ Cas lies beyond the central γ Cas. A fine spur preserves the five main stars of the W.
      stars:[[12,32,2.7],[40,71,3.2],[70,32,3.5],[96,66,2.7],[132,21,2.8],[54,9,1.8]],
      traces:[[[0,1],0,150],[[1,2],88,150],[[2,3],176,150],[[3,4],264,180],[[2,5],300,140]],
      beats:[0,83,170,255,345,320], stations:[4,3,1,0,5,2]
    },
    cygnus: {
      names:['天鹅座','Cygnus'], accent:'#b6e6ff',
      stars:[[57,14,3.8],[72,41,3.4],[100,84,2.5],[38,58,2.6],[16,65,1.7],[105,22,2.7],[124,12,1.6]],
      traces:[[[1,3,4],0,270],[[1,5,6],0,270],[[1,0],175,185],[[1,2],220,260]],
      beats:[195,0,320,95,190,95,190], stations:[0,6,2,4,1,3]
    },
    orion: {
      names:['猎户座','Orion'], accent:'#f1bd99',
      stars:[[44,20,3.8],[83,26,3.2],[58,53,2.4],[68,48,2.7],[78,43,2.4],[51,80,2.6],[99,73,3.9],[68,9,1.6]],
      traces:[[[2,3,4],0,190],[[2,0,7],145,220],[[4,1,7],145,220],[[2,5],265,180],[[4,6],265,180]],
      beats:[170,170,0,62,120,325,325,258], stations:[0,1,6,5,7,3]
    },
    ursa: {
      names:['大熊座','Ursa Major'], accent:'#d4c8ff',
      // The tail joins the body at Megrez. The head reaches Muscida, and the
      // lower branches run to the Talitha, Tania and Alula pairs of paws.
      stars:[[9,35,2.7],[24,23,2.8],[39,25,3.0],[54,26,2.0],[60,39,2.7],[82,34,2.9],[82,18,3.4],
        [109,11,1.8],[132,10,2.4],[111,27,1.9],[120,42,2.0],[133,51,2.2],[129,55,1.6],
        [61,54,1.8],[65,83,2.0],[66,88,1.7],[77,63,1.8],[98,65,2.1],[96,71,1.8]],
      traces:[[[0,1,2,3,6,7,8,9,5,6],0,290],[[3,4,5],80,180],[[9,10,11,12],210,210],
        [[4,13,14,15],270,225],[[13,16,17,18],310,220]],
      beats:[0,42,83,115,168,199,162,200,235,210,278,342,400,272,375,430,320,396,470],
      stations:[6,8,11,18,15,0]
    },
    dipper: {
      names:['北斗七星','Big Dipper'], accent:'#ffdf91',
      starNames:[['摇光 Alkaid','Alkaid'],['开阳 Mizar','Mizar'],['玉衡 Alioth','Alioth'],
        ['天权 Megrez','Megrez'],['天玑 Phecda','Phecda'],['天璇 Merak','Merak'],['天枢 Dubhe','Dubhe']],
      stars:[[11,24,3],[34,22,2.8],[51,33,2.9],[70,43,2.0],[73,67,2.6],[105,76,2.8],[125,45,3.5]],
      traces:[[[3,4,5,6,3],0,305],[[3,2,1,0],235,270]],
      beats:[360,322,280,0,75,138,206], stations:[6,5,4,2,1,0]
    },
    leo: {
      names:['狮子座','Leo'], accent:'#a9edcb',
      // Denebola, Zosma and Chertan form the hindquarters. At the other end
      // the sickle curves through Algieba and terminates at Regulus.
      stars:[[11,67,3.3],[45,41,3.0],[45,65,2.6],[99,61,2.2],[99,83,3.8],
        [88,43,3.3],[91,30,2.5],[110,16,2.7],[128,25,2.4]],
      traces:[[[8,7,6,5,3,4],0,290],[[5,1,0],160,205],[[0,2,1],275,195],[[2,3],350,160]],
      beats:[345,285,375,200,260,156,112,55,0], stations:[4,8,5,1,0,2]
    }
  };
  const ids=Object.freeze(Object.keys(patterns));
  const local = (zh,en) => window.CampusI18n?.lang === 'en' ? en : zh;
  const name = id => local(...patterns[id].names);
  const namespace = 'http://www.w3.org/2000/svg';
  function svg(tag, attributes) {
    const element = document.createElementNS(namespace, tag);
    for (const [key,value] of Object.entries(attributes)) element.setAttribute(key, value);
    return element;
  }

  function glyph(id) {
    const pattern=patterns[id];
    const result=svg('svg',{viewBox:'0 0 144 96',class:'mp-figure','aria-hidden':'true',focusable:'false','data-shape':id});
    result.style.setProperty('--mp-star-color',pattern.accent);
    if(id==='dipper'){
      const bowl=[3,4,5,6].map(i=>pattern.stars[i].slice(0,2).join(',')).join(' ');
      result.append(svg('polygon',{points:bowl,class:'mp-bowl-flash'}));
    }
    if(id==='cygnus'){
      result.append(svg('path',{d:'M71 44Q50 62 16 70M75 37Q96 16 124 7',class:'mp-wing-wake',pathLength:1}));
    }
    for(const [indices,delay,duration] of pattern.traces){
      const points=indices.map(i=>pattern.stars[i].slice(0,2).join(',')).join(' ');
      result.append(svg('polyline',{points,class:'mp-line'}));
      const trace=svg('polyline',{points,class:'mp-trace',pathLength:1});
      trace.style.setProperty('--mp-trace-delay',delay+'ms');
      trace.style.setProperty('--mp-trace-duration',duration+'ms');
      result.append(trace);
    }
    pattern.stars.forEach(([x,y,r],i)=>{
      const group=svg('g',{transform:'translate('+x+' '+y+')'});
      if(id==='cassiopeia'){
        const echo=svg('circle',{r:5,class:'mp-echo'});
        echo.style.setProperty('--mp-star-beat',pattern.beats[i]+'ms');
        group.append(echo);
      }
      const light=svg('g',{class:'mp-light'});
      light.style.setProperty('--mp-star-beat',pattern.beats[i]+'ms');
      light.append(svg('circle',{r:r*2.7,class:'mp-halo'}));
      if(r>=3.2){
        light.append(svg('path',{d:'M0 -'+r*2.45+' Q.9 -1.1 '+r*1.9+' 0 Q1.1 .9 0 '+r*2.45+' Q-.9 1.1 -'+r*1.9+' 0 Q-1.1 -.9 0 -'+r*2.45+'Z',class:'mp-ray'}));
      }
      light.append(svg('circle',{r:r*.87,class:'mp-nucleus'}));
      if(id==='orion'&&i>=2&&i<=4){
        const belt=svg('path',{d:'M-9 3 9 -3M-2 -4 2 4',class:'mp-belt-flare'});
        belt.style.setProperty('--mp-star-beat',pattern.beats[i]+'ms');
        light.append(belt);
      }
      group.append(light);result.append(group);
    });
    return result;
  }
  function ignite(figure,id) {
    if(!patterns[id]||!figure||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    figure.classList.remove('mp-ignited');
    figure.getBoundingClientRect();
    figure.classList.add('mp-ignited');
  }

  function seeded(seed) {
    return () => {seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  }
  // The graduation scales, graticule and brass pivot are one vector plate.
  // The six independent buttons form the hit regions on the instrument.
  function instrument() {
    const plate=svg('svg',{class:'mp-plate',viewBox:'0 0 600 600','aria-hidden':'true',focusable:'false'});
    plate.innerHTML=`<defs>
      <linearGradient id="mp-brass" x1="0" y1="0" x2=".9" y2="1" gradientUnits="objectBoundingBox">
        <stop stop-color="#9a7349"/><stop offset=".16" stop-color="#e4cba1"/><stop offset=".31" stop-color="#9b784f"/>
        <stop offset=".48" stop-color="#dbc097"/><stop offset=".67" stop-color="#e4cda7"/><stop offset=".84" stop-color="#977247"/><stop offset="1" stop-color="#b3976e"/>
      </linearGradient>
      <radialGradient id="mp-enamel" cx=".34" cy=".23" r=".86" gradientUnits="objectBoundingBox">
        <stop stop-color="#253f62"/><stop offset=".52" stop-color="#172f4b"/><stop offset="1" stop-color="#0c1a30"/>
      </radialGradient>
      <radialGradient id="mp-pivot" cx="32%" cy="25%" r="80%">
        <stop stop-color="#fff4ce"/><stop offset=".37" stop-color="#e0c197"/><stop offset=".68" stop-color="#ac8353"/><stop offset="1" stop-color="#56432c"/>
      </radialGradient>
      <clipPath id="mp-inner"><circle cx="300" cy="300" r="250"/></clipPath>
    </defs>
    <circle cx="300" cy="303" r="291" fill="#151820"/>
    <circle cx="300" cy="300" r="290" fill="url(#mp-brass)" stroke="#66543d" stroke-width="2"/>
    <circle cx="300" cy="300" r="286.5" fill="none" stroke="#fff2c8" stroke-opacity=".75"/>
    <circle cx="300" cy="300" r="281" fill="none" stroke="#705737"/>
    <circle cx="300" cy="300" r="260" fill="none" stroke="#745d44" stroke-width="1.3"/>
    <circle cx="300" cy="300" r="257" fill="#172232" stroke="#f4dfb8" stroke-width="1.4"/>
    <circle cx="300" cy="300" r="252" fill="url(#mp-enamel)" stroke="#826d54" stroke-width="2"/>
    <g class="mp-etch" clip-path="url(#mp-inner)" fill="none" stroke="#a4bbc6" stroke-width=".95">
      <circle cx="300" cy="300" r="229" stroke-opacity=".34"/>
      <circle cx="300" cy="300" r="167" stroke-opacity=".15" stroke-dasharray="2 6"/>
      <ellipse cx="300" cy="300" rx="237" ry="87" transform="rotate(-32 300 300)" stroke-opacity=".22"/>
      <ellipse cx="300" cy="300" rx="111" ry="308" transform="rotate(-38 300 300)" stroke-opacity=".12"/>
      <path d="M44 400C163 346 292 201 552 216 M47 404C156 354 301 205 555 220" stroke="#cca77c" stroke-opacity=".22"/>
      <path d="M300 54V546M54 300H546" stroke-opacity=".13" stroke-dasharray="3 7"/>
    </g>`;
    const ticks=svg('g',{'stroke-linecap':'round',stroke:'#4d4133'});
    let short='',long='',medium='',knurl='';
    for(let i=0;i<180;i++){
      const angle=i*Math.PI/90;
      const tick=i%15===0?11:i%5===0?7:3.5;
      const xy=r=>(300+r*Math.sin(angle)).toFixed(2)+' '+(300-r*Math.cos(angle)).toFixed(2);
      const d='M'+xy(279.5)+'L'+xy(279.5-tick);
      knurl+='M'+xy(289)+'L'+xy(286.9);
      if(i%15===0)long+=d;else if(i%5===0)medium+=d;else short+=d;
    }
    ticks.append(svg('path',{d:short,'stroke-width':.85}),svg('path',{d:medium,'stroke-width':1.4}),svg('path',{d:long,'stroke-width':2}));
    plate.append(ticks);
    plate.append(svg('path',{d:knurl,stroke:'#55412d','stroke-width':.8,'stroke-opacity':.64}));
    for(let i=0;i<4;i++){
      const x=300+268*Math.sin(i*Math.PI/2),y=300-268*Math.cos(i*Math.PI/2);
      plate.append(svg('circle',{cx:x,cy:y,r:3.4,fill:'#786447'}),svg('path',{d:'M'+(x-1.9)+' '+(y+1.1)+'l3.8 -2.2',stroke:'#e2cba3','stroke-width':.9}));
    }
    const field=svg('g',{'clip-path':'url(#mp-inner)'});
    const random=seeded(314);
    // A faint grain of unresolved stars crosses the enamel. Keep the selected
    // figures visually brighter than even the densest part of the band.
    for(let i=0;i<155;i++){
      const x=38+random()*525;
      const cloud=(random()+random()+random()-1.5)*32;
      const y=406-.38*x+23*Math.sin(x/91)+cloud;
      field.append(svg('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:(.22+random()*.53).toFixed(2),fill:'#c9e6ec',opacity:(.14+random()*.38).toFixed(2)}));
    }
    for(let i=0;i<235;i++){
      const angle=random()*Math.PI*2,r=Math.sqrt(random())*246;
      const x=300+Math.cos(angle)*r,y=300+Math.sin(angle)*r;
      field.append(svg('circle',{cx:x.toFixed(1),cy:y.toFixed(1),r:(.22+random()*.84).toFixed(2),fill:i%5===0?'#f2c8a2':'#d1e0ed',opacity:(.22+random()*.50).toFixed(2)}));
    }
    plate.append(field);
    const pivot=svg('g',{transform:'translate(300 300)'});
    pivot.innerHTML=`<circle r="17" fill="#111f32" stroke="#c2aa84" stroke-opacity=".54"/><circle r="12.4" fill="none" stroke="#968467" stroke-width=".7"/>
      <path d="M0 -26 3.6 -4.1 22 0 3.6 3.8 0 26 -3.6 3.8 -22 0 -3.6 -4.1Z" fill="#d5b581"/>
      <path d="M0 -26 0 0 -3.6 -4.1ZM22 0 0 0 3.6 3.8ZM0 26 0 0 -3.6 3.8ZM-22 0 0 0 -3.6 -4.1Z" fill="#7c715d"/>
      <circle r="4.6" fill="url(#mp-pivot)" stroke="#6c593f"/>`;
    plate.append(pivot);
    return plate;
  }

  function mount(host,{onPick,onSkip}) {
    const opening=document.createElement('section');
    opening.className='mp-opening';
    opening.innerHTML=`<div class="mp-instrument"><div class="mp-dial" role="group" aria-describedby="mp-guide"></div></div>
      <p class="mp-instructions" id="mp-guide"></p>`;
    const dial=opening.querySelector('.mp-dial');
    dial.append(instrument());
    const orbit=document.createElement('div');
    orbit.className='mp-orbit';
    dial.append(orbit);
    const buttons=[];
    for(const id of ids){
      const button=document.createElement('button');
      button.className='mp-choice';button.type='button';button.dataset.constellation=id;
      button.append(glyph(id));buttons.push(button);
      button.onclick=()=>{
        if(opening.hasAttribute('data-selected'))return;
        opening.dataset.selected=id;
        onPick(id,button);
      };
      orbit.append(button);
    }
    const skip=document.createElement('button');
    skip.type='button';skip.className='mp-skip';dial.append(skip);
    skip.onclick=()=>onSkip();
    // The rim catches the pointer's light while the star field turns independently.
    const quiet=matchMedia('(prefers-reduced-motion: reduce)');
    let shimmerFrame=0,cursorX=0,cursorY=0;
    opening.onpointermove=event=>{
      if(event.pointerType!=='mouse'||quiet.matches||opening.hasAttribute('data-selected'))return;
      cursorX=event.clientX;cursorY=event.clientY;
      if(shimmerFrame)return;
      shimmerFrame=requestAnimationFrame(()=>{
        shimmerFrame=0;
        const box=opening.getBoundingClientRect();
        if(!box.width||!box.height)return;
        const angle=48*((cursorX-box.left)/box.width-.5)+16*((cursorY-box.top)/box.height-.5);
        dial.style.setProperty('--mp-glint-angle',angle.toFixed(1)+'deg');
      });
    };
    function restLight(){
      cancelAnimationFrame(shimmerFrame);shimmerFrame=0;
      dial.style.removeProperty('--mp-glint-angle');
    }
    opening.onpointerleave=restLight;
    function suspendOrbit(){orbit.toggleAttribute('data-suspended',document.hidden);}
    suspendOrbit();
    document.addEventListener('visibilitychange',suspendOrbit);
    host.append(opening);
    function update(){
      opening.querySelector('.mp-instructions').textContent=local('点亮盘上的一组星，打开你的修课记录','Light up a constellation to open your course journal.');
      skip.setAttribute('aria-label',local('直接进入修课记录','Skip to course journal'));
      dial.setAttribute('aria-label',local('可选择的星座','Choose a constellation'));
      for(const button of buttons){
        const id=button.dataset.constellation;
        button.setAttribute('aria-label',name(id));
      }
    }
    function reset(){
      delete opening.dataset.selected;
      restLight();
      for(const item of opening.querySelectorAll('.mp-ignited'))item.classList.remove('mp-ignited');
    }
    update();
    return {update,reset,destroy(){
      document.removeEventListener('visibilitychange',suspendOrbit);
      restLight();opening.remove();
    }};
  }
  window.MusePlanisphere={mount,glyph,name,ignite,ids,patterns};
})();
