(() => {
  'use strict';
  const t=(zh,en)=>window.CampusI18n.t(zh,en);
  const areas={core:['大学核心','Core'],major:['主修','Major'],minor:['辅修','Minor'],free:['自由选修','Free electives'],cec:['国情教育','CEC']};
  const stages={done:['已修','Completed'],taking:['在修','In progress'],planned:['计划','Planned'],exempt:['豁免','Exempt']};
  const areaKeys=Object.keys(areas),stageKeys=Object.keys(stages);
  function element(tag,style,parent){
    const el=document.createElement(tag);
    if(style)el.className=style;
    if(parent)parent.append(el);
    return el;
  }
  function button(parent,style,key,handler){
    const el=element('button',style,parent);
    el.type='button';el.dataset.control=key;el.onclick=handler;
    return el;
  }
  function mountSign(scene) {
    const figure = element('figure', 'mv-figure', scene);
    const slot = element('div', 'mv-sign-slot', figure);
    const traveler = element('button', 'mv-sign-traveler mv-arrival-enter', slot);
    traveler.type = 'button';
    const wordmark = window.MinervaLetters.mount(traveler);
    return {slot, traveler, destroy: wordmark.destroy};
  }

  // The page and course panels stay mounted behind the opening sign.
  // Only power their lettering while its section is actually on screen.
  function watchLightBanks(banks) {
    const page = document.documentElement;
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) target.toggleAttribute('data-mv-sign-visible', isIntersecting);
    }) : null;
    for (const bank of banks) {
      if (observer) observer.observe(bank);
      else bank.setAttribute('data-mv-sign-visible','');
    }
    function updatePower() { page.toggleAttribute('data-mv-powered', !document.hidden); }
    updatePower();
    document.addEventListener('visibilitychange', updatePower);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', updatePower);
      page.removeAttribute('data-mv-powered');
      for (const bank of banks) bank.removeAttribute('data-mv-sign-visible');
    };
  }

  function mount(host,actions,{sectionLink=false}={}){
    const board=element('section','college-studio studio-minerva',host);
    board.dataset.recordBrowser='';
    const hero=element('div','mv-hero',board);
    const scene=element('div','mv-scene',hero);
    const copy=element('div','mv-copy',scene);
    const identity=element('p','mv-identity',copy);
    element('i','mv-identity-rule',identity).setAttribute('aria-hidden','true');
    const college=element('span','',identity);
    const title=element('h1','',copy);
    const description=element('p','mv-lead',copy);
    const heroActions=element('div','mv-hero-actions',copy);
    const primary=button(heroActions,'mv-primary','hero-entry',()=>state.profile?actions.record():actions.profile());
    const browse=button(heroActions,'mv-text-action','browse',()=>{
      weaveTitle.focus({preventScroll:true});
      weaveTitle.scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
    });
    const sign=mountSign(scene);
    const ribbon=element('div','mv-summary',board);
    const total=element('div','mv-degree-total',ribbon);
    const totalLine=element('div','mv-total-line',total);
    const earned=element('strong','',totalLine),targetUnits=element('span','',totalLine);
    const summaryText=element('span','mv-total-label',total);
    const progress=element('span','mv-meter',total);
    progress.setAttribute('aria-hidden','true');
    const progressInk=element('i','',progress);
    const summaryData=[['已修课程','Completed courses'],['自由选修学分','Free elective credits']];
    const metrics=summaryData.map(()=>{
      const item=element('div','mv-metric',ribbon);
      return {value:element('strong','',item),label:element('span','',item)};
    });
    const onboarding=element('div','mv-scheme-note',board);
    const schemeText=element('p','',onboarding),handbook=element('a','',onboarding);
    handbook.target='_blank';handbook.rel='noopener noreferrer';
    const weave=element('section','mv-weave',board);
    const weaveHead=element('div','mv-weave-head',weave);
    const weaveTitle=element('h2','',weaveHead);
    weaveTitle.id='minerva-weave';weaveTitle.tabIndex=-1;
    const weaveHint=element('p','',weaveHead);
    weave.setAttribute('aria-labelledby',weaveTitle.id);
    const spread=element('div','mv-canvas',weave);
    const matrix=element('div','mv-matrix',spread);
    const table=element('table','',matrix);
    const header=table.createTHead().insertRow();
    const rowLabel=element('th','',header);rowLabel.scope='col';
    const labels=stageKeys.map(()=>{const th=element('th','',header);th.scope='col';return th;});
    const body=table.createTBody(),rowLabels={},cells=new Map();
    let state=actions.getState(),selection=null;
    for(const area of areaKeys){
      const row=body.insertRow(),name=element('th','',row);row.dataset.weaveArea=area;name.scope='row';rowLabels[area]=name;
      for(const stage of stageKeys){
        const key=area+'-'+stage;
        const cell=button(row.insertCell(),'mv-cell',key,()=>select(area,stage));
        cell.dataset.recordReturn='';
        cell.setAttribute('aria-controls','mv-selection');cells.set(key,cell);
      }
    }
    const info=element('section','mv-selection',spread);info.id='mv-selection';
    const light=element('span','mv-selection-light',info);
    light.setAttribute('aria-hidden','true');
    const selectedLabel=element('h3','',info);
    const items=element('ul','mv-items',info);
    const empty=element('p','mv-empty',info);
    const itemActions=element('div','mv-item-actions',info);
    const add=button(itemActions,'cs-action','record',()=>state.profile?actions.record():actions.profile());
    const credits=button(itemActions,'mv-all','free-credits',()=>actions.go('free'));
    const filtered=button(itemActions,'mv-all','all',()=>actions.showLedger(chosen()[1],''));
    filtered.setAttribute('aria-controls','degree-section-panel');credits.setAttribute('aria-controls','degree-section-panel');

    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const forced=matchMedia('(forced-colors: active)');
    let illumination;
    const opening=window.MinervaOpening.mount({board,copy,primary,sign,sectionLink});
    const controls=window.MinervaControls.mount();
    const stopLights=watchLightBanks([title, ribbon, weaveHead, info, document.querySelector('#workspace')]);

    function chosen(){
      const first=state.courses?.find(c=>areas[c.where]&&stages[c.status]);
      return selection||(first?[first.where,first.status]:['major','done']);
    }
    function select(area,stage){
      if(chosen()[0]===area&&chosen()[1]===stage&&selection)return;
      selection=[area,stage];
      paintMatrix();
      illumination?.cancel();
      if (!reduced.matches && !forced.matches && light.animate) {
        illumination=light.animate([
          {transform:'scaleX(.025)',opacity:0},
          {opacity:1,offset:.18},
          {transform:'scaleX(1)',opacity:0}
        ],{duration:440,easing:'cubic-bezier(.22,.61,.32,1)'});
      }
    }
    table.onkeydown=event=>{
      const moves={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]};
      const move=moves[event.key];
      if(!move||!event.target.matches('.mv-cell')||event.altKey||event.ctrlKey||event.metaKey)return;
      const [area,stage]=chosen();
      const nextArea=areaKeys[areaKeys.indexOf(area)+move[0]],nextStage=stageKeys[stageKeys.indexOf(stage)+move[1]];
      event.preventDefault();
      if(nextArea&&nextStage){select(nextArea,nextStage);cells.get(nextArea+'-'+nextStage).focus({preventScroll:true});}
    };
    function paintMatrix(){
      const courses=state.courses||[],[area,stage]=chosen();
      const counts=new Map();
      for(const c of courses){
        const key=c.where+'-'+c.status;
        counts.set(key,(counts.get(key)||0)+1);
      }
      table.setAttribute('aria-label',t('按归属与修读状态排列的课程门数','Registered courses by area and status'));
      rowLabel.textContent=t('课程归属','Area');
      const shortStages=['Done','Taking','Planned','Exempt'];
      stageKeys.forEach((key,i)=>{
        labels[i].textContent=t(stages[key][0],shortStages[i]);
        labels[i].classList.toggle('mv-warp-heading',key===stage);
      });
      info.dataset.weaveArea=area;
      matrix.dataset.weaveArea=area;
      for(const areaKey of areaKeys){
        rowLabels[areaKey].textContent=t(...areas[areaKey]);
        rowLabels[areaKey].parentElement.classList.toggle('mv-weft-row',areaKey===area);
        for(const stageKey of stageKeys){
          const key=areaKey+'-'+stageKey,el=cells.get(key),active=areaKey===area&&stageKey===stage;
          const count=counts.get(key)||0;
          el.textContent=state.profile?String(count):'—';
          el.setAttribute('aria-label',t(...areas[areaKey])+' · '+t(...stages[stageKey])+' · '+(state.profile?t(count+' 门',count+' courses'):t('尚未建档','No profile')));
          el.setAttribute('aria-pressed',String(active));el.tabIndex=active?0:-1;
          el.classList.toggle('mv-filled',count>0);
          el.parentElement.classList.toggle('mv-warp-column',stageKey===stage);
        }
      }
      selectedLabel.textContent=t(...areas[area])+' · '+t(...stages[stage]);
      const group=courses.filter(c=>c.where===area&&c.status===stage);
      const focused=items.contains(document.activeElement)?document.activeElement.dataset.control:null;
      items.replaceChildren();
      group.forEach(c=>{
        const entry=button(element('li','',items),'mv-entry','open-'+c.code,()=>actions.openRecord(c.code));
        element('strong','',entry).textContent=c.code;
        element('span','',entry).textContent=c.name||t('编辑记录','Edit entry');
        if(focused===entry.dataset.control)entry.focus({preventScroll:true});
      });
      items.hidden=!group.length;empty.hidden=!!group.length;
      empty.textContent=state.profile?t('这个分组还没有课程。','No courses in this group yet.'):t('建档并登记课程后，这里会显示所选分组的课程。','Set up a profile and add courses to see them in this group.');
      add.dataset.control=state.profile?'record':'profile';
      add.textContent=state.profile?t('登记课程','Record a course'):t('建立学习档案','Set up my profile');
      filtered.textContent=t('查看全部'+t(...stages[stage])+'课程','View all '+t(...stages[stage]).toLowerCase()+' courses');
      credits.hidden=area!=='free';
      credits.textContent=t('核对自由选修学分','Review free elective credits');
    }
    function update(next){
      state=next||actions.getState();
      college.textContent=t('厚含书院   /   MINERVA COLLEGE','MINERVA COLLEGE');
      window.MinervaTitle.setHeading(title, window.CampusI18n.lang==='en');
      description.textContent=t('把修过的课程织成一张图，看清自己的毕业进度。','See how the courses you take come together toward your degree.');
      primary.textContent=state.profile?t('登记课程','Record a course'):t('建立学习档案','Set up my profile');
      browse.textContent=t('浏览课程织谱','Explore the weave');
      opening?.update();
      const values=[state.completed,state.freeEarned];
      ribbon.hidden=!state.profile;onboarding.hidden=!!state.profile;
      schemeText.textContent=t('选择入学年份和主修专业，即可匹配你的毕业要求。','Your entry year and major determine which degree requirements apply.');
      handbook.textContent=t('本科生手册 ↗','Undergraduate handbook ↗');
      handbook.href=t('https://registry.cuhk.edu.cn/page/22','https://registry.cuhk.edu.cn/en/page/22');
      metrics.forEach(({label,value},i)=>{
        label.textContent=t(...summaryData[i]);
        value.textContent=state.profile&&Number.isFinite(values[i])?String(values[i]):'—';
      });
      earned.textContent=Number.isFinite(state.earned)?String(state.earned):'—';
      const hasTarget=Number.isFinite(state.goal)&&state.goal>0;
      targetUnits.textContent=hasTarget?' / '+state.goal:'';
      summaryText.textContent=t('计入毕业学分','Degree credits earned');
      progress.hidden=!hasTarget;
      progressInk.style.transform='scaleX('+(hasTarget?Math.min(1,state.earned/state.goal):0)+')';
      window.MinervaTitle.setMatrixHeading(weaveTitle, window.CampusI18n.lang==='en');
      weaveHint.textContent=t('横看课程归属，纵看修读状态。点选交点查看课程。','Find a course area on the left and a status above. Select where they meet.');
      paintMatrix();
    }
    update(state);
    return {update,destroy(){
      illumination?.cancel();
      stopLights();
      opening?.destroy();controls.destroy();sign.destroy();board.remove();
    }};
  }
  window.CollegeStudios={mount};
})();
