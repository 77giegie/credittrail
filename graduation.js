(() => {
  'use strict';
  const KEY = 'campusdesk.graduation.v1', SKIP = 'campusdesk.profile.later';
  const tr=value=>window.CampusDegreeText?.(value)??value;
  const english=()=>window.CampusI18n?.lang==='en';
  const text=(zh,en)=>english()?en:zh;
  const years = [2026, 2025, 2024, 2023];
  const stages = () => ({done:tr('已修读'), taking:tr('在修'), planned:tr('计划修读'), exempt:tr('已获豁免')});
  const tabLabels = () => ({ledger:tr('我的课程'),core:tr('大学核心与通识'),major:tr('主修'),minor:tr('辅修'),free:tr('自由选修'),cec:tr('国情教育')});
  const defaultData = () => ({profile:null, courses:{}, lectures:{}, migrated:{}, acknowledged:{}});
  const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = s => String(s||'').toUpperCase().replace(/[\s-]/g,'');
  const codeOK = s => /^[A-Z]{2,7}\d{3,5}[A-Z0-9]{0,3}$/.test(s);
  const units = u => u !== '' && u != null && Number.isFinite(Number(u)) ? Number(u) : null;
  const num = u => String(Math.round(u*100)/100);
  const localSource=url=>english()?String(url||'').replace(/^https:\/\/registry\.cuhk\.edu\.cn\/page\/(\d+)$/, 'https://registry.cuhk.edu.cn/en/page/$1'):url;
  const link = (url, label=tr('查看教务处原文')) => /^https:\/\//.test(url||'') ? '<a class="gr-source" target="_blank" rel="noopener noreferrer" href="'+esc(localSource(url))+'">'+esc(label)+'</a>' : '';
  const btn = (action,label,attrs='',cls='') => '<button type="button" data-gr="'+action+'" class="'+cls+'" '+attrs+'>'+esc(label)+'</button>';
  const input = (label,body) => '<label class="field"><span>'+esc(label)+'</span>'+body+'</label>';
  const option = (value,label,sel) => '<option value="'+esc(value)+'"'+(value===sel?' selected':'')+'>'+esc(label)+'</option>';
  const status = (text,good=false) => '<span class="gr-tag'+(good?' ok':'')+'">'+esc(text)+'</span>';
  function read() {
    try {const o=JSON.parse(localStorage.getItem(KEY)||'{}')||{};return {...defaultData(),...o};}
    catch {return defaultData();}
  }
  let data=read(), cache=null, mounting=null, tab='ledger', filter='open', toastTimer, profileDialog=null;
  const courseFilters={ledger:{stage:'all',query:''},free:{stage:'all',query:''}};
  let profileRequest=null, openingRecord=null;
  let snapshot={profile:data.profile,courses:[],recorded:null,completed:null,earned:null,goal:null,freeEarned:null,freeGoal:null};
  function persist(change) {
    const next=read();change(next);
    try { localStorage.setItem(KEY,JSON.stringify(next)); } catch { throw Error(tr('浏览器无法保存进度，请检查本机存储空间或浏览器隐私设置。')); }
    data=next;
    dispatchEvent(new CustomEvent('campus:graduation-change',{detail:{profile:data.profile}}));
    return next;
  }
  const dataBase = document.currentScript.src;
  let electiveRequest=null;
  function electiveCatalogue(){
    if(window.CampusElectiveCatalogue?.courses)return Promise.resolve(window.CampusElectiveCatalogue.courses);
    if(!electiveRequest)electiveRequest=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('elective-catalogue.js',dataBase).href;
      script.onload=()=>{script.remove();const courses=window.CampusElectiveCatalogue?.courses;
        if(Array.isArray(courses))resolve(courses);else reject(new Error('Missing elective catalogue'));};
      script.onerror=()=>{script.remove();reject(new Error('Unavailable elective catalogue'));};
      document.head.append(script);
    }).catch(error=>{electiveRequest=null;throw error;});
    return electiveRequest;
  }
  // Classic sibling scripts can read bundled data when the browser opens index.html from disk.
  function bundledCatalogue(){
    if(window.CampusBundledCatalogue)return Promise.resolve(window.CampusBundledCatalogue);
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=new URL('graduation-catalogue.js',dataBase).href;
      script.onload=()=>{
        script.remove();
        if(window.CampusBundledCatalogue)resolve(window.CampusBundledCatalogue);
        else reject(new Error('Missing catalogue'));
      };
      script.onerror=()=>{script.remove();reject(new Error('Unavailable catalogue'));};
      document.head.append(script);
    });
  }
  async function readCatalogue(){
    if(location.protocol==='file:')return bundledCatalogue();
    try{
      const [catalog,rules,en]=await Promise.all(['programs.json','graduation-rules.json','graduation-en.json'].map(async name=>{
        const response=await fetch(new URL(name,dataBase));
        if(!response.ok)throw new Error('Unavailable catalogue');
        return response.json();
      }));
      return {programs:catalog.programs,rules:rules.cohorts,en};
    }catch{return bundledCatalogue();}
  }
  function datasets(){
    if(!cache)cache=readCatalogue().catch(()=>{
      cache=null;
      throw new Error(tr('课程目录尚未加载，请重试。'));
    });
    return cache;
  }
  function message(s) {
    let toast=document.querySelector('#toast');
    if(!toast){toast=document.createElement('div');toast.id='toast';toast.setAttribute('role','status');document.body.append(toast);}
    toast.textContent=s;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,3500);
  }
  window.addEventListener('campus:notice',event=>message(event.detail));
  function notifyError(e){message(e.message||String(e));}
  function dialog(title,html) {
    const d=document.createElement('dialog');d.className='gr-modal';d.setAttribute('aria-label',title);
    d.innerHTML='<div class="gr-modal-head"><h2>'+esc(title)+('</h2><button type="button" aria-label="'+tr('关闭')+'" data-gr-close>×</button></div>')+html;
    document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});
    d.querySelector('[data-gr-close]').onclick=()=>d.close();d.showModal();return d;
  }
  function confirmRemoval(question, label, opener, remove, focusAfter) {
    const college=document.documentElement.dataset.college;
    if(college!=='shaw' && college!=='minerva'){
      if(window.confirm(question))remove();
      return;
    }
    const d=dialog(question,'<form method="dialog" class="gr-dialog-foot">'+
      '<button type="submit" value="cancel" autofocus>'+text('取消','Cancel')+'</button>'+
      '<button type="submit" value="remove" class="primary">'+esc(label)+'</button></form>');
    d.setAttribute('role','alertdialog');
    d.addEventListener('close',()=>{
      if(d.returnValue==='remove'){
        remove();
        focusAfter?.()?.focus({preventScroll:true});
      }else if(opener.isConnected)opener.focus({preventScroll:true});
    },{once:true});
  }
  function currentYear(){return years.includes(new Date().getFullYear()) ? new Date().getFullYear() : years[0];}
  function schemeList(program, year){return program?.cohorts?.[year]||[];}
  function findProgram(ds,id){return ds.programs.find(x=>x.id===id);}
  function progName(ds,p){return english()?(ds.en.programs[p.id]||p.nameEn||p.name):p.name;}
  function admLabel(ds,program,j){return (program.school?tr(program.school)+' · ':'')+progName(ds,program)+(j?tr('（该年方案待核对）'):'');}
  function picker(kind,label){
    return '<fieldset class="gr-picker"><legend>'+label+('</legend><input aria-label="'+tr('检索'))+label+'" type="search" data-search="'+kind+('" placeholder="'+tr('用专业名称或学院检索')+'"><select name="')+kind+'" aria-label="'+label+'" '+(kind==='major'?'required':'')+'></select><div data-versions="'+kind+'"></div></fieldset>';
  }
  function openProfile() {
    if(!profileRequest)profileRequest=showProfile().finally(()=>{profileRequest=null;});
    else profileDialog?.focus();
    return profileRequest;
  }
  async function showProfile() {
    let ds;
    try { ds=await datasets(); } catch(e) {notifyError(e);return false;}
    const d=dialog('','');profileDialog=d;
    const outcome=new Promise(resolve=>d.addEventListener('close',()=>{
      profileDialog=null;
      if(d.returnValue!=='saved')try{sessionStorage.setItem(SKIP,'1');}catch{}
      resolve(d.returnValue==='saved');
    },{once:true}));
    function paint(p,searches={},restoreFocus=''){
      const y=Number(p.year)||currentYear();
      const html=('<form class="gr-form"><p class="muted small">'+tr('按入学年份匹配培养方案。修改专业后，已登记的课程和讲座仍会保留。')+'</p>')+
        input(tr('怎么称呼你'),'<input name="nickname" required maxlength="40" value="'+esc(p.nickname)+'" autocomplete="off">')+
        '<div class="grid2">'+input(tr('入学学年'),'<select name="year">'+years.map(v=>option(v,v+'–'+String(v+1).slice(2)+tr(' 学年'),y)).join('')+'</select>')+
        input(tr('预计毕业年月'),'<input type="month" name="graduation" required value="'+esc(p.graduation||((y+4)+'-06'))+'">')+'</div>'+
        input(english()?'Residential college (optional)':'所属书院（选填）','<select name="college">'+option('',english()?'Choose later':'暂不选择',p.college||'')+(window.CampusColleges?.all||[]).map(c=>option(c.id,english()?c.en:c.zh,p.college)).join('')+'</select>')+
        picker('major',tr('主修专业'))+picker('minor',tr('辅修专业（选填）'))+
        input(tr('国情教育要求'),'<select name="cec">'+option('applicable',tr('适用，跟踪课程和讲座'),p.cec||'applicable')+option('exempt',tr('不适用／整项已获豁免'),p.cec)+'</select>')+
        '<p class="muted small">'+(english()?'Registry applies this requirement to undergraduates with Chinese nationality admitted from 2021–22. Choose the status that applies to you.':'按教务处规定，国情教育适用于 2021–22 学年起入学的中国籍本科生。请按本人情况选择。')+' '+link('https://registry.cuhk.edu.cn/page/268',tr('国情教育规定'))+'</p>'+
        '<p class="gr-error" role="alert"></p><div class="gr-dialog-foot">'+btn('later',tr('稍后填写'))+('<button class="primary" type="submit">'+tr('保存学习档案')+'</button></div></form>');
      const title=tr('学习档案');
      d.setAttribute('aria-label',title);
      d.innerHTML='<div class="gr-modal-head"><h2>'+esc(title)+'</h2><div class="row"><button type="button" data-profile-language lang="'+(english()?'zh-CN':'en')+'">'+(english()?'简体中文':'English')+'</button><button type="button" aria-label="'+esc(tr('关闭'))+'" data-gr-close>×</button></div></div>'+html;
      const form=d.querySelector('form'),f=form.elements;
      d.querySelector('[data-gr-close]').onclick=()=>d.close();
      d.querySelector('[data-profile-language]').onclick=()=>window.CampusI18n?.setLanguage(english()?'zh-CN':'en');
      for(const k of ['major','minor'])form.querySelector('[data-search="'+k+'"]').value=searches[k]||'';
      function optionsFor(kind,initial) {
        const year=Number(f.year.value);
        const inYear=x=>(!x.firstYear||x.firstYear<=year)&&(!x.lastYear||x.lastYear>=year);
        const search=form.querySelector('[data-search="'+kind+'"]').value.trim().toLowerCase();
        const filtered=ds.programs.filter(x=>x.kind===kind && (!search||(x.name+' '+x.school+' '+tr(x.school)+' '+(ds.en.programs[x.id]||x.nameEn||'')).toLowerCase().includes(search)));
        const available=filtered.filter(x=>schemeList(x,f.year.value).length);
        const unknown=filtered.filter(x=>!schemeList(x,f.year.value).length);
        const choices=available.concat(unknown).filter(inYear);
        const select=f[kind];const value=initial??select.value;
        const current=ds.programs.find(x=>x.kind===kind&&x.id===value&&inYear(x));
        const kept=current&&!choices.some(x=>x.id===value)?('<optgroup label="'+tr('当前选择')+'">')+option(current.id,admLabel(ds,current,!schemeList(current,f.year.value).length),value)+'</optgroup>':'';
        select.innerHTML=option('',kind==='major'?tr('请选择主修专业'):tr('无辅修'),'')+kept+choices.map(x=>option(x.id,admLabel(ds,x,!schemeList(x,f.year.value).length),value)).join('');
        select.value=current?current.id:'';
        versions(kind);
      }
      function versions(kind){
        const program=findProgram(ds,f[kind].value), schemes=schemeList(program,f.year.value), box=form.querySelector('[data-versions="'+kind+'"]');
        const prev=box.querySelector('select[data-scheme]')?.value;
        const selected=prev&&schemes.some(s=>s.url===prev)?prev:(f[kind].value===p[kind]?p[kind+'Scheme']:'');
        const idx=schemes.length===1?0:schemes.findIndex(s=>s.url===selected);
        const sc=schemes[idx],tracks=sc?.tracks||[];
        const previousTrack=box.querySelector('select[data-track]')?.value||((p[kind]===f[kind].value)?p[kind+'Track']:'');
        box.innerHTML=(schemes.length>1?input(tr('适用方案'),'<select data-scheme required>'+option('',tr('请选择计划或适用条件'),'')+schemes.map(s=>option(s.url,(english()?ds.en.schemes[s.label]:s.label)||tr('培养方案'),selected)).join('')+'</select>'):'')+
          (tracks.length?input(tr('专业方向'),'<select data-track>'+option('',sc.trackOptional?tr('不申报方向'):tr('暂未选择方向'),'')+tracks.filter(t=>!sc.trackOptional||t!=='不申报方向').map(t=>option(t,tr(t),previousTrack)).join('')+'</select>'):'');
        box.querySelector('select[data-scheme]')?.addEventListener('change',()=>versions(kind));
      }
      let suggested=p.graduation||((y+4)+'-06');
      function updateDuration(){
        const primary=findProgram(ds,f.major.value);
        const computed=(Number(f.year.value)+(primary?.name==='临床医学'?6:4))+'-06';
        if(f.graduation.value===suggested||!f.graduation.value)f.graduation.value=computed;
        suggested=computed;
      }
      for(const k of ['major','minor']){
        f[k].onchange=()=>{if(k==='major')updateDuration();form.querySelector('[data-versions="'+k+'"]').innerHTML='';versions(k);};
        form.querySelector('[data-search="'+k+'"]').oninput=()=>optionsFor(k);
        optionsFor(k,p[k]);
      }
      suggested=(y+(findProgram(ds,p.major)?.name==='临床医学'?6:4))+'-06';
      f.year.onchange=()=>{for(const k of ['major','minor'])optionsFor(k);updateDuration();};
      form.querySelector('[data-gr=later]').onclick=()=>d.close();
      form.onsubmit=e=>{
        e.preventDefault();
        const err=form.querySelector('.gr-error'),nickname=f.nickname.value.trim();
        if(!nickname||!f.major.value){err.textContent=tr('请填写称呼并选择主修专业。');return;}
        if(f.graduation.value < f.year.value+'-09'){err.textContent=tr('预计毕业年月应在入学之后。');return;}
        const profile=draft();profile.nickname=nickname;
        try{
          persist(x=>{
            if(x.profile&&gePlan(x.profile)!==gePlan(profile)){
              const aliases=catalogAliases(ds,x.profile.year);
              for(const r of Object.values(x.courses)){
                if(r.where==='core'&&!r.gePlan&&[r.code,...(r.aliases||[]),...(aliases.get(r.code)||[])].some(c=>/^GE[ABCD]\d/.test(c))){
                  r.gePlan=gePlan(x.profile);
                }
              }
            }
            x.profile=profile;
          });
          d.close('saved');renderIfOpen();
        }catch(ex){err.textContent=ex.message;}
      };
      function draft(){
        const profile={nickname:f.nickname.value,year:Number(f.year.value),graduation:f.graduation.value,major:f.major.value,minor:f.minor.value,cec:f.cec.value,college:f.college.value};
        for(const k of ['major','minor']){
          const box=form.querySelector('[data-versions="'+k+'"]'),sc=schemeList(findProgram(ds,profile[k]),profile.year);
          profile[k+'Scheme']=box.querySelector('[data-scheme]')?.value??sc[0]?.url??'';
          profile[k+'Track']=box.querySelector('[data-track]')?.value||'';
        }
        return profile;
      }
      d.refreshLanguage=()=>{
        const values=Object.fromEntries(['major','minor'].map(k=>[k,form.querySelector('[data-search="'+k+'"]').value]));
        const active=d.contains(document.activeElement)?document.activeElement:null;
        paint(draft(),values,active?.name||'');
      };
      if(restoreFocus)f.namedItem(restoreFocus)?.focus();
      else (searches.major!==undefined?d.querySelector('[data-profile-language]'):f.nickname).focus();
    }
    paint(read().profile||{});
    return outcome;
  }
  function ensureProfile(){
    if(read().profile)return Promise.resolve(true);
    try{if(sessionStorage.getItem(SKIP))return Promise.resolve(false);}catch{}
    return openProfile();
  }
  function updateLecture({id,title,date,completed=true,source='手动记录'}) {
    if(!id||typeof id!=='string')return false;
    let crossed=false,goal=5;
    persist(x=>{
      goal=Number(mounting?.ds?.rules[x.profile?.year]?.cec?.lectureTarget)||5;
      const before=Object.keys(x.lectures).length;
      if(completed)x.lectures[id]={id,title:String(title||'指定讲座').slice(0,300),date:String(date||'').slice(0,10),source};
      else delete x.lectures[id];
      crossed=x.profile?.cec==='applicable'&&before<goal&&Object.keys(x.lectures).length>=goal;
    });
    renderIfOpen();
    if(crossed){
      message(tr('已记录 ')+goal+tr(' 场指定讲座！'));
      mounting?.root.querySelector('.gr-lectureline')?.classList.add('emerge');
    }
    return true;
  }
  function migrateLectures(entries){
    if(!Array.isArray(entries)||!entries.length)return;
    const newEntries=entries.filter(e=>e.id&&!read().migrated[e.id]);if(!newEntries.length)return;
    persist(x=>{for(const e of newEntries){if(!x.migrated[e.id]){x.migrated[e.id]=true;if(!x.lectures[e.id])x.lectures[e.id]={id:e.id,title:String(e.title||'已确认讲座'),date:String(e.date||'').slice(0,10),source:'邮件'};}}});
    renderIfOpen();
  }
  const isLectureComplete=id=>!!read().lectures[id];
  const earned=r=>r?.status==='done';
  const passed=r=>earned(r)||r?.status==='exempt';
  function courseMap(sc,track){
    return (sc?.courses||[]).filter(c=>!c.track||c.track===track);
  }
  function setup(ds){
    const p=data.profile,major=findProgram(ds,p.major),minor=findProgram(ds,p.minor);
    const rule=ds.rules[p.year]||{}, scopes={};
    for(const [k,program] of Object.entries({major,minor})){
      const schemes=schemeList(program,p.year),scheme=schemes.find(s=>s.url===p[k+'Scheme'])||(schemes.length===1?schemes[0]:null);
      const track=p[k+'Track']||(scheme?.trackOptional?'不申报方向':'');
      scopes[k]={program,scheme,courses:courseMap(scheme,track),track};
    }
    return {p,major,minor,rule,scopes,ds};
  }
  function safeId(k){return 'g-'+String(k).replace(/[^a-zA-Z0-9_-]/g,'-');}
  function hint(s){return '<p class="muted small">'+esc(s)+'</p>';}
  function courseButton(code,name='',credit=null,where='',label='',group=''){
    return btn('course',label||tr('登记课程'),'data-code="'+esc(code)+'" data-name="'+esc(name)+'" data-units="'+esc(credit)+'" data-where="'+esc(where)+'" data-group-id="'+esc(group)+'"');
  }
  function row(s,c,where,group=''){
    const r=recordFor(s,c.code),value=units(c.units??c.credits);
    const label=value==null?'':where==='cec'
      ?text('国情教育 '+num(value)+' 学分 · 单列',num(value)+' CEC '+(value===1?'unit':'units')+' · tracked separately')
      :num(value)+tr(' 学分');
    const action=r?(geReview(s,r)?text('核对通识归属','Review GE allocation'):
      assigned(s,r,where)?stages()[r.status]:tr('已登记其他归属')):tr('登记');
    return '<div class="gr-course"><div><strong>'+esc(c.code)+'</strong> '+esc(c.name||'')+(label?'<small>'+esc(label)+'</small>':'')+'</div>'+courseButton(r?.code||c.code,c.name,value,where,action,group)+'</div>';
  }
  function groupProgress(id,name,actual,goal,completed,inner){
    return '<details class="gr-group" data-group="'+safeId(id)+'"><summary><span>'+esc(name)+'</span><span class="gr-metrics">'+(goal!=null?esc(num(actual)+' / '+num(goal)+tr(' 学分')):'')+' '+status(completed?tr('已满足'):tr('待完成'),completed)+'</span></summary><div class="gr-expand">'+inner+'</div></details>';
  }
  const isCecCode=c=>/^CEC\d/.test(c);
  const CEC_TRANSFERS={CEC1000:'GEW1001',CEC2000:'GEW2001'};
  const cecSourceForGew=Object.fromEntries(Object.entries(CEC_TRANSFERS).map(([source,target])=>[target,source]));
  const approvedGew=r=>earned(r)&&r.approved===true;
  function cecTransferApproved(courses,code){
    return !!CEC_TRANSFERS[code] && (approvedGew(courses[CEC_TRANSFERS[code]]) ||
      (earned(courses[code])&&courses[code].cecTransferApproved===true));
  }
  function creditBreakdown(rows){
    const courses=Object.fromEntries(rows.map(r=>[r.code,r]));
    const byCode=new Map(),nativeTransfers=new Set(),gew=[];
    let total=0,free=0;
    function add(code,amount,asFree){
      byCode.set(code,amount);
      total+=amount;
      if(asFree)free+=amount;
    }
    for(const r of rows){
      if(!earned(r))continue;
      if(isCecCode(r.code)){
        const target=CEC_TRANSFERS[r.code];
        if(target&&r.cecTransferApproved===true&&!approvedGew(courses[target])){
          nativeTransfers.add(r.code);
          gew.push({entry:r.code,target,amount:3,asFree:true});
        }
      }else if(/^GEW/.test(r.code)){
        if(!approvedGew(r))continue;
        const paired=!!cecSourceForGew[r.code],amount=Number(r.units)||0;
        gew.push({entry:r.code,target:r.code,amount:paired?Math.min(amount,3):amount,asFree:paired||r.where==='free'});
      }else add(r.code,Number(r.units)||0,r.where==='free');
    }
    // Preserve the existing non-free GEW allocations first. A fixed course-code order
    // keeps per-entry amounts stable when an entry is edited or its language changes.
    gew.sort((a,b)=>Number(a.asFree)-Number(b.asFree)||a.target.localeCompare(b.target));
    let remaining=6,overLimit=false;
    for(const g of gew){
      const amount=Math.min(g.amount,remaining);
      if(amount<g.amount)overLimit=true;
      add(g.entry,amount,g.asFree);
      remaining-=amount;
    }
    return {total:Number(num(total)),free:Number(num(free)),byCode,nativeTransfers,overLimit};
  }
  const creditTotal=rows=>creditBreakdown(rows).total;
  let ledgerCredits=creditBreakdown([]);
  const degreeUnitsFor=code=>ledgerCredits.byCode.get(code)??0;
  function auditKey(s,k){return [k,s.p.year,s.p[k],s.p[k+'Scheme'],s.p[k+'Track']].join('|');}
  function cred(r){return passed(r)?Number(r.units||0):0;}
  function paintScope(k,s){
    const {program,scheme,courses,track}=s.scopes[k],title=k==='major'?tr('主修'):tr('辅修');
    if(!program)return {html:('<section class="card"><h2>'+tr('尚未选择辅修专业')+'</h2>')+btn('profile',tr('修改学习档案'))+'</section>',ok:k==='minor'};
    const missingLink=link(scheme?.url||program.url,tr('打开本专业培养方案'));
    if(!scheme)return {html:'<section class="card"><h2>'+esc(program.name)+('</h2><p>'+tr('暂未收录适用于此入学年份的逐项方案，请对照教务处原文。')+'</p>')+missingLink+'</section>',ok:false};
    const req=Array.from(new Map(courses.filter(c=>c.kind==='required').map(c=>[norm(c.code),c])).values()),opts=courses.filter(c=>c.kind==='option'),refs=courses.filter(c=>c.kind==='reference');
    const remaining=req.filter(c=>!satisfies(s,k,c.code,c.group));
    const shown=filter==='all'?req:remaining;
    let html='<section class="card"><div class="row between"><h2>'+esc(program.name)+(track?' · '+esc(tr(track)):'')+'</h2>'+missingLink+'</div>'+hint(scheme.label||'')+
       ('<div class="gr-heading"><h3>'+tr('逐门必修')+'</h3><span>')+esc(req.length-remaining.length)+' / '+req.length+(tr(' 门')+'</span></div>');
    html+=shown.length?shown.map(c=>row(s,c,k,c.group)).join(''):hint(req.length?tr('已登记完成全部列出的逐门必修。'):tr('请查看下方课程组及原文中的修读条件。'));
    const groups=(scheme.groups||[]).filter(g=>!g.track||g.track===track);
    const shownCodes=new Set();let groupsOK=true,manualNeeded=!scheme.verified;
    for(const g of groups){
      const gc=Array.from(new Set((g.codes||[]).map(asCode))).map(code=>
        courses.find(c=>c.group===g.id&&norm(c.code)===code)||courses.find(c=>norm(c.code)===code)||{code});
      gc.forEach(c=>shownCodes.add(norm(c.code)));
      const gs=programGroupStatus(s,k,g);
      if(gs.hasTest)groupsOK=groupsOK&&gs.complete;else manualNeeded=true;
      if(gc.every(c=>c.kind==='required')&&!g.rule)continue;
      const metrics=[gs.min!=null?num(gs.total)+' / '+num(gs.min)+tr(' 学分'):'',gs.count!=null?gs.records.length+' / '+gs.count+tr(' 门'):'',gs.hasBundles?(gs.bundleMet?tr('已完成一个整组'):tr('待完成一个整组')):''].filter(Boolean).join(' · ');
      const pool=filter==='open'&&gs.hasTest&&gs.complete?[]:gc.filter(c=>filter==='all'||!satisfies(s,k,c.code,g.id));
      const bundles=gs.hasBundles?hint(tr('完整组合：')+g.bundles.map(set=>set.join(' + ')).join(tr(' 或 '))):'';
      html+='<details class="gr-group" data-group="'+safeId(k+'-'+g.id)+'"><summary><span>'+esc(g.label||g.id)+'</span><span class="gr-metrics">'+esc(metrics||tr('查看条件'))+'</span></summary><div class="gr-expand">'+hint(g.rule||'')+bundles+pool.map(c=>row(s,c,k,g.id)).join('')+'</div></details>';
    }
    const scopeUnits=units(scheme.trackMinUnits?.[track]??scheme.minUnits);
    const allocated=Object.values(data.courses).filter(r=>assigned(s,r,k)&&matching(s,r.code).some(m=>m.where===k));
    const recordedUnits=creditTotal(allocated)+allocated.filter(r=>r.status==='exempt').reduce((sum,r)=>sum+(units(r.recognized)??0),0);
    if(scopeUnits!=null)html+=hint(title+tr('已登记 ')+num(recordedUnits)+' / '+num(scopeUnits)+tr(' 学分。'));
    const other=opts.filter(c=>!shownCodes.has(norm(c.code)));
    for(const [label,arr] of [[tr('可选择的课程'),other],[tr('手册涉及的课程（按原文核对归属）'),refs]]){
      if(arr.length)html+='<details class="gr-group"><summary>'+label+' · '+arr.length+(tr(' 门')+'</summary><div class="gr-expand">')+arr.map(c=>row(s,c,k)).join('')+'</div></details>';
    }
    if(scheme.trackOptional&&track==='不申报方向')html+=hint(tr('本方案允许不申报方向，目前按无方向路径查看。'));
    else if(scheme.tracks?.length&&!track)html+=hint(tr('尚未选定专业方向。请在学习档案中选择后查看方向课程。'));
    if(scheme.notes?.length)html+=('<details><summary>'+tr('培养方案说明')+'</summary>')+scheme.notes.map(hint).join('')+'</details>';
    html+=scheme.verified?'':hint(tr('复杂选修组合、方向和例外条件请以链接中的原文逐项核对。'));
    const ack=!!data.acknowledged[auditKey(s,k)],manual=manualNeeded;
    if(manual)html+='<label class="gr-ack"><input type="checkbox" data-ack="'+k+'" '+(ack?'checked':'')+('>'+tr('我已按此版本培养方案核对其余课程组合及细则')+'</label>');
    return {html:html+'</section>',ok:remaining.length===0&&(!scheme.tracks?.length||track||scheme.trackOptional)&&groupsOK&&(scopeUnits==null||recordedUnits>=scopeUnits)&&(!manual||ack)};
  }
  function catalogAliases(ds,year){
    ds.aliasesByYear ||= {};
    if(ds.aliasesByYear[year])return ds.aliasesByYear[year];
    const map=new Map();
    for(const program of ds.programs)for(const scheme of schemeList(program,year))for(const course of scheme.courses||[]){
      if(!course.aliases?.length)continue;
      const codes=[course.code,...course.aliases].map(asCode).filter(codeOK);
      const joined=new Set(codes.flatMap(code=>[code,...(map.get(code)||[])]));
      for(const code of joined)map.set(code,joined);
    }
    ds.aliasesByYear[year]=map;return map;
  }
  function courseCodes(s,code){return s.aliases.get(norm(code))||[norm(code)];}
  function recordFor(s,code,ledger=data.courses){
    if(ledger[norm(code)])return ledger[norm(code)];
    for(const alternative of courseCodes(s,code))if(ledger[alternative])return ledger[alternative];
    return null;
  }
  function effective(ds){
    const s=setup(ds);s.rule=window.CampusRules?.forProfile?.(s.rule,s.major,s.p)||s.rule;
    const translated=c=>({...c,sourceName:c.name,name:english()?(ds.en.courses[c.code]||c.name||c.code):(ds.en.simplified?.[c.name]||c.name||ds.en.courses[c.code]||c.code)});
    s.rule={...s.rule,note:tr(s.rule.note),courseCatalog:(s.rule.courseCatalog||[]).map(translated),
      groups:(s.rule.groups||[]).map(g=>({...g,name:tr(g.name),note:tr(g.note)})),
      cec:{...s.rule.cec,note:tr(s.rule.cec?.note),courses:(s.rule.cec?.courses||[]).map(translated)}};
    for(const k of ['major','minor']){
      const sc=s.scopes[k];if(!sc.program)continue;
      s[k]=sc.program={...sc.program,name:progName(ds,sc.program)};
      sc.courses=sc.courses.map(translated);
      if(sc.scheme)sc.scheme={...sc.scheme,label:english()?(ds.en.schemes[sc.scheme.label]||sc.scheme.label):sc.scheme.label,
        groups:sc.scheme.groups.map(g=>({...g,label:tr(g.label),rule:tr(g.rule)})),notes:sc.scheme.notes.map(tr)};
    }
    s.core=s.rule.groups||[];s.catalog=new Map();
    s.aliases=new Map(catalogAliases(ds,s.p.year));
    for(const r of Object.values(data.courses))if(r.aliases?.length){
      const codes=[r.code,...r.aliases],joined=new Set(codes.flatMap(code=>[code,...(s.aliases.get(code)||[])]));
      for(const code of joined)s.aliases.set(code,joined);
    }
    for(const c of [...(s.rule.courseCatalog||[]),...s.scopes.major.courses,...s.scopes.minor.courses,...(s.rule.cec?.courses||[])]){
      if(!c.code)continue;
      const code=norm(c.code),old=s.catalog.get(code)||{};
      s.catalog.set(code,{...old,...c,code,name:c.name||old.name||'',units:units(c.units??c.credits)??old.units??null});
    }
    return s;
  }
  function asCode(x){return norm(typeof x==='string'?x:x?.code);}
  function requiredCodes(g){return (g.required||[]).map(asCode).filter(Boolean);}
  function inGroup(g,code) {
    return requiredCodes(g).includes(code)||(g.options||[]).some(x=>asCode(x)===code)||(g.prefixes||[]).some(prefix=>code.startsWith(norm(prefix)));
  }
  function coreOptions(s,g){
    const listed=(g.options||[]).map(asCode);
    if(listed.length||!g.prefixes?.length)return listed;
    return [...s.catalog.keys()].filter(code=>inGroup(g,code));
  }
  function matching(s,code) {
    const matches=[],codes=[...courseCodes(s,code)];
    for(const g of s.core)if(codes.some(c=>inGroup(g,c))){
      const required=requiredCodes(g).some(c=>codes.includes(c));
      const unlistedGE=g.section==='ge'&&!required&&!(g.options||[]).some(c=>codes.includes(asCode(c)));
      matches.push({where:'core',key:g.id,name:g.name,required,unlistedGE,eligible:true});
    }
    for(const k of ['major','minor']){
      const sc=s.scopes[k];
      const relevant=sc.courses.filter(c=>codes.includes(norm(c.code)));
      for(const c of relevant.filter(c=>c.kind==='required'||c.kind==='option')){
        const group=sc.scheme?.groups?.find(g=>g.id===c.group);
        const match={where:k,key:c.group||k,name:tabLabels()[k]+' · '+(group?.label||sc.program.name),required:c.kind==='required',overlap:!!group?.overlap,parentGroup:group?.parentGroup};
        if(!matches.some(x=>x.where===k&&x.key===match.key))matches.push(match);
      }
    }
    if((s.rule.cec?.courses||[]).some(c=>asCode(c)===code)&&s.p.cec!=='exempt')
      matches.push({where:'cec',key:'cec',name:tr('国情教育课程'),required:true,eligible:true});
    return matches;
  }
  function recognitionKey(s){
    return JSON.stringify([auditKey(s,'major'),auditKey(s,'minor')]);
  }
  function gePlan(profile){return [profile.year,profile.major].join('|');}
  function geReview(s,record){return record?.where==='core'&&!!record.gePlan&&record.gePlan!==gePlan(s.p);}
  function assigned(s,record,where){
    return !!record&&((record.where===where&&!geReview(s,record))||
      (record.recognition?.where===where&&record.recognition.key===recognitionKey(s)));
  }
  function satisfies(s,where,raw,group='',ledger=data.courses){
    const code=norm(raw),r=recordFor(s,code,ledger);
    if(!passed(r)||!assigned(s,r,where))return false;
    if(!group)return true;
    const matches=matching(s,code).filter(m=>m.where===where);
    const requested=matches.find(m=>m.key===group);
    if(requested?.overlap&&!requested.parentGroup)return true;
    const allocation=requested?.parentGroup||group;
    if(r.where!==where)return r.recognition.group===allocation;
    const choices=matches.filter(m=>!m.overlap);
    if(choices.length===1)return choices[0].key===allocation;
    return choices.some(m=>m.key===allocation)&&r.group===allocation&&r.scheme===s.p[where+'Scheme'];
  }
  function programGroupStatus(s,k,g,ledger=data.courses){
    const min=units(g.minUnits),count=units(g.minCourses);
    const records=[...new Set((g.codes||[]).map(asCode).filter(c=>satisfies(s,k,c,g.id,ledger)).map(c=>recordFor(s,c,ledger)))];
    const total=records.reduce((a,r)=>a+(r.status==='exempt'?Number(r.recognized||0):cred(r)),0);
    const hasBundles=!!g.bundles?.length;
    const bundleMet=!hasBundles||g.bundles.some(bundle=>bundle.length>0&&bundle.every(c=>satisfies(s,k,asCode(c),g.id,ledger)));
    return {min,count,records,total,hasBundles,bundleMet,hasTest:min!=null||count!=null||hasBundles,complete:bundleMet&&(min==null||total>=min)&&(count==null||records.length>=count)};
  }
  function groupStatus(s,g,ledger=data.courses){
    const required=requiredCodes(g),target=units(g.credits);
    const clinical=g.id==='clinical-med-ge';
    const accepts = r => (assigned(s,r,'core')||(clinical&&assigned(s,r,'major')))&&passed(r)&&[...courseCodes(s,r.code)].some(c=>inGroup(g,c));
    const relevant=Object.values(ledger).filter(accepts);
    // The programme and GE documents use different codes for Doctor and Patient.
    // Either entry represents one of the nine designated subjects.
    const actual=clinical?required.filter(c=>relevant.includes(recordFor(s,c,ledger))).length+
      Number(g.options.some(c=>relevant.includes(recordFor(s,c,ledger)))):creditTotal(relevant);
    const fulfilled=required.every(c=>{const record=recordFor(s,c,ledger);return record&&accepts(record);});
    const exemptUnits=relevant.filter(r=>!clinical&&r.status==='exempt').reduce((sum,r)=>sum+(units(r.recognized)??0),0);
    return {actual:actual+exemptUnits,completed:fulfilled&&(target===null||actual+exemptUnits>=target),required,target,relevant};
  }
  function coreSection(s){
    let out='';let all=true;
    for(const [category,title] of [['ge',tr('通识教育')],['core',tr('其他大学核心课程')]]){
      const groups=s.core.filter(g=>(g.section||'core')===category);
      if(!groups.length)continue;
      out+='<section class="card"><div class="row between"><h2>'+title+'</h2>'+link(groups[0].source||s.rule.source,tr('修读规则'))+'</div>';
      for(const g of groups){
        const z=groupStatus(s,g);all=all&&z.completed;
        if(filter==='open'&&z.completed){
          out+=groupProgress(g.id,g.name,z.actual,z.target,true,hint(tr('本组已满足。在“全部项目”中可查看或修改记录。')));
          continue;
        }
        const opts=new Set(coreOptions(s,g));
        for(const c of z.required)opts.delete(c);
        const codes=z.required.filter(code=>filter==='all'||!z.relevant.includes(recordFor(s,code)));
        let inner=g.note?hint(g.note):'';
        inner+=codes.map(code=>row(s,s.catalog.get(code)||{code},'core')).join('');
        if(!codes.length&&z.required.length)inner+=hint(tr('已登记本组必修课程。'));
        if(filter==='open')for(const code of opts)if(z.relevant.includes(recordFor(s,code)))opts.delete(code);
        if(opts.size)inner+='<details data-group="'+safeId(g.id+'-options')+('"><summary>'+tr('可选课程 · '))+opts.size+(tr(' 门')+'</summary>')+Array.from(opts,code=>row(s,s.catalog.get(code)||{code},'core')).join('')+'</details>';
        if(g.prefixes?.length)inner+=btn('course',tr('登记此范围课程'),'data-where="core" data-prefix="'+esc(g.prefixes[0])+'"');
        if(g.source&&g.source!==s.rule.source)inner+='<p>'+link(g.source)+'</p>';
        out+=groupProgress(g.id,g.name,z.actual,z.target,z.completed,inner);
      }
      out+='</section>';
    }
    if(!s.core.length){all=false;out=('<section class="card"><h2>'+tr('核对专属培养方案')+'</h2>')+hint(s.rule.note||tr('当前方案的大学核心要求需按教务处原文核对。'))+link(s.rule.source)+'</section>';}
    return {html:out,ok:all};
  }
  function cecSection(s){
    const cec=s.rule.cec||{}, rows=Object.values(data.lectures),target=Number(cec.lectureTarget)||5;
    const transferRows=Object.entries(CEC_TRANSFERS).map(([code,gew])=>{
      const course=s.catalog.get(code)||{}, record=data.courses[code];
      const approved=cecTransferApproved(data.courses,code);
      const transferStatus=approved?text('转分已获批','Transfer approved'):text('未登记转分获批','No approved transfer recorded');
      const label=(record?text('编辑 ','Edit '):text('登记 ','Record '))+code;
      return '<div class="gr-course"><div><strong>'+esc(code)+' → '+esc(gew)+'</strong> '+esc(course.name)+
        '<small>'+esc(record?stages()[record.status]:text('尚无修读记录','No course record'))+' · '+esc(transferStatus)+'</small></div>'+
        courseButton(code,course.name,course.units,'cec',label)+'</div>';
    }).join('');
    const transfers='<section class="card"><h2>'+text('国情教育转自由选修','CEC transfers to free electives')+'</h2>'+
      hint(text('这两门课各 3 学分。请在成绩公布后按教务处邮件申报，获批后在对应课程中登记。所有 GEW 课程转入自由选修合计最多 6 学分。',
        'Each course carries 3 units. Follow the Registry email to apply after grades are released, then record the approval under the course. All GEW transfers to free electives share a 6-unit limit.'))+
      transferRows+'<p>'+link(text('https://registry.cuhk.edu.cn/node/416','https://registry.cuhk.edu.cn/en/node/416'),text('教务处转分说明','Registry transfer FAQ'))+' · '+
      link('https://registry.cuhk.edu.cn/page/21',text('通识教育修读规则','General Education rules'))+'</p></section>';
    if(s.p.cec==='exempt')return {html:('<section class="card"><h2>'+tr('国情教育')+'</h2>')+hint(tr('你已将国情教育要求设为不适用，既有记录会保留。'))+btn('profile',tr('修改适用状态'))+'</section>'+transfers,ok:true};
    const lectureOK=rows.length>=target;
    const cecRows=(cec.courses||[]).map(c=>typeof c==='string'?{code:c}:c);
    function autoEx(code){return code==='CEC2010'&&earned(data.courses.GEA2000);}
    const all=cecRows.length>0&&cecRows.every(c=>passed(data.courses[c.code])||autoEx(c.code));
    const code=cec.lectureCode||'CEC1010';
    const dots=Array.from({length:target},(_,i)=>'<span class="'+(i<rows.length?'filled':'')+'">'+(i<rows.length?'✓':i+1)+'</span>').join('');
    const lines=rows.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).map(r=>'<li><div><strong>'+esc(r.title)+'</strong><small>'+esc([r.date,tr(r.source)].filter(Boolean).join(' · '))+'</small></div>'+
      btn('lectureEdit',tr('编辑'),'data-id="'+esc(r.id)+'"')+btn('lectureRemove',tr('撤销'),'data-id="'+esc(r.id)+'"')+'</li>').join('');
    const pending=cecRows.filter(c=>!Object.hasOwn(CEC_TRANSFERS,c.code)&&(filter==='all'||(!passed(data.courses[c.code])&&!autoEx(c.code))));
    let html='<section class="card"><div class="row between"><h2>'+esc(code)+(tr(' · 形势与政策讲座')+'</h2>')+link(cec.source,tr('国情教育规定'))+'</div>'+
      '<div class="gr-lectureline"><strong>'+rows.length+' / '+target+(tr(' 场')+'</strong><div class="gr-dots" aria-hidden="true">')+dots+'</div></div>'+
      hint(cec.note||tr('在第三学年结束前完成规定的系列讲座。出席指定场次后自行确认，课程通过状态按 SIS 记录登记。'))+
      btn('lectureAdd',tr('登记已签到讲座'),'','primary')+(lines?'<ul class="gr-lectures">'+lines+'</ul>':'')+
      ('</section><section class="card"><div class="row between"><h2>'+tr('国情教育课程')+'</h2>')+status(all?tr('课程记录已齐'):tr('单列修读要求'),all)+'</div>'+
      hint(text('修毕课程或获准豁免后可更新国情教育进度。这 17 学分单独核对，只有下方两门课获批转分后才计入毕业学分。',
        'Record a pass or an approved exemption to update your CEC progress. The 17 CEC units are tracked separately. Only approved transfers for the two courses below count towards degree units.'));
    if(autoEx('CEC2010'))html+=('<p class="hint">'+tr('已修读 GEA2000，CEC2010 按国情教育规定自动豁免。')+'</p>');
    html+=pending.map(c=>row(s,c,'cec')).join('')+'</section>'+transfers;
    return {html,ok:lectureOK&&all};
  }
  function gapList(s){
    const lines=[];
    for(const g of s.core){const z=groupStatus(s,g);if(z.completed)continue;
      const codes=z.required.filter(code=>!z.relevant.includes(recordFor(s,code)));
      const pool=coreOptions(s,g).filter(code=>!z.required.includes(code)&&!z.relevant.includes(recordFor(s,code)));
      lines.push(g.name+tr('：')+(codes.length?codes.join(tr('、')):tr('还需 ')+num(Math.max(0,(z.target||0)-z.actual))+tr(' 学分'))+(pool.length?tr('。候选课号')+(pool.length>6?tr('举例'):'')+' '+pool.slice(0,6).join(tr('、')):''));}
    for(const k of ['major','minor']){
      const x=s.scopes[k];if(!x.program)continue;
      const missing=x.courses.filter(c=>c.kind==='required'&&!satisfies(s,k,c.code,c.group));
      if(missing.length)lines.push(tabLabels()[k]+tr('必修：')+missing.map(c=>c.code).join(tr('、')));
      if(x.scheme?.groups?.length)for(const group of x.scheme.groups){
        if(group.track&&group.track!==x.track)continue;
        const info=programGroupStatus(s,k,group),min=info.min;
        const seen=(group.codes||[]).map(asCode);
        const collected=info.total;
        if(info.hasTest&&info.complete)continue;
        const candidates=seen.filter(code=>!satisfies(s,k,code,group.id));
        const needs=[min!=null?tr('还差 ')+num(Math.max(0,min-collected))+tr(' 学分'):'',info.count!=null?tr('还差 ')+Math.max(0,info.count-info.records.length)+tr(' 门'):'',info.hasBundles&&!info.bundleMet?tr('须完成其中一组 ')+group.bundles.map(b=>b.join(' + ')).join(tr(' 或 ')):''].filter(Boolean).join(tr('，'));
        lines.push(tabLabels()[k]+' · '+group.label+tr('：')+(needs||tr('按手册核对组合'))+tr('。')+(candidates.length?tr('候选 ')+candidates.join(tr('、')):''));
      }
      if(!x.scheme||!x.scheme.verified)lines.push(tabLabels()[k]+' '+x.program.name+tr('：请核对方案中的课程组合、替代及方向限制。'));
    }
    const minimum=snapshot.freeGoal??s.scopes.major.scheme?.freeElectives?.range?.[0];
    if(minimum!=null&&snapshot.freeEarned<minimum){
      const gap=num(minimum-snapshot.freeEarned);
      lines.push(text('自由选修还需至少 '+gap+' 学分。','Free electives need at least '+gap+' more credits.'));
    }
    if(s.p.cec!=='exempt'){
      const left=Math.max(0,(s.rule.cec?.lectureTarget||5)-Object.keys(data.lectures).length);
      if(left)lines.push((s.rule.cec?.lectureCode||'CEC1010')+tr('：还需确认 ')+left+tr(' 场指定讲座'));
    }
    return lines;
  }
  function courseTitles(s,code){
    const current=s.catalog.get(code),ds=s.ds;
    let source=current?.sourceName;
    if(!source){
      if(!ds.catalogTitles){
        const titles=new Map();
        const remember=c=>{if(c.code&&c.name&&!titles.has(c.code))titles.set(c.code,c.name);};
        for(const p of ds.programs)for(const schemes of Object.values(p.cohorts||{}))
          for(const scheme of schemes)for(const c of scheme.courses||[])remember(c);
        for(const rule of Object.values(ds.rules))for(const c of [...(rule.courseCatalog||[]),...(rule.cec?.courses||[])])remember(c);
        ds.catalogTitles=titles;
      }
      source=ds.catalogTitles.get(code);
    }
    const zh=ds.en.simplified?.[source]||source,en=ds.en.courses[code];
    return {source,zh,en,display:current?.name||(english()?en||zh:zh||en)||''};
  }
  function recordName(s,r){
    if(!r)return '';
    if(r.electiveTitles&&Object.values(r.electiveTitles).includes(r.name))
      return electiveName(r.electiveTitles);
    const titles=courseTitles(s,r.code);
    return r.name&&!Object.values(titles).includes(r.name)?r.name:titles.display;
  }
  function courseList(s) {
    return Object.values(data.courses).map(r=>({
      code:r.code, name:recordName(s,r), status:r.status, units:r.units, where:r.where
    })).sort((a,b)=>a.code.localeCompare(b.code));
  }
  function getState() {
    return {...snapshot,tab,profile:snapshot.profile?{...snapshot.profile}:null,courses:snapshot.courses.map(c=>({...c}))};
  }
  function freeCourse(r){
    if(isCecCode(r.code))return ledgerCredits.nativeTransfers.has(r.code);
    if(cecSourceForGew[r.code])return !ledgerCredits.nativeTransfers.has(cecSourceForGew[r.code]);
    return r.where==='free';
  }
  function compulsoryPe(s,code){
    return s.p.year>=2025&&s.core.some(g=>['pe1','pe2'].includes(g.id)&&inGroup(g,code));
  }
  function canMoveToFree(s,r){
    return !freeCourse(r)&&!isCecCode(r.code)&&!cecSourceForGew[r.code]&&!compulsoryPe(s,r.code);
  }
  function creditNote(r){
    const target=CEC_TRANSFERS[r.code];
    if(target&&cecTransferApproved(data.courses,r.code)){
      if(ledgerCredits.nativeTransfers.has(r.code))return text('已转为 '+target+' · 自由选修','Converted to '+target+' · free elective');
      return text('转分已记在 '+target,'Transfer recorded under '+target);
    }
    if(isCecCode(r.code))return target
      ?text('国情教育单列 · 未确认转分','Separate CEC requirement · no confirmed transfer')
      :text('国情教育单列','Separate CEC requirement');
    if(r.status==='exempt')return text('豁免，0 学分','Exempt · 0 credits');
    if(r.status!=='done')return text('修毕后核对','Pending completion');
    if(/^GEW/.test(r.code)){
      if(!approvedGew(data.courses[r.code]))return text('待转换批复，0 学分','Awaiting approval · 0 credits');
      const source=cecSourceForGew[r.code];
      return (source?source+text(' 转分 · ',' transfer · '):'')+text('获批 GEW，共用 6 学分上限','Approved GEW · shared 6-credit cap');
    }
    return text('已计入 '+num(r.units)+' 学分',num(r.units)+' credits counted');
  }
  function ledgerResults(s,all) {
    const free=tab==='free',records=free?all.filter(freeCourse):all;
    const view=courseFilters[free?'free':'ledger'];
    const q=view.query.trim().toLocaleLowerCase(), codeQuery=norm(q);
    const filtered=records.filter(r=>{
      if(view.stage!=='all'&&r.status!==view.stage)return false;
      if(!q)return true;
      const transfer=ledgerCredits.nativeTransfers.has(r.code)?CEC_TRANSFERS[r.code]:cecSourceForGew[r.code];
      if(codeQuery&&[...courseCodes(s,r.code),transfer||''].some(code=>code.includes(codeQuery)))return true;
      return [r.name,...Object.values(data.courses[r.code]?.electiveTitles||{}),...Object.values(courseTitles(s,r.code))]
        .some(name=>name&&name.toLocaleLowerCase().includes(q));
    });
    if(free&&!records.length)return '<div class="gr-ledger-empty"><strong>'+text('还没有自由选修记录','No free electives recorded')+'</strong><p>'+
      text('可登记一门课程，也可调整已有课程的归属。','Record a course here or change the allocation of an existing entry.')+'</p></div>';
    if(!records.length)return '<div class="gr-ledger-empty"><strong>'+text('还没有课程记录','No courses recorded yet')+'</strong><p>'+
      text('对照 SIS 成绩单，把已修读的第一门课加入账本。','Start with a completed course from your SIS transcript.')+'</p></div>';
    if(!filtered.length)return '<div class="gr-ledger-empty"><strong>'+text('没有符合条件的课程','No matching courses')+'</strong><p>'+
      text('换个课程代码或名称，或查看全部记录。','Try a different course code or name, or view all records.')+'</p>'+btn('ledgerReset',text('查看全部记录','Show all records'))+'</div>';
    const allocations={core:tr('大学核心'),major:tr('主修'),minor:tr('辅修'),cec:tr('国情教育'),free:tr('自由选修')};
    const rows=filtered.map(r=>{
      const actual=degreeUnitsFor(r.code),separate=isCecCode(r.code)||/^GEW/.test(r.code);
      const shared=data.courses[r.code]?.recognition;
      const note=geReview(s,data.courses[r.code])?text('通识归属待核对','GE eligibility to review'):free||separate?creditNote(r):shared&&assigned(s,data.courses[r.code],shared.where)
        ?text('主修及辅修 · 已获互认','Major and minor · approved recognition'):allocations[r.where]||'';
      const recorded=Number(r.units)!==actual?'<small>'+esc(text('登记学分 '+num(r.units),'Recorded credits '+num(r.units)))+'</small>':'';
      return '<tr><th scope="row"><strong>'+esc(r.code)+'</strong>'+(r.name&&r.name!==r.code?'<span>'+esc(r.name)+'</span>':'')+
      '</th><td><span class="gr-ledger-status" data-stage="'+esc(r.status)+'">'+esc(stages()[r.status]||r.status)+'</span></td><td class="gr-ledger-allocation">'+
      esc(note)+'</td><td class="gr-ledger-units"><b>'+num(actual)+'</b><span>'+text(' 毕业学分',' degree credits')+'</span>'+recorded+'</td><td>'+
      btn('course',tr('编辑'),'data-code="'+esc(r.code)+'" aria-label="'+esc(tr('编辑')+' '+r.code)+'"')+'</td></tr>';
    }).join('');
    return '<div class="gr-ledger-count" role="status">'+text('显示 '+filtered.length+' 门，共 '+records.length+' 门',
      filtered.length+' of '+records.length+' courses')+'</div><table class="gr-ledger-table"><thead><tr>'+
      [text('课程','Course'),tr('修读状态'),free?text('计入情况','Credit treatment'):tr('计入项目'),text('计入毕业学分','Degree credits earned'),text('操作','Action')].map(h=>'<th scope="col">'+h+'</th>').join('')+
      '</tr></thead><tbody>'+rows+'</tbody></table>';
  }
  function freeCreditSummary(s){
    const common=s.ds.rules[s.p.year];
    const standard=common&&s.rule.source===common.source&&s.major;
    const specified=s.scopes.major.scheme?.freeElectives;
    let reference;
    if(snapshot.freeGoal!==null){
      const remaining=num(Math.max(0,snapshot.freeGoal-snapshot.freeEarned));
      reference=text('本方向基础要求 '+snapshot.freeGoal+' 学分，尚需 '+remaining+' 学分。',
        'Your concentration requires '+snapshot.freeGoal+' base credits. You need '+remaining+' more.');
    }else if(specified?.range){
      const range=specified.range.join('–');
      reference=text('本专业方案要求 '+range+' 学分，具体方向的学分数请核对方案。',
        'The programme specifies '+range+' credits. Check the amount for your concentration.');
    }else reference=standard
      ?text('常规四年制课程结构列出 12 学分。个人要求以当届专业方案为准。','The standard four-year curriculum lists 12 credits. Check your cohort’s programme for your individual requirement.')
      :text('请按入学年份及专业方案核对个人自由选修要求。','Check your cohort and programme scheme for your individual free elective requirement.');
    const rules=link(s.rule.source,tr('修读规则'));
    const programme=s.scopes.major.scheme?.url||s.major?.url;
    return '<div class="gr-free-summary"><div><span>'+text('已计入毕业总学分','Counted toward graduation')+
      '</span><strong data-free-earned>'+num(snapshot.freeEarned)+'</strong><span>'+tr(' 学分')+'</span></div><p>'+reference+
      ' '+[rules,programme!==s.rule.source?link(programme,tr('打开本专业培养方案')):''].filter(Boolean).join(' · ')+'</p></div>';
  }
  function ledger(s,all){
    const free=tab==='free',records=free?all.filter(freeCourse):all,view=courseFilters[tab];
    const states={all:text('全部','All'),...stages()};
    const filters=Object.entries(states).map(([key,label])=>btn('ledgerStage',label+' '+(key==='all'?records.length:records.filter(c=>c.status===key).length),
      'data-ledger-stage="'+key+'" aria-pressed="'+(key===view.stage)+'"')).join('');
    const canMove=free&&all.some(c=>canMoveToFree(s,c));
    let breakdown='';
    if(free && records.some(c=>/^GEW/.test(c.code)||ledgerCredits.nativeTransfers.has(c.code))){
      breakdown=hint(text('已完成并获批的 GEW 在整份账本中合计最多计入 6 学分。','Completed, approved GEW transfers share a 6-credit limit across your entire record.'));
      if(all.some(c=>!freeCourse(c)&&/^GEW/.test(c.code)&&approvedGew(data.courses[c.code])))
        breakdown+=hint(text('其他归属中已有获批 GEW。此处显示其余可计入额度，请按 SIS 核对归属。','Approved GEW entries elsewhere use part of the shared allowance. This subtotal uses the remaining allowance. Check the allocations against SIS.'));
      if(ledgerCredits.overLimit)
        breakdown+=hint(text('已登记的转分超过 6 学分。此表按 GEW 课号顺序分配剩余额度，各门实际获批情况请对照 SIS。','Recorded transfers exceed 6 credits. The table allocates the remaining allowance in GEW course-code order. Check individual approvals against SIS.'));
    }
    const heading=free?tr('自由选修'):tr('我的课程记录');
    const actions=free
      ?btn('electiveCatalogue',text('从全校目录登记','Find a university course'),'','primary')+
        btn('course',text('手动添加','Add manually'),'data-where="free"')+
        (canMove?btn('selectFree',text('从已有课程选入','Choose an existing course')):'')
      :btn('course',tr('登记课程'),'','primary');
    return '<section class="card gr-ledger'+(free?' gr-free':'')+'"><div class="row between"><h2>'+heading+'</h2><div class="gr-ledger-actions">'+actions+'</div></div>'+
      (free?freeCreditSummary(s)+breakdown:'')+
      '<div class="gr-ledger-tools"><div role="group" class="gr-ledger-stages" aria-label="'+tr('修读状态')+'">'+filters+'</div>'+
      '<label class="gr-ledger-search"><span>'+text('搜索课程','Search courses')+'</span><input type="search" data-ledger-search maxlength="160" value="'+esc(view.query)+
      '" placeholder="'+text('课程代码或名称','Course code or name')+'"></label></div><div data-ledger-results>'+ledgerResults(s,all)+'</div></section>';
  }
  function announceView(){
    dispatchEvent(new CustomEvent('degree:view-change',{detail:getState()}));
  }
  function renderSection(root,content,overview='',showFilter=false){
    const labels=tabLabels();
    let wrap=root.querySelector('.gr-wrap');
    if(!wrap){
      root.innerHTML='<div class="gr-wrap"><section class="gr-break"><nav></nav></section>'+
        '<div class="gr-panels" id="degree-section-panel" role="region" tabindex="-1"></div></div>';
      wrap=root.firstElementChild;
      wrap.querySelector('nav').innerHTML=Object.keys(labels).map(key=>
        btn('tab',labels[key],'data-tab="'+key+'" aria-controls="degree-section-panel"')).join('');
      mounting.overviewMarkup='';
    }
    wrap.classList.toggle('gr-unconfigured',!overview);
    const toolbar=wrap.querySelector('.gr-break'),nav=toolbar.querySelector('nav');
    nav.setAttribute('aria-label',tr('毕业进度分类'));
    for(const b of nav.children){
      const key=b.dataset.tab;
      if(b.textContent!==labels[key])b.textContent=labels[key];
      b.setAttribute('aria-pressed',String(key===tab));
    }
    let label=toolbar.querySelector('label');
    if(showFilter){
      if(!label){
        toolbar.insertAdjacentHTML('beforeend','<label><span></span><select data-gr-filter>'+
          '<option value="open"></option><option value="all"></option></select></label>');
        label=toolbar.lastElementChild;
      }
      const select=label.querySelector('select');
      label.firstElementChild.textContent=tr('显示 ');
      select.options[0].textContent=tr('尚未完成');
      select.options[1].textContent=tr('全部项目');
      select.value=filter;
    }else label?.remove();
    const panel=wrap.querySelector('.gr-panels');
    panel.setAttribute('aria-label',labels[tab]);
    panel.innerHTML=content;
    if(overview!==mounting.overviewMarkup){
      wrap.querySelector('.gr-overview')?.remove();
      if(overview)wrap.insertAdjacentHTML('beforeend',overview);
      mounting.overviewMarkup=overview;
    }
  }
  function unconfiguredSection(){
    const prompts={
      free:text('选择入学年份和主修后，可登记自由选修，统计已计入毕业总数的学分。','Set your cohort and major to record free electives and track their contribution to graduation.'),
      core:text('填写入学年份后，可以核对大学核心课程和各通识领域的修读要求。','Add your entry year to check the requirements for university core courses and each general education area.'),
      major:text('选择主修专业和入学年份后，这里会列出适用的必修课和选修课组。','Choose your major and entry year to see the required courses and elective groups for your programme.'),
      minor:text('在学习档案中选择辅修后，可以在这里核对辅修要求。','Choose a minor in your academic profile to see its requirements here.'),
      cec:text('在学习档案中确认适用情况后，可以查看国情教育要求和登记指定讲座。','Set your civic education status in your profile to see the requirements and record designated lectures.')
    };
    const ledger=tab==='ledger';
    const title=ledger?tr('先选择你的培养方案'):tabLabels()[tab];
    const prompt=ledger?tr('填写入学年份和主修专业后，可以逐门登记课程，查看通识缺口和讲座进度。'):prompts[tab];
    const action=tab==='free'?btn('electiveCatalogue',text('填写档案并从目录登记','Set up profile and browse courses'),'','primary')+
      btn('firstCourse',text('手动添加','Add manually')):ledger?btn('firstCourse',text('填写档案并登记课程','Set up profile and record a course'),'','primary'):
      btn('profile',text('填写学习档案','Set up my profile'),'','primary');
    return '<section class="card gr-start"><h2>'+esc(title)+'</h2>'+hint(prompt)+action+'</section>';
  }
  function progressBar(value,max,label){
    if(!Number.isFinite(max)||max<=0)return '';
    return '<progress aria-label="'+esc(label)+'" value="'+Math.min(value,max)+'" max="'+max+'"></progress>';
  }
  function graduationReady(cs,ma,mi,ce,total,goal,freeEarned,freeMinimum){
    return goal>0&&total>=goal&&cs.ok&&ma.ok&&mi.ok&&ce.ok&&(freeMinimum==null||freeEarned>=freeMinimum);
  }
  function draw(root,ds) {
    if(!root.isConnected)return;
    data=read();const p=data.profile;
    if(!p){
      ledgerCredits=creditBreakdown([]);
      renderSection(root,unconfiguredSection());
      snapshot={profile:null,courses:[],recorded:0,completed:0,earned:0,goal:null,freeEarned:0,freeGoal:null};
      announceView();return;
    }
    const focused=document.activeElement;
    const searchSelection=focused?.matches('[data-ledger-search]')&&root.contains(focused)?[focused.selectionStart,focused.selectionEnd]:null;
    const s=effective(ds),cs=coreSection(s),ma=paintScope('major',s),mi=paintScope('minor',s),ce=cecSection(s);
    mounting.scheme=s;
    const records=Object.values(data.courses),goal=units(s.rule.totalCredits);
    ledgerCredits=creditBreakdown(records);
    const {total,free:freeEarned}=ledgerCredits;
    const inProgress=Math.max(0,creditTotal(records.map(r=>r.status==='taking'?{...r,status:'done'}:r))-total);
    const courses=courseList(s);
    const electiveRule=s.scopes.major.scheme?.freeElectives,freeGoal=electiveRule?.byTrack?.[s.scopes.major.track]??null;
    const done=graduationReady(cs,ma,mi,ce,total,goal,freeEarned,freeGoal??electiveRule?.range?.[0]);
    const completed=records.filter(r=>earned(r)&&!(cecSourceForGew[r.code]&&earned(data.courses[cecSourceForGew[r.code]]))).length;
    snapshot={profile:p,courses,recorded:courses.length,completed,earned:total,goal,freeEarned,freeGoal};
    const parts={core:cs.html,major:ma.html,minor:mi.html,cec:ce.html};
    const chosen=tab;
    const panelKey=[p.year,p.majorScheme,p.minorScheme,p.majorTrack,p.minorTrack,chosen].join('|');
    const openGroups=new Set(root.dataset.panelKey===panelKey?Array.from(root.querySelectorAll('details[data-group][open]'),el=>el.dataset.group):[]);
    root.dataset.panelKey=panelKey;
    const totalSource=link(s.rule.source,tr('总学分依据'));
    const completedCount=text('已修读 '+snapshot.completed+' 门课程',snapshot.completed+' completed '+(snapshot.completed===1?'course':'courses'));
    const overview='<section class="card gr-overview"><div class="row between"><div><div class="gr-who">'+esc(p.nickname)+' · '+esc(p.year)+(tr(' 级')+'</div><h2>')+esc(s.major?.name||tr('专业方案'))+
      (s.minor?('<small>'+tr('辅修 '))+esc(s.minor.name)+'</small>':'')+('</h2><p class="muted small">'+tr('预计毕业 '))+esc(p.graduation)+'</p></div>'+btn('profile',tr('修改学习档案'))+'</div>'+
      '<div class="gr-total" aria-label="'+tr('已修毕业学分')+'"><strong>'+num(total)+'</strong><span> / '+(goal==null?tr('待核对'):num(goal))+(tr(' 毕业学分')+'</span></div>')+
      '<div class="gr-completed-count">'+esc(completedCount)+'</div>'+progressBar(total,goal,tr('已修毕业学分'))+'<div class="row between"><span class="muted small">'+(goal===null?tr('请参照该专业方案核对目标。'):tr('还差 ')+num(Math.max(0,goal-total))+tr(' 学分'))+tr(' · 在修 ')+num(inProgress)+(tr(' 学分')+'</span>')+totalSource+'</div>'+
      (s.rule.note?hint(s.rule.note):'')+
      '<div class="gr-tools">'+(courseFilters[chosen]?'':btn('course',tr('登记或预览课程'),'','primary'))+btn('copy',tr('复制选课缺口清单'))+'</div>'+
      (done?('<div class="gr-finish" role="status"><span>✓</span>'+tr(' 所记录的毕业修读项目已完成')+'</div>'):'')+'</section>';
    const showFilter=chosen==='core'||(chosen==='cec'&&p.cec!=='exempt')||
      (['major','minor'].includes(chosen)&&Boolean(s.scopes[chosen].scheme));
    renderSection(root,courseFilters[chosen]?ledger(s,courses):parts[chosen],overview,showFilter);
    for(const el of root.querySelectorAll('details[data-group]'))if(openGroups.has(el.dataset.group))el.open=true;
    if(done&&!root.dataset.complete){root.dataset.complete='1';root.querySelector('.gr-finish')?.classList.add('emerge');}
    if(!done)delete root.dataset.complete;
    if(searchSelection){const search=root.querySelector('[data-ledger-search]');search?.focus({preventScroll:true});search?.setSelectionRange(...searchSelection);}
    announceView();
  }
  function recordLecture(id,s,draft={}){
    const old=data.lectures[id]||{},d=dialog(old.id?tr('修改已签到讲座'):tr('登记已签到讲座'),'<form class="gr-form">'+
      input(tr('指定讲座名称'),'<input name="title" maxlength="300" required value="'+esc(draft.title??old.title)+'">')+
      input(tr('参加日期（选填）'),'<input type="date" name="date" value="'+esc(draft.date??old.date)+'">')+
      hint(tr('只登记本人已经参加并完成签到的指定场次。'))+('<p class="gr-error" role="alert"></p><div class="gr-dialog-foot"><button class="primary" type="submit">'+tr('保存打卡')+'</button></div></form>'));
    const f=d.querySelector('form');
    d.refreshLanguage=()=>{
      const title=f.elements.title.value,date=f.elements.date.value;
      d.close();recordLecture(id,s,{title,date});
    };
    f.onsubmit=e=>{
      e.preventDefault();const title=f.elements.title.value.trim();if(!title)return;
      try{
        updateLecture({id:old.id||'manual-'+crypto.randomUUID(),title,date:f.elements.date.value,source:old.source||'手动记录'});d.close();
      }catch(ex){f.querySelector('.gr-error').textContent=ex.message;}
    };
  }
  function selectFree(s,selected=''){
    const entries=courseList(s).filter(c=>canMoveToFree(s,c));
    if(!entries.length)return;
    const title=text('从已有课程选入','Choose an existing course');
    const d=dialog(title,'<form class="gr-form">'+input(text('选择课程','Select a course'),'<select name="entry">'+
      entries.map(c=>option(c.code,[c.code,c.name].filter(Boolean).join(' · '),selected)).join('')+'</select>')+
      hint(text('下一步核对课程，保存后更改其归属。','Review the entry next. Saving it changes its allocation.'))+
      '<div class="gr-dialog-foot"><button type="submit" class="primary">'+text('核对课程','Review course')+'</button></div></form>');
    const form=d.querySelector('form');
    d.refreshLanguage=()=>{const code=form.elements.entry.value;d.close();selectFree(effective(s.ds),code);};
    form.onsubmit=e=>{
      e.preventDefault();const code=form.elements.entry.value;d.close();data=read();
      if(data.profile&&data.courses[code])editCourse(effective(s.ds),{code,reallocate:true});
      else renderIfOpen();
    };
  }
  function electiveName(course){
    return (english()?course.en||course.zh:course.zh||course.en)||'';
  }
  function browseElectives(s,initialQuery=''){
    const title=text('全校课程目录','University course catalogue');
    const d=dialog(title,'<div class="gr-elective-picker">'+
      input(text('按课号或中英文课名查找','Search by code, Chinese or English title'),
        '<input type="search" data-elective-query maxlength="160" autocomplete="off" placeholder="'+
        text('例如 FIN2010、财务管理','e.g. FIN2010 or Financial Management')+'">')+
      '<p class="muted small">'+text('可登记跨院修读或获批加选的课。开课、先修条件及名额以当期 SIS 和开课学院为准。',
        'Record courses taken across schools, including approved add requests. Check SIS and the offering school for availability, prerequisites and places.')+
      ' '+link('https://registry.cuhk.edu.cn/page/24',text('选课与改选','Course add/drop'))+'</p>'+
      '<p data-elective-status class="small" role="status"></p><div data-elective-results></div>'+
      '<div class="gr-dialog-foot"><button type="button" data-elective-manual>'+text('手动添加课程','Add a course manually')+'</button></div></div>');
    const search=d.querySelector('[data-elective-query]'),results=d.querySelector('[data-elective-results]'),statusText=d.querySelector('[data-elective-status]');
    let courses=[],limit=12;
    search.value=initialQuery;
    search.focus();
    function renderResults(){
      const query=search.value.trim().toLowerCase(),code=norm(query),words=query.split(/\s+/);
      const matches=courses.filter(c=>!query||c.code.includes(code)||
        words.every(word=>(c.zh+' '+c.en).toLowerCase().includes(word)));
      if(code){
        const rank=c=>c.code===code?0:c.code.startsWith(code)?1:2;
        matches.sort((a,b)=>rank(a)-rank(b));
      }
      const shown=matches.slice(0,limit);
      statusText.textContent=matches.length
        ?text('显示 '+shown.length+' / '+matches.length+' 门课程',shown.length+' of '+matches.length+' courses')
        :text('没有找到这门课，可以按 SIS 记录手动添加。','No matches. You can add the course manually from your SIS record.');
      results.innerHTML=shown.map(c=>{
        const existing=recordFor(s,c.code);
        const credit=c.units==null?text('学分以 SIS 为准','Check units in SIS'):num(c.units)+text(' 学分',' units');
        const detail=[english()?c.zh:c.en,c.graduate?text('研究生课程','Postgraduate course'):''].filter(v=>v&&v!==electiveName(c)).join(' · ');
        return '<button type="button" class="gr-elective-choice" data-elective-code="'+esc(c.code)+'"><span><b>'+esc(c.code)+'</b> '+esc(electiveName(c))+
          (detail?'<small>'+esc(detail)+'</small>':'')+'</span><span>'+esc(existing?text('已登记 · 编辑','Recorded · Edit'):credit)+'</span></button>';
      }).join('')+(matches.length>limit?'<button type="button" data-elective-more>'+text('显示更多课程','Show more courses')+'</button>':'');
    }
    async function load(){
      statusText.textContent=text('正在读取课程目录…','Loading the catalogue…');
      try{courses=await electiveCatalogue();if(d.open)renderResults();}
      catch{if(!d.open)return;
        statusText.textContent=text('目录暂时无法载入。可以重试，也可以手动添加。','The catalogue could not load. Retry or add the course manually.');
        results.innerHTML='<button type="button" data-elective-retry>'+tr('重新载入')+'</button>';
      }
    }
    search.oninput=()=>{limit=12;if(courses.length)renderResults();};
    search.onkeydown=e=>{
      if(e.key!=='Enter'||e.isComposing||!search.value.trim())return;
      const choices=results.querySelectorAll('[data-elective-code]'),first=choices[0];
      if(first&&(choices.length===1||first.dataset.electiveCode===norm(search.value))){
        e.preventDefault();first.click();
      }
    };
    d.querySelector('[data-elective-manual]').onclick=()=>{
      const typed=norm(search.value);d.close();editCourse(s,{code:codeOK(typed)?typed:'',where:'free'});
    };
    results.onclick=e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-elective-retry')){results.replaceChildren();load();return;}
      if(b.hasAttribute('data-elective-more')){
        const previous=limit;limit+=12;renderResults();results.querySelectorAll('[data-elective-code]')[previous]?.focus();return;
      }
      const course=courses.find(c=>c.code===b.dataset.electiveCode);if(!course)return;
      data=read();d.close();if(!data.profile){renderIfOpen();return;}
      const current=effective(s.ds),existing=recordFor(current,course.code);
      editCourse(current,{code:existing?.code||course.code,elective:course,where:'free'});
    };
    d.refreshLanguage=()=>{const query=search.value;d.close();browseElectives(effective(s.ds),query);};
    load();
  }
  function editCourse(s,init={}){
    const old=data.courses[norm(init.code)], allChoices=[...s.catalog.values()];
    const defaultStatus=old?.status||init.stage||'done';
    const opener=document.activeElement;
    const recordBrowser=init.recordBrowser||opener?.closest('[data-record-browser]');
    const originControl=init.originControl||opener?.dataset.control;
    const d=dialog(old?tr('编辑课程记录'):tr('登记或预览课程'),'<form class="gr-form">'+
      input(tr('课程代码'),('<input name="code" list="gr-courses" required maxlength="18" placeholder="'+tr('例如 GFH1000')+'" value="')+esc(init.code||init.prefix)+'" '+(old?'readonly':'')+' autocomplete="off">'+
      '<datalist id="gr-courses">'+allChoices.map(c=>'<option value="'+esc(c.code)+'" label="'+esc(c.name)+'">'+esc(c.name)+'</option>').join('')+'</datalist>')+
      input(tr('课程名称（选填）'),'<input name="cname" maxlength="160" value="'+esc(old?recordName(s,old):init.name)+'">')+
      '<div data-course-source hidden></div>'+
      '<div class="grid2">'+input(tr('课程学分（以 SIS 为准）'),'<input name="units" required type="number" min="0" max="99" step="0.1" value="'+esc(old?.units??init.units)+'">')+
      input(tr('修读状态'),'<select name="stage">'+Object.entries(stages()).map(([k,v])=>option(k,v,defaultStatus)).join('')+'</select>')+'</div>'+
      input(tr('计入项目'),'<select name="allocation"></select>')+('<label class="field" data-subgroup hidden><span>'+tr('计入课程组（只归入一个组）')+'</span><select name="subgroup"></select></label>')+
      '<div data-recognition hidden>'+input(text('已获辅修专业批准互认的另一课程组','Other course group approved by the minor programme'),'<select name="alsoGroup" disabled></select>')+
      link('https://registry.cuhk.edu.cn/page/199',text('主辅修互认规定','Major and minor recognition policy'))+'</div>'+
      '<label class="gr-ack" data-gew hidden><input type="checkbox" name="approved" '+(old?.approved?'checked':'')+('>'+tr('此 GEW 学分已获批转入自由选修')+'</label>')+
      '<div data-cec-transfer hidden><label class="gr-ack"><input type="checkbox" name="cecTransferApproved"> <span data-transfer-label></span></label>'+
      hint(text('仅在修毕课程、且教务处已批准转换后勾选。每门可转 3 学分，所有 GEW 合计最多计入 6 个自由选修学分。','Select this after completing the course and receiving Registry approval. Each course can transfer 3 credits. All GEW transfers together count for up to 6 free elective credits.'))+'</div>'+
      '<div class="gr-preview" data-preview aria-live="polite"></div><p class="gr-error" role="alert"></p><div class="gr-dialog-foot">'+(old?btn('deleteCourse',tr('移除记录')):'')+
      ('<button type="submit" class="primary">'+tr('保存课程')+'</button></div></form>'));
    d.dataset.courseEditor='';const f=d.querySelector('form'),fields=f.elements;
    d.addEventListener('close',()=>{
      if(document.querySelector('dialog[open]')||!mounting?.root.isConnected)return;
      if(recordBrowser?.isConnected){
        const entry=originControl&&recordBrowser.querySelector('[data-control="'+CSS.escape(originControl)+'"]');
        const target=entry||recordBrowser.querySelector('[data-record-return][aria-pressed="true"]');
        if(target){target.focus({preventScroll:true});return;}
      }
      if(opener?.isConnected && opener!==document.body){opener.focus({preventScroll:true});return;}
      const code=norm(fields.code.value);
      const target=codeOK(code)&&mounting.root.querySelector('[data-gr="course"][data-code="'+code+'"]');
      (target||mounting.root.querySelector('[data-ledger-search],[data-gr=course]'))?.focus({preventScroll:true});
    },{once:true});
    let lastCode=null,lastAllocated='',lastGroupKey='',transferEdited=false,gewEdited=false;
    function applyEntry(courses,entry){
      const code=entry.code,target=CEC_TRANSFERS[code],existing=courses[code];
      if(entry.where==='ge-review'){
        entry.where='core';entry.gePlan=existing.gePlan;
      }else if(entry.where==='core'&&[...courseCodes(s,code)].some(c=>/^GE[ABCD]\d/.test(c))){
        entry.gePlan=gePlan(s.p);
      }
      if(!fields.alsoGroup.disabled&&fields.alsoGroup.value){
        entry.recognition={where:entry.where==='major'?'minor':'major',key:recognitionKey(s),group:fields.alsoGroup.value};
      }else if(existing?.recognition&&existing.where===entry.where&&existing.recognition.key!==recognitionKey(s)){
        entry.recognition=existing.recognition;
      }
      if(target){
        const approved=transferEdited?fields.cecTransferApproved.checked:existing?.cecTransferApproved===true;
        if(fields.stage.value==='done')entry.cecTransferApproved=approved;
        if(transferEdited&&!fields.cecTransferApproved.checked&&courses[target]?.approved)
          courses[target]={...courses[target],approved:false};
      }
      if(/^GEW/.test(code)){
        entry.approved=gewEdited?fields.approved.checked:!!existing?.approved;
        const source=cecSourceForGew[code];
        if(source&&gewEdited&&!entry.approved&&courses[source]?.cecTransferApproved)
          courses[source]={...courses[source],cecTransferApproved:false};
      }
      courses[code]=entry;
    }
    function refresh(changed=false){
      const code=norm(fields.code.value),m=matching(s,code),existing=data.courses[code],source=cecSourceForGew[code];
      const elective=init.elective?.code===code?init.elective:null;
      const c=elective?{name:electiveName(elective),units:elective.units}:s.catalog.get(code)||{};
      if(code!==lastCode||changed){
        if(code!==lastCode){
          if(lastCode!==null){fields.cname.value=existing?recordName(s,existing):c.name||'';fields.units.value=existing?.units??c.units??'';fields.stage.value=existing?.status||'done';}
          transferEdited=false;gewEdited=false;
          fields.cecTransferApproved.checked=!!CEC_TRANSFERS[code]&&cecTransferApproved(data.courses,code);
          fields.approved.checked=!!existing?.approved||!!(source&&existing&&cecTransferApproved(data.courses,source));
        }
        if(!fields.cname.value&&c.name)fields.cname.value=c.name;
        if(fields.units.value==='')fields.units.value=source||CEC_TRANSFERS[code]?3:(c.units??'');
        fields.units.max=source?'3':'99';
        const pe=compulsoryPe(s,code);
        const fixed=isCecCode(code)?'cec':source?'free':pe?'core':'';
        const allocs=fixed?[fixed]:[...new Set([...m.map(x=>x.where),'free'])];
        const review=geReview(s,existing);
        if(review)allocs.push('ge-review');
        const previous=!fixed&&!review&&existing?.where&&!allocs.includes(existing.where)?existing.where:'';
        if(previous)allocs.push(previous);
        const medicine=m.some(x=>x.key==='clinical-med-ge')&&allocs.includes('major');
        const legacyCorePe=init.elective&&m.some(x=>x.where==='core'&&x.key==='pe');
        const requested=init.reallocate?'free':review?'ge-review':existing?.where||(legacyCorePe?'core':init.where==='free'?'free':medicine?'major':init.where)||'';
        const fallback=m.some(x=>x.unlistedGE)?(m.find(x=>!x.unlistedGE)?.where||'free'):allocs[0];
        const select=allocs.includes(requested)?requested:fallback;
        const labels={core:tr('大学核心／通识'),major:tr('主修'),minor:tr('辅修'),free:tr('自由选修／其他已认定学分'),cec:tr('国情教育（学分单列）'),'ge-review':text('待核对现主修的通识限制','Review GE eligibility for this major')};
        fields.allocation.innerHTML=allocs.map(k=>option(k,(labels[k]||k)+(k===previous?text(' · 此前方案',' · Previous scheme'):''),select)).join('');
        const notes=f.querySelector('[data-course-source]');
        const sourceUrl=elective?.node?'https://www.cuhk.edu.cn/'+text('zh-hans','en')+'/course/'+elective.node:
          Number.isInteger(elective?.ref)?window.CampusElectiveCatalogue?.references[elective.ref]:'';
        notes.innerHTML=link(sourceUrl,elective?.node?text('校方课程页','University course page'):text('培养方案原文','Programme requirements'));
        if(elective?.graduate)notes.innerHTML+=hint(text('此研究生课程列于部分本科培养方案。请按本人获批的选课及学分归属登记。',
          'This postgraduate course appears in selected undergraduate schemes. Record your approved enrolment and credit allocation.'));
        if(pe)notes.innerHTML+=hint(text('本届体育必修课归入大学核心，不计自由选修。','Compulsory PE for your cohort counts towards University Core only.'))+
          link('https://registry.cuhk.edu.cn/page/367',text('体育修读规则','PE study scheme'));
        else if((init.where==='free'||existing?.where==='free')&&(elective?.medical||/^MED\d/.test(code)))
          notes.innerHTML+=hint(code==='BIM2006'
            ?text('课程简介面向全校各年级本科生。具体开课安排请查看当期 SIS。','The course welcomes undergraduates from all years and schools. Check SIS for this term’s offering.')
            :text('医学院课程按科目开放，临床实习可能限定专业和先修条件。请按 SIS 实际修读及认定结果登记。',
              'Access varies by medical course. Clinical placements may require a specific major or prerequisites. Record the enrolment and allocation shown in SIS.'));
        notes.hidden=!notes.innerHTML;
        lastCode=code;
      }
      lastAllocated=fields.allocation.value;
      const groupMatches=m.filter(x=>x.where===lastAllocated&&!x.overlap),subgroup=f.querySelector('[data-subgroup]');
      const groupKey=code+'|'+lastAllocated;
      if(lastGroupKey!==groupKey){
        const primary=existing?.scheme===s.p[lastAllocated+'Scheme']?existing?.group:init.group;
        fields.subgroup.innerHTML=groupMatches.map(x=>option(x.key,x.name,primary)).join('');
        if(groupMatches.length>1&&!groupMatches.some(x=>x.key===primary))
          fields.subgroup.insertAdjacentHTML('afterbegin',('<option value="" selected>'+tr('请选择课程组')+'</option>'));
        const other=lastAllocated==='major'?'minor':'major';
        const choices=groupMatches.length&&['major','minor'].includes(lastAllocated)?m.filter(x=>x.where===other&&!x.overlap):[];
        const approved=existing?.where===lastAllocated&&existing.recognition?.key===recognitionKey(s)?existing.recognition.group:'';
        fields.alsoGroup.innerHTML=option('',text('未登记互认','No mutual recognition recorded'),approved)+choices.map(x=>option(x.key,x.name,approved)).join('');
        fields.alsoGroup.disabled=!choices.length;
        f.querySelector('[data-recognition]').hidden=!choices.length;
        lastGroupKey=groupKey;
      }
      subgroup.hidden=groupMatches.length<=1||!['major','minor'].includes(lastAllocated);
      fields.subgroup.required=!subgroup.hidden;
      f.querySelector('[data-gew]').hidden=!/^GEW/.test(code);
      const target=CEC_TRANSFERS[code];
      f.querySelector('[data-cec-transfer]').hidden=!target;
      fields.cecTransferApproved.disabled=!target||fields.stage.value!=='done';
      if(target)f.querySelector('[data-transfer-label]').textContent=text('教务处已批准转为 '+target+' 自由选修学分','The Registry approved my transfer to '+target+' for free elective credit');
      const preview=f.querySelector('[data-preview]');
      if(!codeOK(code)){preview.textContent=tr('输入完整课程代码后，可预览对应的培养要求。');return;}
      const ent={code,name:fields.cname.value.trim(),units:units(fields.units.value)??0,status:fields.stage.value,where:lastAllocated};
      const duplicate=recordFor(s,code);
      if(duplicate&&duplicate.code!==code){preview.textContent=code+tr(' 与 ')+duplicate.code+tr(' 是同一门双编号课程，已登记 ')+duplicate.code+tr('。请从“我的课程”编辑已有记录。');return;}
      const hypothetical={...data.courses};
      applyEntry(hypothetical,{...ent,status:ent.status==='exempt'?'exempt':'done',recognized:ent.units,group:fields.subgroup.value,scheme:s.p[lastAllocated+'Scheme']||''});
      const sum=creditTotal(Object.values(hypothetical)),goal=units(s.rule.totalCredits),delta=sum-creditTotal(Object.values(data.courses));
      let bullets=m.filter(x=>x.where===lastAllocated&&(x.overlap||subgroup.hidden||!fields.subgroup.value||x.key===fields.subgroup.value)).map(x=>x.name+(x.overlap?tr('（同一课程同时满足方向要求）'):x.required?tr('（明确列出的必修）'):tr('（可选范围或组合，按组核算）')));
      if(!bullets.length)bullets=[isCecCode(code)?tr('国情教育单列'):tr('作为其他课程记入个人账本，按 SIS 认定的毕业学分填写')];
      const basis=ent.status==='done'||ent.status==='exempt'?tr('本次登记后'):tr('按计划修毕后');
      preview.innerHTML=('<b>'+tr('这门课能补什么？')+'</b><ul>')+bullets.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'+
        '<p>'+basis+tr('：累计 ')+num(sum)+tr(' 学分（')+(delta>=0?'+':'')+num(delta)+tr('）')+(goal!=null?tr('，距总学分线还差 ')+num(Math.max(0,goal-sum))+tr(' 学分'):'')+(tr('。')+'</p>');
      if(isCecCode(code))preview.innerHTML+=hint(text('国情教育课程学分单列。只有获批的 CEC1000、CEC2000 转分可计入毕业学分。','CEC course credits are tracked separately. Only approved transfers of CEC1000 or CEC2000 count toward degree credits.'));
      if(m.some(x=>x.unlistedGE))preview.innerHTML+=hint(text('该课号未出现在本届收录的通识清单。若 SIS 已认定为该范围，可选择「大学核心／通识」。','This course is outside the public GE list for your cohort. Select Core / GE if SIS recognises it in this area.'));
      if(geReview(s,existing))preview.innerHTML+=hint(text('请按现主修的通识修读限制选择归属。符合要求可选「大学核心／通识」，受限科目可选「自由选修」。','Check your current major’s GE restrictions. Choose Core / GE for an eligible course, or Free elective for an excluded course.'))+link(s.rule.geSource,tr('通识教育修读规则'));
      for(const match of m.filter(x=>x.where===lastAllocated||x.key==='clinical-med-ge')){
        let before,after;
        if(match.where==='core'){
          const group=s.core.find(g=>g.id===match.key);if(!group)continue;
          before=groupStatus(s,group);after=groupStatus(s,group,hypothetical);
          if(before.target!=null)preview.innerHTML+=hint(group.name+tr('的学分缺口：')+num(Math.max(0,before.target-before.actual))+' → '+num(Math.max(0,after.target-after.actual))+tr(' 学分。'));
        }else if(['major','minor'].includes(match.where)&&(match.overlap||!fields.subgroup.value||fields.subgroup.value===match.key)){
          const group=s.scopes[match.where].scheme?.groups?.find(g=>g.id===match.key);if(!group)continue;
          before=programGroupStatus(s,match.where,group);after=programGroupStatus(s,match.where,group,hypothetical);
          if(before.min!=null)preview.innerHTML+=hint(group.label+tr('的学分缺口：')+num(Math.max(0,before.min-before.total))+' → '+num(Math.max(0,after.min-after.total))+tr(' 学分。'));
          if(before.count!=null)preview.innerHTML+=hint(group.label+tr('的课程门数缺口：')+Math.max(0,before.count-before.records.length)+' → '+Math.max(0,after.count-after.records.length)+tr(' 门。'));
          if(after.hasBundles)preview.innerHTML+=hint(after.bundleMet?tr('本次预览已凑齐一个允许的整组。'):tr('本次预览后仍需完成同一组内的其余课程。'));
        }
      }
      if(fields.stage.value==='exempt')preview.innerHTML+=hint(tr('豁免只用于修读条件，毕业总学分按实修或经认定转入的课程计。'));
      if(m.some(x=>x.key==='clinical-med-ge')&&lastAllocated==='major')preview.innerHTML+=hint(tr('此指定医学课程同时满足一项临床通识要求，毕业总学分只累计一次。'));
      else if(hypothetical[code].recognition?.key===recognitionKey(s))preview.innerHTML+=hint(text('主修及辅修分别记录获批课程组，毕业总学分累计一次。','The approved groups in both programmes receive credit. Degree credits count once.'));
      else if(m.some(x=>x.where!==lastAllocated))preview.innerHTML+=hint(text('这门课涉及多个修读要求，请对照获批的课程归属。','This course appears in multiple requirements. Check the approved allocation.'));
    }
    f.oninput=f.onchange=e=>{
      if(e.target===fields.cecTransferApproved)transferEdited=true;
      if(e.target===fields.approved)gewEdited=true;
      refresh();
    };
    refresh();
    function restoreDraft(state){
      fields.code.value=state.code;refresh();
      for(const k of ['units','stage','allocation'])fields[k].value=state[k];
      fields.approved.checked=state.approved;gewEdited=state.gewEdited;
      fields.cecTransferApproved.checked=state.cecTransferApproved;transferEdited=state.transferEdited;refresh();
      fields.subgroup.value=state.subgroup;
      fields.alsoGroup.value=state.alsoGroup||'';
      if(state.customName!==null)fields.cname.value=state.customName;
      refresh();
    }
    if(init.draft)restoreDraft(init.draft);
    d.refreshLanguage=()=>{
      const c=s.catalog.get(norm(fields.code.value));
      const values=Object.fromEntries(['code','units','stage','allocation','subgroup','alsoGroup'].map(k=>[k,fields[k].value]));
      values.approved=fields.approved.checked;values.gewEdited=gewEdited;
      values.cecTransferApproved=fields.cecTransferApproved.checked;values.transferEdited=transferEdited;
      const elective=init.elective?.code===norm(fields.code.value)?init.elective:null;
      values.customName=(elective?electiveName(elective):c?.name)===fields.cname.value?null:fields.cname.value;
      const focus=document.activeElement?.name;
      d.close();editCourse(effective(s.ds),{...init,code:old?.code||init.code,name:'',draft:values,recordBrowser,originControl});
      if(focus)document.querySelector('dialog.gr-modal[open] form')?.elements.namedItem(focus)?.focus();
    };
    f.onsubmit=e=>{
      e.preventDefault();const code=norm(fields.code.value),amt=units(fields.units.value),err=f.querySelector('.gr-error');
      if(!codeOK(code)||amt===null||amt<0||amt>Number(fields.units.max)){err.textContent=tr('请输入有效课程代码及学分。');return;}
      if(init.prefix&&!code.startsWith(norm(init.prefix))){err.textContent=tr('请选择 ')+init.prefix+tr(' 范围的课程代码。');return;}
      const item={code,name:fields.cname.value.trim(),units:amt,where:fields.allocation.value,group:fields.subgroup.value||'',scheme:s.p[fields.allocation.value+'Scheme']||'',status:fields.stage.value};
      const prior=data.courses[code];
      if(prior && prior.where===item.where && ['major','minor'].includes(item.where) &&
          !matching(s,code).some(m=>m.where===item.where)){
        item.group=prior.group||'';item.scheme=prior.scheme||'';
      }
      const catalogName=s.catalog.get(code);
      const elective=init.elective?.code===code?init.elective:prior?.electiveTitles;
      if(elective&&[elective.zh,elective.en].includes(item.name)){
        item.electiveTitles={zh:elective.zh,en:elective.en};
        item.name=elective.zh||elective.en;
      }else if(catalogName && item.name===catalogName.name)item.name=catalogName.sourceName||catalogName.name;
      item.aliases=[...courseCodes(s,code)].filter(c=>c!==code);
      if(item.status==='exempt')item.recognized=amt;
      try{persist(x=>{
        const duplicate=item.aliases.find(c=>x.courses[c]);
        if(duplicate)throw Error(code+tr(' 和 ')+duplicate+tr(' 属于同一门双编号课程，请编辑已登记的 ')+duplicate+tr('。'));
        applyEntry(x.courses,item);x.acknowledged={};
      });
        d.close();renderIfOpen();
        window.dispatchEvent(new CustomEvent('degree:course-saved',{detail:{code}}));
      }catch(ex){err.textContent=ex.message;}
    };
    const del=f.querySelector('[data-gr=deleteCourse]');
    if(del)del.onclick=()=>confirmRemoval(tr('移除 ')+old.code+tr(' 的修读记录？'),tr('移除记录'),del,()=>{
      try{
        persist(x=>{delete x.courses[old.code];x.acknowledged={};});
        d.close();renderIfOpen();
      }catch(ex){f.querySelector('.gr-error').textContent=ex.message;}
    });
  }
  async function matchesCourses(codes){
    if(!read().profile)return [];
    data=read();const ds=await datasets(),s=effective(ds),out=[];
    for(const code of new Set((codes||[]).map(norm))){
      if(!codeOK(code))continue;
      const record=recordFor(s,code);
      for(const m of matching(s,code)){
        if(m.unlistedGE)continue;
        if(satisfies(s,m.where,code,['major','minor'].includes(m.where)?m.key:''))continue;
        if(['major','minor'].includes(m.where)&&!m.required){const g=s.scopes[m.where].scheme?.groups?.find(g=>g.id===m.key);if(g){const score=programGroupStatus(s,m.where,g);if(score.hasTest&&score.complete)continue;}}
        if(m.where==='core'){
          const info=groupStatus(s,s.core.find(g=>g.id===m.key));
          if(info.completed||info.relevant.includes(record))continue;
        }
        if(m.where==='cec'&&code==='CEC2010'&&earned(data.courses.GEA2000))continue;
        out.push({code,label:m.required?tr('必修待核'):tr('选修候选'),reason:m.name+(record&&passed(record)?tr('；本课程已在其他项目登记，请核对归属。'):record?.status==='taking'?tr('；已标记在修。'):record?.status==='planned'?tr('；已列入计划。'):tr('。'))});
      }
    }
    return out;
  }
  async function copyGaps(s){
    const text=[s.p.nickname+tr(' · 选课缺口（')+s.p.year+tr(' 级）'),s.major?.name||'',...gapList(s)].filter(Boolean).join('\n');
    try {await navigator.clipboard.writeText(text);message(tr('选课缺口清单已复制。'));}
    catch {const d=dialog(tr('选课缺口清单'),('<textarea readonly rows="12" aria-label="'+tr('可复制的选课缺口')+'"></textarea>'));const el=d.querySelector('textarea');el.value=text;el.select();}
  }
  function renderIfOpen(){if(mounting?.ds && mounting.root.isConnected)draw(mounting.root,mounting.ds);}
  async function loadMount(root) {
    const session=mounting;
    try{const ds=await datasets();if(!root.isConnected||session!==mounting)return;
      mounting.ds=ds;root.onclick=e=>{
        const b=e.target.closest('[data-gr]');if(!b||!root.contains(b))return;
        const action=b.dataset.gr;
        if(action==='profile'){openProfile();return;}
        if(action==='electiveCatalogue'){if(!openingRecord)openingRecord=requestRecord(null,'free',true).finally(()=>{openingRecord=null;});return;}
        if(action==='firstCourse'){record();return;}
        if(action==='tab'){go(b.dataset.tab);return;}
        if(!data.profile)return;
        if(action==='ledgerStage'||action==='ledgerReset'){
          const view=courseFilters[tab];
          if(action==='ledgerStage')view.stage=b.dataset.ledgerStage;
          else {view.stage='all';view.query='';root.querySelector('[data-ledger-search]').value='';}
          for(const el of root.querySelectorAll('[data-ledger-stage]'))el.setAttribute('aria-pressed',String(el.dataset.ledgerStage===view.stage));
          root.querySelector('[data-ledger-results]').innerHTML=ledgerResults(mounting.scheme,snapshot.courses);
          if(action==='ledgerReset')root.querySelector('[data-ledger-search]').focus();
          return;
        }
        const s=effective(ds);
        if(action==='selectFree'){selectFree(s);return;}
        if(action==='course')editCourse(s,{code:b.dataset.code,name:b.dataset.name,units:b.dataset.units,where:b.dataset.where,prefix:b.dataset.prefix,group:b.dataset.groupId});
        else if(action==='lectureAdd'||action==='lectureEdit')recordLecture(b.dataset.id,s);
        else if(action==='lectureRemove'){
          const old=data.lectures[b.dataset.id];
          if(old)confirmRemoval(tr('撤销这场讲座的打卡记录？'),tr('撤销'),b,()=>{
            try{updateLecture({...old,completed:false});}catch(ex){notifyError(ex);}
          },()=>root.querySelector('[data-gr=lectureAdd]'));
        }
        else if(action==='copy')copyGaps(s);
      };
      root.oninput=e=>{
        if(e.target.matches('[data-ledger-search]')){
          courseFilters[tab].query=e.target.value;
          root.querySelector('[data-ledger-results]').innerHTML=ledgerResults(mounting.scheme,snapshot.courses);
        }
      };
      root.onchange=e=>{
        if(e.target.matches('[data-gr-filter]')){filter=e.target.value;draw(root,ds);}
        if(e.target.matches('[data-ack]')){const s=effective(ds),key=auditKey(s,e.target.dataset.ack);persist(x=>{x.acknowledged[key]=e.target.checked;});draw(root,ds);}
      };
      draw(root,ds);
    }catch(e){if(!root.isConnected||session!==mounting)return;root.replaceChildren();const wrap=document.createElement('p');wrap.textContent=e.message;const retry=document.createElement('button');retry.textContent=tr('重新载入');retry.onclick=()=>loadMount(root);root.append(wrap,retry);}
  }
  function mount(root){
    mounting={root,ds:null};
    root.innerHTML=('<p class="muted">'+tr('正在读取培养方案…')+'</p>');loadMount(root);
    return ()=>{if(mounting?.root===root)mounting=null;root.onclick=null;root.onchange=null;root.oninput=null;};
  }
  addEventListener('campus:language-change',()=>{renderIfOpen();document.querySelector('dialog.gr-modal[open]')?.refreshLanguage?.();});
  addEventListener('storage',e=>{if(e.key===KEY||!e.key){data=read();renderIfOpen();}});
  function go(section){
    if(section===tab||!Object.hasOwn(tabLabels(),section))return;
    mounting?.root.dispatchEvent(new CustomEvent('degree:section-leave',{detail:{from:tab,to:section}}));
    tab=section;
    renderIfOpen();
  }
  function showLedger(stage='all',query=''){
    const newStage=Object.hasOwn(stages(),stage)?stage:'all',newQuery=String(query||'').slice(0,160);
    const view=courseFilters.ledger,changed=view.stage!==newStage||view.query!==newQuery;
    view.stage=newStage;view.query=newQuery;
    if(tab!=='ledger')go('ledger');
    else if(changed)renderIfOpen();
  }
  function openCec(){go('cec');}
  async function requestRecord(code,where='',fromCatalogue=false){
    try{
      if(!read().profile && !await openProfile())return false;
      const ds=await datasets();data=read();
      if(!data.profile)return false;
      const editor=document.querySelector('dialog[data-course-editor][open]');
      if(editor){editor.focus();return false;}
      const s=effective(ds);
      if(code){
        const existing=recordFor(s,code);
        if(!existing){message(text('这条课程记录已移除。','This course record was removed.'));return false;}
        editCourse(s,{code:existing.code});
      }else if(fromCatalogue)browseElectives(s);
      else editCourse(s,{where});
      return true;
    }catch(e){notifyError(e);return false;}
  }
  function record(where){
    const target=where==='free'||tab==='free'?'free':'';
    if(!openingRecord)openingRecord=requestRecord(null,target).finally(()=>{openingRecord=null;});
    return openingRecord;
  }
  function openRecord(code){
    return codeOK(norm(code))?requestRecord(norm(code)):Promise.resolve(false);
  }
  async function openCourse(raw){
    const code=norm(raw);
    if(!codeOK(code))return;
    try{
      const ds=await datasets();data=read();
      if(!data.profile)return;
      const s=effective(ds),existing=recordFor(s,code);
      editCourse(s,{code:existing?.code||code,stage:'planned'});
    }catch(e){notifyError(e);}
  }
  window.CampusGraduation={mount,go,showLedger,record,openRecord,getState,degreeUnitsFor,ensureProfile,openProfile,openCec,openCourse,matchesCourses,updateLecture,migrateLectures,isLectureComplete,getProfile:()=>read().profile};
})();
