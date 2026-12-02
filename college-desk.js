(() => {
  'use strict';
  const t=(zh,en)=>window.CampusI18n.t(zh,en);
  const stops={
    ledger:['课程账本','Course ledger','课程记录 登记 courses records'],
    core:['大学核心','University core','通识 体育 GE general education'],
    major:['主修要求','Major requirements','主修专业'],
    minor:['辅修要求','Minor requirements','辅修专业'],
    free:['自由选修','Free electives','自由选修课 自选 学分 free elective courses'],
    cec:['国情教育','Civic education','CEC1010 CEC1020 CEC2010 CEC 讲座打卡 lectures']
  };
  const el=(tag,cls)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    return n;
  };
  function button(cls,fn){
    const b=el('button',cls);
    b.type='button';b.addEventListener('click',fn);return b;
  }
  function mascot(src,cls){
    const img=el('img',cls);img.src=src;img.alt='';return img;
  }
  function heading(section){
    const intro=el('header','cd-intro'),college=el('p','cd-college'),title=el('h1'),detail=el('p','cd-detail');
    intro.append(college,title,detail);section.append(intro);
    return {intro,update(name,main,blurb){college.textContent=t(...name);title.textContent=t(...main);detail.textContent=t(...blurb);}};
  }
  function index(section,actions){
    let state=actions.getState();
    const intro=heading(section),art=mascot('ling-baize-atlas.webp','ling-atlas-art');
    art.fetchPriority='high';intro.intro.prepend(art);
    const heroActions=el('div','ling-hero-actions');
    const record=button('ling-guide-action',()=>state.profile?actions.record():actions.profile());
    const find=button('ling-find-action',()=>input.focus());
    const call=el('button','ling-summon'),summonMark=el('i','ling-paw'),summonText=el('span');
    call.type='button';
    summonMark.setAttribute('aria-hidden','true');call.append(summonMark,summonText);
    heroActions.append(record,find);intro.intro.append(heroActions,call);
    const panel=el('section','cd-index-panel'),bar=el('div','ling-index-bar'),headingText=el('h2'),search=el('div','ling-search-field');
    const label=el('label','sr-only'),input=el('input','cd-search'),list=el('div','cd-index-results'),status=el('p','cd-index-count');
    const clear=button('ling-clear',()=>{input.value='';draw();input.focus({preventScroll:true});});
    clear.textContent='×';
    const leaves=el('div','ling-leaves'),records=el('div','ling-records');
    list.append(leaves,records);
    input.id='cd-catalog-query';input.type='search';label.htmlFor=input.id;input.setAttribute('autocomplete','off');
    list.id='cd-catalog-results';input.setAttribute('aria-controls',list.id);
    list.setAttribute('role','group');status.setAttribute('aria-live','polite');
    headingText.id='ling-index-title';panel.setAttribute('aria-labelledby',headingText.id);
    const legend=el('div','ling-index-heading');legend.append(headingText,status);
    search.append(label,input,clear);bar.append(legend,search);panel.append(bar,list);section.append(panel);
    const reactions=window.LingReactions?.mount();
    const normal=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s-]+/g,'');
    function draw(){
      const q=normal(input.value),items=[];
      clear.hidden=!input.value;
      for(const [id,[zh,en,aliases]] of Object.entries(stops)){
        if(!q||normal([zh,en,aliases,id].join(' ')).includes(q))items.push({key:'tab-'+id,main:t(zh,en),hint:t('打开','Open'),action:()=>actions.go(id),current:state.tab===id});
      }
      for(const c of state.courses||[]){
        if(!q||normal(c.code).includes(q)||normal(c.name).includes(q))items.push({key:'course-'+c.code,main:c.code+(c.name?' · '+c.name:''),hint:t('编辑','Edit'),action:()=>actions.openRecord(c.code)});
      }
      const focused=list.contains(document.activeElement)?document.activeElement.dataset.key:null;
      leaves.replaceChildren();records.replaceChildren();let restored=null;
      for(const item of items){
        const isTab=item.key.startsWith('tab-');
        const result=button('cd-index-row '+(isTab?'ling-leaf':'ling-course-result'),item.action),main=el('span');
        result.dataset.key=item.key;if(item.current)result.setAttribute('aria-current','page');
        main.textContent=item.main;result.append(main);
        if(isTab){
          result.setAttribute('aria-controls','degree-section-panel');leaves.append(result);
        }else{
          const hint=el('small');hint.textContent=item.hint+' ↗';result.append(hint);records.append(result);
        }
        if(focused===item.key)restored=result;
      }
      leaves.hidden=!leaves.childElementCount;records.hidden=!records.childElementCount;
      if(focused)focusResult(restored||input);
      if(!q)status.textContent=t('6 个毕业分区','6 degree sections')+(records.childElementCount?' · '+t(records.childElementCount+' 门已登记课程',records.childElementCount+(records.childElementCount===1?' recorded course':' recorded courses')):'');
      else status.textContent=items.length?t(items.length+' 个结果',items.length+(items.length===1?' result':' results')):t('没有匹配项，请尝试课程代码、名称或分区。','No matches. Try a course code, name or degree section.');
    }
    function focusResult(control){
      control.focus({preventScroll:true});
      if(!records.contains(control))return;
      const bounds=records.getBoundingClientRect(),row=control.getBoundingClientRect();
      if(row.top<bounds.top)records.scrollTop-=bounds.top-row.top;
      else if(row.bottom>bounds.bottom)records.scrollTop+=row.bottom-bounds.bottom;
    }
    input.addEventListener('input',draw);
    panel.addEventListener('keydown',e=>{
      if(e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;
      const fromSearch=e.target===input,buttons=[...list.querySelectorAll('.cd-index-row')];
      if(e.key==='Escape'&&!fromSearch){e.preventDefault();focusResult(input);return;}
      if(!buttons.length)return;
      if(fromSearch){
        if(e.key==='ArrowDown'){e.preventDefault();focusResult(buttons[0]);}
        if(e.key==='Enter' && input.value.trim()){e.preventDefault();buttons[0].click();}
        return;
      }
      const at=buttons.indexOf(e.target);if(at<0)return;
      if(e.key==='ArrowUp'&&at===0){e.preventDefault();focusResult(input);return;}
      const to={ArrowDown:Math.min(at+1,buttons.length-1),ArrowRight:Math.min(at+1,buttons.length-1),ArrowUp:at-1,ArrowLeft:Math.max(0,at-1),Home:0,End:buttons.length-1}[e.key];
      if(to!==undefined){e.preventDefault();focusResult(buttons[to]);}
    });
    function update(next){
      state=next;
      intro.update(['道扬书院   /   LING COLLEGE','LING COLLEGE'],['白泽引路','Bai Ze’s Course Atlas'],['查找修过的课程，看看离毕业还有多远。','Find your courses and see what’s left to graduate.']);
      art.alt=t('白泽踏上山脊，青角映着金月，蓝白长尾迎风扬起。','Bai Ze steps onto a mountain ridge, turquoise horns silhouetted against a golden moon and a long white tail streaming in the wind.');
      record.textContent=state.profile?t('登记课程','Record a course'):t('建立学习档案','Set up my profile');
      find.textContent=t('查找课程','Find a course');
      clear.setAttribute('aria-label',t('清除搜索','Clear search'));
      summonText.textContent=t('唤白泽','Call Bai Ze');
      call.title=t('摸摸画里的白泽，看看它会怎么回应','Touch Bai Ze in the painting to see how it responds');
      headingText.textContent=t('课程索引','Course index');
      label.textContent=t('检索课程与毕业分区','Find courses and degree sections');
      input.placeholder=t('搜索课号、课程名或毕业分区','Search course codes, names or sections');
      list.setAttribute('aria-label',t('检索结果','Search results'));draw();
    }
    return {update,destroy:()=>reactions?.destroy()};
  }
  function mount(host,actions,{sectionLink}={}){
    const college=document.documentElement.dataset.college;
    if(college==='harmonia')return window.DegreeHarmonia.mount(host,actions,{sectionLink});
    const section=el('section','cd-desk cd-'+college);
    host.append(section);
    const studio=index(section,actions);
    const arrival=window.LingArrival?.mount(section,sectionLink);
    const update=state=>{
      studio.update(state||actions.getState());
      arrival?.update();
    };
    update();
    return {update,destroy(){arrival?.destroy();studio.destroy?.();section.remove();}};
  }
  window.CollegeDesk={mount};
})();
