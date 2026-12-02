(() => {
  'use strict';
  const t=(zh,en)=>window.CampusI18n.t(zh,en);
  const entryYear=['入学学年','Entry year','匹配当届本科生手册','Matches the handbook for your cohort'];
  const major=['主修专业','Major','选择在读的主修及适用方向','Identifies your programme and applicable stream'];
  const transcript=['SIS 课程记录','SIS course record','按课程代码核对学分和修读状态','Confirms course codes, credits and status'];
  const minor=['辅修专业','Minor','选定辅修后可查看其独立要求','Identifies the requirements for your chosen minor'];
  const cec=['适用情况','CEC status','在学习档案中确认是否适用','Confirms whether the requirements apply to you'];
  const lectures=['指定讲座','Designated lectures','只登记本人已参加并完成签到的场次','Keep the sessions you attended and checked in for'];
  const free=['课程归属','Course allocation','核对哪些课程在账本中归为自由选修','Check which courses your ledger allocates to free electives'];
  const evidence={ledger:[entryYear,major,transcript],core:[entryYear,transcript],major:[entryYear,major],minor:[entryYear,minor],cec:[cec,lectures],free:[transcript,free]};
  let sheet=null,ticket=null,expanded=false;

  function blank(card,tab){
    const readiness=document.createElement('section');
    readiness.className='e8-readiness';
    const heading=document.createElement('h3');
    heading.textContent=t('准备资料','What to have ready');
    const list=document.createElement('dl');
    for(const [titleZh,titleEn,noteZh,noteEn] of evidence[tab]||evidence.ledger){
      const row=document.createElement('div'),term=document.createElement('dt'),description=document.createElement('dd');
      term.textContent=t(titleZh,titleEn);description.textContent=t(noteZh,noteEn);
      row.append(term,description);list.append(row);
    }
    readiness.append(heading,list);card.append(readiness);
    return readiness;
  }

  function releaseTicket(){
    if(!ticket)return;
    expanded=ticket.fold.open;
    for(const [original,marker] of ticket.moved)marker.replaceWith(original);
    ticket.fold.remove();ticket.staff.remove();ticket=null;
  }

  function foldTicket(overview){
    const fold=document.createElement('details'),toggle=document.createElement('summary');
    fold.className='e8-rule-fold';fold.open=expanded;
    fold.append(toggle);
    const staff=document.createElement('div');
    staff.className='e8-credit-staff';staff.setAttribute('aria-hidden','true');
    const marker=document.createElement('i');staff.append(marker);
    const contents=[...overview.children].filter(el=>el.matches('progress,.hint,p.muted,.row:not(:first-child)'));
    // Keep the engine's original source links and progress element, with placeholders for theme changes.
    const moved=contents.map(el=>{
      const marker=document.createComment('credit detail');
      el.before(marker);fold.append(el);return [el,marker];
    });
    const tools=overview.querySelector('.gr-tools'),profile=overview.querySelector('[data-gr=profile]');
    tools.before(staff,fold);
    if(profile){
      const marker=document.createComment('profile action');
      profile.before(marker);tools.prepend(profile);moved.push([profile,marker]);
    }
    return {overview,fold,toggle,moved,staff};
  }

  function update(state){
    const root=document.getElementById('workspace');
    if(!root||document.documentElement.dataset.college!=='eighth')return;
    const card=root.querySelector('.gr-start'),tab=state?.tab||'ledger',lang=window.CampusI18n.lang;
    if(sheet&&(sheet.card!==card||sheet.tab!==tab||sheet.lang!==lang)){
      sheet.readiness.remove();sheet=null;
    }
    if(card&&!sheet)sheet={card,tab,lang,readiness:blank(card,tab)};
    const overview=root.querySelector('.gr-overview');
    if(ticket?.overview!==overview){
      releaseTicket();
      if(overview)ticket=foldTicket(overview);
    }
    for(const target of root.querySelectorAll('.gr-panels,.gr-overview'))target.setAttribute('data-e8-land','');
    if(ticket){
      ticket.toggle.textContent=t('学分明细与计算依据','Credit breakdown and sources');
      const progress=state.goal>0?Math.min(1,Math.max(0,state.earned/state.goal)):0;
      ticket.staff.style.setProperty('--e8-credit',progress);
    }
  }

  function destroy(){
    for(const target of document.querySelectorAll('#workspace [data-e8-land]'))target.removeAttribute('data-e8-land');
    sheet?.readiness.remove();sheet=null;
    releaseTicket();expanded=false;
  }
  window.DegreeEighthScore={update,destroy};
})();
