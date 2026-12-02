(() => {
  'use strict';

  const chart=window.MusePlanisphere;
  const stations=[
    {tab:'ledger',name:['课程账本','Courses'],detail:['查看已经登记的课程，更新修读状态和学分。','Review recorded courses, study status and credits.']},
    {tab:'core',name:['大学核心','Core'],detail:['核对大学核心与通识各领域的修读缺口。','Check your university core and general education requirements.']},
    {tab:'major',name:['主修','Major'],detail:['查看主修方案里的必修课程和选修组合。','Explore required courses and elective groups in your major.']},
    {tab:'minor',name:['辅修','Minor'],detail:['查看辅修要求，或在学习档案中选择辅修。','Review your minor or choose one in your academic profile.']},
    {tab:'cec',name:['国情教育','Civic ed.'],detail:['核对国情教育课程，并登记已出席的指定讲座。','Review civic education courses and log designated lectures you attended.']},
    {tab:'free',name:['自由选修','Free electives'],detail:['查看归为自由选修的课程和相应学分。','Review courses recorded as free electives and their credits.']}
  ];
  const tr=pair=>pair[window.CampusI18n.lang==='en'?1:0];
  function create(tag,className) {
    const el=document.createElement(tag);
    if(className)el.className=className;
    return el;
  }
  function svg(tag,className) {
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    el.setAttribute('class',className);
    return el;
  }
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

  // Find a connected walk on the selected figure's actual lines for the light
  // travelling between two course sections.
  function route(pattern,start,end) {
    const neighbours=pattern.stars.map(()=>[]);
    for(const [indices] of pattern.traces) {
      for(let i=1;i<indices.length;i++) {
        const a=indices[i-1],b=indices[i];
        neighbours[a].push(b);neighbours[b].push(a);
      }
    }
    const visited=new Map([[start,null]]),queue=[start];
    for(let i=0;i<queue.length;i++) {
      const node=queue[i];
      if(node===end)break;
      for(const next of neighbours[node]) {
        if(visited.has(next))continue;
        visited.set(next,node);queue.push(next);
      }
    }
    if(!visited.has(end))return [];
    const path=[];
    for(let node=end;node!==null;node=visited.get(node))path.unshift(node);
    return path;
  }

  // Try near and far placements around each star. Keep the largest labels clear
  // first, reserving a full tap target for each course even on the smallest map.
  function arrangeLabels(points,measurements,width,height) {
    const directions=[[0,1],[0,-1],[1,0],[-1,0],[.8,.65],[-.8,.65],[.8,-.65],[-.8,-.65]];
    const placed=[];
    const labels=measurements.map(m=>{
      const [x,y]=points[m.star];
      const dx=x-width/2,dy=y-height/2,length=Math.hypot(dx,dy)||1;
      const options=[];
      for(const gap of [5,18,36,60]) {
        for(const [vx,vy] of directions) {
          const cx=clamp(x+vx*(gap+m.w/2+4),m.w/2+2,width-m.w/2-2);
          const cy=clamp(y+vy*(gap+m.h/2+4),m.h/2+2,height-m.h/2-2);
          const left=cx-m.w/2,right=cx+m.w/2,top=cy-m.h/2,bottom=cy+m.h/2;
          const ox=clamp(x,left,right),oy=clamp(y,top,bottom);
          const lineLength=Math.hypot(ox-x,oy-y);
          const crowd=points.reduce((sum,[sx,sy])=>{
            const distance=Math.hypot(sx-clamp(sx,left,right),sy-clamp(sy,top,bottom));
            return sum+Math.max(0,10-distance)**2;
          },0);
          const preference=lineLength+(1-(vx*dx+vy*dy)/length)*4;
          options.push({cx,cy,ox,oy,w:Math.max(44,m.w),h:Math.max(44,m.h),cost:crowd*12+preference});
        }
      }
      return {...m,options};
    }).sort((a,b)=>b.w-a.w);
    const result=[];
    for(const item of labels) {
      let best,bestCost=Infinity;
      for(const option of item.options) {
        let cost=option.cost;
        for(const other of placed) {
          const overlapX=Math.max(0,(option.w+other.w)/2+2-Math.abs(option.cx-other.cx));
          const overlapY=Math.max(0,(option.h+other.h)/2+2-Math.abs(option.cy-other.cy));
          cost+=overlapX*overlapY*18;
        }
        if(cost<bestCost){best=option;bestCost=cost;}
      }
      result[item.index]=best;
      placed.push(best);
    }
    return result;
  }

  function mount(host,actions,{sectionLink}={}) {
    const section=create('section','muse-atlas');
    const copy=create('div','muse-atlas-intro');
    const college=create('p','muse-atlas-college');
    const compass=create('i','muse-compass');compass.setAttribute('aria-hidden','true');
    const collegeName=create('span');
    college.append(compass,collegeName);
    const title=create('h1','muse-atlas-heading');
    const detail=create('p','muse-atlas-detail');
    detail.setAttribute('aria-live','polite');
    const enroll=create('button','muse-register');enroll.type='button';
    const count=create('span','muse-atlas-count');
    const introActions=create('div','muse-atlas-actions');introActions.append(enroll,count);
    const map=create('div','muse-chart');map.setAttribute('role','tablist');
    const art=create('img','muse-sky-art');art.src='muse-twin-stars.webp';art.alt='';art.draggable=false;
    const figure=create('div','muse-chart-figure');
    figure.setAttribute('aria-hidden','true');
    const marks=svg('svg','muse-chart-path');marks.setAttribute('aria-hidden','true');
    const trail=svg('path','muse-route-light');
    trail.setAttribute('pathLength','1');
    marks.append(trail);
    map.append(figure,marks);
    copy.append(college,title,detail,introActions);section.append(copy,map,art);host.append(section);

    let state=actions.getState()||{},pattern=null,selected=-1,trailAnimation=null;
    let width=0,height=0,points=[];
    const quiet=matchMedia('(prefers-reduced-motion: reduce)');
    const pins=stations.map(station=>{
      const pin=create('button','muse-pin');pin.type='button';pin.dataset.station=station.tab;
      pin.id='muse-tab-'+station.tab;pin.setAttribute('role','tab');
      pin.setAttribute('aria-controls','degree-section-panel');
      const dot=create('i','muse-pin-dot');dot.setAttribute('aria-hidden','true');
      const name=create('span','muse-pin-name');name.textContent=tr(station.name);
      const leader=svg('line','muse-leader');marks.prepend(leader);
      pin.append(dot,name);map.append(pin);
      pin.onclick=()=>{pin.focus({preventScroll:true});actions.go(station.tab);};
      return {pin,dot,name,station,leader};
    });

    function stopFlight() {
      trailAnimation?.cancel();trailAnimation=null;
    }
    function fly(from,to) {
      stopFlight();
      if(quiet.matches||!points.length||!trail.animate)return;
      const nodes=route(pattern,pattern.stations[from],pattern.stations[to]);
      if(nodes.length<2)return;
      trail.setAttribute('d',nodes.map((index,i)=>(i?'L':'M')+points[index].join(' ')).join(' '));
      trailAnimation=trail.animate([
        {strokeDashoffset:'.12',opacity:0},{strokeDashoffset:'0',opacity:1,offset:.12},
        {strokeDashoffset:'-.89',opacity:1,offset:.88},{strokeDashoffset:'-1',opacity:0}
      ],{duration:480,easing:'ease-in-out'});
    }
    function resizeChart(force=false) {
      const w=map.clientWidth,h=map.clientHeight;
      if(!w||!h){width=0;height=0;points=[];return;}
      if(!pattern||(!force&&w===width&&h===height))return;
      width=w;height=h;
      const scale=Math.min((w-18)/144,(h-14)/96);
      const fw=144*scale,fh=96*scale,left=(w-fw)/2,top=(h-fh)/2;
      Object.assign(figure.style,{left:left+'px',top:top+'px',width:fw+'px',height:fh+'px'});
      points=pattern.stars.map(([x,y])=>[left+x*scale,top+y*scale]);
      const measurements=pins.map(({name},index)=>({index,star:pattern.stations[index],
        w:name.offsetWidth,h:name.offsetHeight}));
      const labels=arrangeLabels(points,measurements,w,h);
      for(let i=0;i<pins.length;i++) {
        const {pin,dot,leader}=pins[i],label=labels[i],[sx,sy]=points[pattern.stations[i]];
        Object.assign(pin.style,{left:label.cx+'px',top:label.cy+'px'});
        dot.style.setProperty('--muse-star-x',(sx-label.cx)+'px');
        dot.style.setProperty('--muse-star-y',(sy-label.cy)+'px');
        leader.setAttribute('x1',sx);leader.setAttribute('y1',sy);
        leader.setAttribute('x2',label.ox);leader.setAttribute('y2',label.oy);
      }
      stopFlight();
    }
    function shapeRect() {
      resizeChart();
      return figure.getBoundingClientRect();
    }
    function describeShape() {
      if(!pattern)return;
      const name=tr(pattern.names);
      map.setAttribute('aria-label',tr([name+' · 课程分类',name+' · Degree sections']));
      const index=Math.max(0,selected);
      const star=pattern.starNames?.[pattern.stations[index]];
      detail.textContent=name+' · '+tr(star||stations[index].name);
      pins.forEach(({pin,station},i)=>{
        const starName=pattern.starNames?.[pattern.stations[i]];
        pin.title=(starName ? tr(starName)+' · ' : '')+tr(station.detail);
        pin.setAttribute('aria-description',pin.title);
      });
    }
    function setShape(id) {
      const next=chart.patterns[id];
      if(!next||next===pattern)return;
      pattern=next;
      map.dataset.shape=id;
      figure.replaceChildren(chart.glyph(id));
      describeShape();
      resizeChart(true);
      document.dispatchEvent(new Event('muse:field-ready'));
    }

    const observer=new ResizeObserver(()=>resizeChart());
    observer.observe(map);
    quiet.addEventListener('change',stopFlight);
    function allowTab(target) {
      for(const {pin} of pins)pin.tabIndex=pin===target?0:-1;
    }
    map.addEventListener('focusin',e=>allowTab(e.target));
    map.addEventListener('focusout',e=>{
      if(!map.contains(e.relatedTarget))allowTab(map.querySelector('[aria-selected=true]'));
    });
    map.onkeydown=e=>{
      const at=pins.findIndex(p=>p.pin===e.target);
      if(at<0||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
      let to=at;
      if(e.key==='ArrowLeft'||e.key==='ArrowUp')to=(at-1+pins.length)%pins.length;
      else if(e.key==='ArrowRight'||e.key==='ArrowDown')to=(at+1)%pins.length;
      else if(e.key==='Home')to=0;
      else if(e.key==='End')to=pins.length-1;
      else return;
      e.preventDefault();pins[to].pin.focus({preventScroll:true});
    };
    enroll.onclick=()=>{if(state.profile)actions.record();else actions.profile();};
    const entrance=window.MuseEntry.mount(section,sectionLink,{setShape,shapeRect});
    const starlight=window.MuseStarlight?.mount();
    let lastLanguage='';
    function update(next) {
      state=next||actions.getState()||{};
      const index=Math.max(0,stations.findIndex(s=>s.tab===state.tab));
      if(pattern&&selected>=0&&index!==selected)fly(selected,index);
      selected=index;
      entrance.update();
      collegeName.textContent=tr(['思廷书院','Muse College']);
      title.textContent=tr(['学途星座','My degree constellation']);
      enroll.textContent=tr(state.profile?['登记课程','Record a course']:['填写学习档案','Set up profile']);
      const recorded=state.recorded;
      count.textContent=state.profile&&Number.isFinite(recorded)?tr(['已登记 '+recorded+' 门课程',recorded+(recorded===1?' course recorded':' courses recorded')]):'';
      count.hidden=!count.textContent;
      map.setAttribute('aria-description',tr(['点选带有课程名的星，查看对应分区。','Choose a labelled star to view its degree section.']));
      section.setAttribute('aria-label',title.textContent);
      for(const {pin,name,station} of pins) {
        name.textContent=tr(station.name);
        pin.setAttribute('aria-selected',String(station===stations[index]));
      }
      describeShape();
      const language=window.CampusI18n.lang;
      if(language!==lastLanguage){lastLanguage=language;resizeChart(true);}
      allowTab(map.contains(document.activeElement)?document.activeElement:map.querySelector('[aria-selected=true]'));
      starlight?.refresh();
    }
    update(state);
    return {update,destroy(){
      starlight?.destroy();entrance.destroy();observer.disconnect();quiet.removeEventListener('change',stopFlight);
      stopFlight();section.remove();
    }};
  }
  window.DegreeMuse={mount};
})();
