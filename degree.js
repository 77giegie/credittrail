(() => {
  'use strict';
  const {t,bind}=window.CampusI18n, degree=window.CampusGraduation;
  const host=document.getElementById('college-stage'), workspace=document.getElementById('workspace');
  const locale=document.getElementById('locale-toggle'), profile=document.getElementById('profile-edit');
  const validTabs=new Set(['ledger','core','major','minor','free','cec']);
  let controller, currentCollege, lastTab, opening=true;
  const current=()=>degree.getState();
  // With reduced motion a second tap can land on a different control that
  // has just appeared under the finger (for example, close → open passport).
  const instantMotion = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const coverEntries='.spb-model,.dp-open,.mp-choice,.ha-sea-grip,.la-summon,.mv-arrival-enter,.dsm-open,.e8-grand-play';
  const sceneControls=coverEntries+',.spb-replay,.dp-close,.mp-skip,.muse-return-dial,.ha-return-shore,.la-skip,.ling-forest-return,.ds-reroll,.e8-overture-skip';
  let lastSceneTap;
  document.addEventListener('click', event => {
    if (!instantMotion.matches || event.detail === 0 || event.button !== 0) {
      lastSceneTap = null;
      return;
    }
    const {clientX:x, clientY:y, timeStamp:time} = event;
    const college = document.documentElement.dataset.college;
    if (lastSceneTap && college === lastSceneTap.college && time - lastSceneTap.time < 320 &&
        Math.hypot(x - lastSceneTap.x, y - lastSceneTap.y) < 18) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    lastSceneTap = event.target.closest?.(sceneControls)
      ? {college,x,y,time} : null;
  }, true);
  function report(error){
    const toast=document.getElementById('toast');
    toast.textContent=error?.message||t('暂时无法打开，请重试。','Could not open this view. Please try again.');
    toast.hidden=false;
  }
  const actions={
    getState:current, go:tab=>degree.go(tab), record:()=>degree.record(),
    profile:()=>degree.openProfile().catch(report),
    showLedger:(status,query)=>degree.showLedger(status,query),
    openRecord:code=>degree.openRecord(code)
  };
  function paint(){
    const college=document.documentElement.dataset.college||'campus';
    if(!controller||currentCollege!==college){
      controller?.destroy();host.replaceChildren();currentCollege=college;
      const design={shaw:window.DegreeShaw,muse:window.DegreeMuse,campus:window.CampusNotebook,
        diligentia:window.DegreeDiligentia,harmonia:window.CollegeDesk,ling:window.CollegeDesk,
        minerva:window.CollegeStudios,duan:window.DegreeDuan,eighth:window.DegreeEighth}[college];
      controller=design.mount(host,actions,{sectionLink:opening&&validTabs.has(location.hash.slice(1))});
    }
    const state=current();
    controller.update(state);
    const panel=document.getElementById('degree-section-panel');
    if(panel){
      const hasTabs=['muse','duan','eighth'].includes(college);
      panel.setAttribute('role',hasTabs?'tabpanel':'region');
      panel.tabIndex=hasTabs?0:-1;
      if(hasTabs)panel.setAttribute('aria-labelledby',college+'-tab-'+state.tab);
      else panel.removeAttribute('aria-labelledby');
    }
  }
  function page(){
    const raw=location.hash.slice(1);
    return validTabs.has(raw)?raw:'ledger';
  }
  function openLocation(){
    const tab=page();
    if(location.hash && !validTabs.has(location.hash.slice(1))){
      history.replaceState(history.state,'',location.pathname+location.search+'#ledger');
    }
    lastTab=tab;
    if(tab!==current().tab)actions.go(tab);
  }
  profile.onclick=actions.profile;
  document.querySelector('.degree-brand').onclick=e=>{
    if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();actions.go('ledger');
  };
  document.getElementById('skip-ledger').onclick=e=>{e.preventDefault();workspace.focus();workspace.scrollIntoView({block:'start'});};
  locale.onclick=()=>window.CampusI18n.setLanguage(t('en','zh-CN'));
  bind(locale,()=>t('English','简体中文'));bind(locale,()=>t('Switch to English','切换为简体中文'),'aria-label');
  bind(locale,()=>t('en','zh-CN'),'lang');
  bind(profile,()=>t('学习档案','My profile'));
  bind(document.querySelector('#appearance-button span'),()=>t('书院主题','College themes'));
  bind(document.querySelector('.degree-credits summary'),()=>t('作品与数据来源','Project and sources'));
  bind(document.getElementById('sources-blurb'),()=>t('课程记录保存在当前浏览器。培养方案来自教务处，毕业资格以学校审核为准。','Your records are stored in this browser. Requirements come from the Registry. Graduation eligibility is confirmed by the University.'));
  bind(document.getElementById('catalog-source'),()=>t('本科生手册','Undergraduate Student Handbook'));
  bind(document.getElementById('catalog-source'),()=>t('https://registry.cuhk.edu.cn/page/22','https://registry.cuhk.edu.cn/en/page/22'),'href');
  for(const [id,zh,en,path] of [
    ['diligentia-emblem-source','学勤院徽与院训','Diligentia’s emblem and motto','node/327'],
    ['diligentia-lion-source','学勤毕业纪念狮子玩偶','Diligentia’s graduation lion plush','taxonomy/term/300']
  ]){
    const link=document.getElementById(id);
    bind(link,()=>t(zh,en));
    bind(link,()=>t('https://diligentia.cuhk.edu.cn/'+path,'https://diligentia.cuhk.edu.cn/en/'+path),'href');
  }
  bind(document.getElementById('muse-dial-source'),()=>t('国际天文学联合会星图','IAU constellation charts'));
  bind(document.getElementById('muse-chart-source'),()=>t('北斗七星图','Big Dipper star chart'));
  bind(document.getElementById('muse-leo-source'),()=>t('狮子座星图','Leo star chart'));
  bind(document.getElementById('muse-crest-source'),()=>t('思廷书院院徽与双星','The Muse College emblem and twin stars'));
  bind(document.getElementById('muse-mascot-source'),()=>t('思思与廷廷','The Muse College rabbit mascots'));
  for(const [id,zh,en,englishPath] of [
    ['harmonia-emblem-source','祥波院徽与金色跑道','Harmonia’s emblem and its golden running track','page/253'],
    ['harmonia-anthem-source','院歌《远翔》的创作','Harmonia’s college anthem (in Chinese)','page/877'],
    ['harmonia-lights-source','书院广场与海鸥灯','The college plaza and its seagull lights','page/795']
  ]){
    const link=document.getElementById(id),chineseUrl=link.href;
    bind(link,()=>t(zh,en));
    bind(link,()=>t(chineseUrl,'https://harmonia.cuhk.edu.cn/en/'+englishPath),'href');
  }
  bind(document.getElementById('harmonia-wave-source'),()=>t('版画参考 · 葛饰北斋《神奈川冲浪里》','Print reference · Hokusai’s The Great Wave'));
  const baiZeSource=document.getElementById('ling-baize-source'),forestSource=document.getElementById('ling-forest-source');
  bind(baiZeSource,()=>t('道扬官网的白泽','Bai Ze on the Ling College homepage'));
  bind(baiZeSource,()=>t('https://ling.cuhk.edu.cn/','https://ling.cuhk.edu.cn/en'),'href');
  bind(forestSource,()=>t('道扬书院的林荫道与命名','Ling College’s tree-lined paths and namesake'));
  bind(forestSource,()=>t('https://ling.cuhk.edu.cn/page/16','https://ling.cuhk.edu.cn/en/page/16'),'href');
  bind(document.getElementById('duan-campus-source'),()=>t('永平书院庭院实景','Duan Family College courtyard photograph'));
  bind(document.getElementById('duan-literary-source'),()=>t('书院刊物《平芜春山》','College journal · Pingwu Chunshan'));
  bind(document.getElementById('skip-ledger'),()=>t('跳至毕业记录','Skip to degree records'));
  bind(document.querySelector('title'),()=>t('修迹 CreditTrail · 港中深毕业进度','CreditTrail · CUHK-Shenzhen Degree Tracker'));
  const useAffiliation=()=>window.CampusColleges.applyProfile(degree.getProfile()?.college||'');
  useAffiliation();
  window.addEventListener('campus:theme-change',event=>{
    paint();
    if(event.detail?.focusCover){
      const entry=[...document.querySelectorAll(coverEntries)].find(el=>
        !el.closest('[inert],[hidden]')&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
      (entry||document.getElementById('appearance-button'))?.focus({preventScroll:true});
    }
  });
  window.addEventListener('campus:graduation-change',useAffiliation);
  window.addEventListener('campus:language-change',paint);
  window.addEventListener('storage',useAffiliation);
  window.addEventListener('degree:view-change',()=>{
    paint();
    const {tab}=current();
    if(!opening && lastTab && tab!==lastTab && validTabs.has(tab)){
      history.pushState(null,'',location.pathname+location.search+'#'+tab);
    }
    lastTab=tab;
  });
  window.addEventListener('hashchange',openLocation);
  degree.mount(workspace);
  paint();openLocation();opening=false;
})();
