(() => {
  'use strict';
  const {t}=window.CampusI18n;
  function mount(host,actions){
    const cover=document.createElement('section');
    cover.className='trail-notebook';
    cover.setAttribute('aria-labelledby','notebook-title');
    cover.innerHTML=`
      <div class="notebook-intro"><p class="notebook-campus"></p><h1 id="notebook-title"></h1><p class="notebook-explain"></p>
        <div class="notebook-tools"><button type="button" class="notebook-record"></button><button type="button" class="notebook-themes"></button></div></div>
      <div class="notebook-shelf"><div class="notebook-volume">
        <div class="notebook-art" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="notebook-stat"><span></span><strong></strong><small></small></div>
        <div class="notebook-ribbon" aria-hidden="true"></div>
      </div><div class="notebook-tabs"></div></div>`;
    host.append(cover);
    const get=selector=>cover.querySelector(selector);
    let state=actions.getState();
    const chapters=[
      ['core','通识与核心','Core & GE'],['major','主修','Major'],['cec','国情教育','CEC'],['free','自由选修','Free electives']
    ];
    const tabs=chapters.map(([key])=>{
      const btn=document.createElement('button');btn.type='button';btn.dataset.tab=key;
      btn.setAttribute('aria-controls','degree-section-panel');btn.onclick=()=>actions.go(key);get('.notebook-tabs').append(btn);return btn;
    });
    get('.notebook-record').onclick=()=>state.profile?actions.record():actions.profile();
    get('.notebook-themes').onclick=()=>window.CampusColleges.open();
    function update(next){
      state=next;
      get('.notebook-campus').textContent=t('香港中文大学（深圳）','The Chinese University of Hong Kong, Shenzhen');
      get('h1').textContent=t('我的修读手册','My degree journal');
      get('.notebook-explain').textContent=t('记下每一门修过的课，按入学年份和专业看看离毕业还差什么。','Keep a record of every course and see what your programme still requires.');
      get('.notebook-record').textContent=state.profile?t('＋ 登记课程','＋ Record a course'):t('建立学习档案','Set up my profile');
      get('.notebook-themes').textContent=t('挑选书院封面','Choose a college cover');
      get('.notebook-stat span').textContent=t('已获毕业学分','Degree credits earned');
      get('.notebook-stat strong').textContent=state.profile&&Number.isFinite(state.earned)?String(state.earned):'—';
      get('.notebook-stat small').textContent=Number.isFinite(state.goal)?t('方案目标 '+state.goal+' 学分','Programme target · '+state.goal+' credits'):
        state.profile?t('方案目标待核对','Programme target to confirm'):t('建档后按方案统计','Calculated from your profile');
      tabs.forEach((btn,i)=>{btn.textContent=t(chapters[i][1],chapters[i][2]);btn.setAttribute('aria-pressed',String(chapters[i][0]===state.tab));});
    }
    update(state);
    return {update,destroy(){cover.remove();}};
  }
  window.CampusNotebook={mount};
})();
