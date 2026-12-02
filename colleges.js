(() => {
  'use strict';
  const all = [
    {id:'shaw', zh:'逸夫书院', en:'Shaw College', motif:['FOFO 学分明信片','FOFO’s credit postcard'], source:'https://shaw.cuhk.edu.cn/event/1178'},
    {id:'diligentia', zh:'学勤书院', en:'Diligentia College', motif:['学勤修读护照','Course passport'], source:'https://diligentia.cuhk.edu.cn/node/327', sourceEn:'https://diligentia.cuhk.edu.cn/en/node/327'},
    {id:'muse', zh:'思廷书院', en:'Muse College', motif:['学途星座','My degree constellation'], source:'https://muse.cuhk.edu.cn/article/647'},
    {id:'harmonia', zh:'祥波书院', en:'Harmonia College', motif:['远翔学分志','Flight logbook'], source:'https://harmonia.cuhk.edu.cn/page/253', sourceEn:'https://harmonia.cuhk.edu.cn/en/page/253'},
    {id:'ling', zh:'道扬书院', en:'Ling College', motif:['白泽引路','Bai Ze’s Course Atlas'], source:'https://ling.cuhk.edu.cn/', sourceEn:'https://ling.cuhk.edu.cn/en'},
    {id:'minerva', zh:'厚含书院', en:'Minerva College', motif:['修读经纬','Course Weave']},
    {id:'duan', zh:'永平书院', en:'Duan Family College', motif:['春山修读卷','My spring scroll'], source:'https://duanfamily.cuhk.edu.cn/page/172'},
    {id:'eighth', zh:'第八书院', en:'Eighth College', motif:['学分总谱','Credits in Concert'], source:'https://music.cuhk.edu.cn/article/1133'}
  ];
  const KEY='campusdesk.college-theme.v1';
  const byId=new Map(all.map(c=>[c.id,c]));
  const english=()=>window.CampusI18n?.lang==='en';
  const t=(zh,en)=>english()?en:zh;
  let affiliation='', dialog=null, override=readPreference();
  const requested=new URL(location.href).searchParams.get('theme');
  let preview=byId.has(requested)?requested:'';
  function readPreference() {
    try {const id=localStorage.getItem(KEY);return byId.has(id)?id:'';}
    catch {return '';}
  }
  function label(id) {
    const college=byId.get(id);
    return college?(english()?college.en:college.zh):'';
  }
  function activeId() { return preview||override||affiliation; }
  function element(tag,className,content) {
    const el=document.createElement(tag);
    if(className)el.className=className;
    if(content!==undefined)el.textContent=content;
    return el;
  }
  // Each piece of artwork is decorative. The adjacent localized name identifies the theme.
  function poster(id) {
    const art=element('span','college-poster');
    art.dataset.college=id||'campus';
    art.setAttribute('aria-hidden','true');
    if(id==='minerva'){
      art.append(window.MinervaLetters.createSign());
      return art;
    }
    if(['harmonia','diligentia'].includes(id))return art;
    const picture=element('span','college-picture');
    if(['shaw','muse','ling'].includes(id)){
      const image=element('img','college-mascot');
      image.alt='';
      const covers={shaw:'shaw-fofo-hello.webp',muse:'muse-constellation-cover.webp',ling:'ling-baize-roar.webp'};
      image.src=covers[id]||'college-'+id+'.webp';
      picture.append(image);
    } else {
      for(let i=0;i<4;i++)picture.append(element('i'));
    }
    art.append(picture);
    return art;
  }
  function paintIdentity(focusCover=false) {
    const id=activeId()||'campus';
    if(document.documentElement.dataset.college===id)return;
    document.documentElement.dataset.college=id;
    window.dispatchEvent(new CustomEvent('campus:theme-change',{detail:{focusCover}}));
  }
  function applyProfile(id) {
    const next=byId.has(id)?id:'';
    if(affiliation===next)return;
    affiliation=next;paintIdentity();syncDialog();
  }
  function savePreference(id, closePicker=true, focusCover=false) {
    if(preview){
      const url=new URL(location.href);url.searchParams.delete('theme');history.replaceState(history.state,'',url);preview='';
    }
    override=byId.has(id)?id:'';
    let saved=true;
    try{if(override)localStorage.setItem(KEY,override);else localStorage.removeItem(KEY);}
    catch{saved=false;}
    if(closePicker)dialog.close();
    paintIdentity(focusCover);
    if(!closePicker)syncDialog();
    if(!saved){
      const notice=t('此浏览器仅能在本页保留主题。','This browser can keep the theme only while this page is open.');
      if(closePicker)window.dispatchEvent(new CustomEvent('campus:notice',{detail:notice}));
      else dialog.querySelector('.college-source-status').textContent=notice;
    }
  }
  function syncDialog() {
    if(!dialog)return;
    const id=activeId();
    const follow=dialog.querySelector('[data-follow-college]');
    follow.checked=!override&&!preview;
    dialog.querySelector('.college-follow-name').textContent=affiliation?label(affiliation):t('学习档案中尚未选择书院','No college selected in your profile');
    for(const tile of dialog.querySelectorAll('[data-theme-choice]')){
      tile.setAttribute('aria-pressed',String(tile.dataset.themeChoice===id));
    }
    const info=dialog.querySelector('.college-source-status');
    info.replaceChildren();
    const college=byId.get(id);
    if(college?.source){
      const source=element('a','',t(label(id)+' · 设计参考',label(id)+' · Design reference'));
      source.href=(english()&&college.sourceEn)||college.source;source.target='_blank';source.rel='noopener noreferrer';
      info.append(source);
    }else if(!college)info.textContent=t('选择任意书院可立即预览。','Select a college to see its theme.');
  }
  function populate() {
    const top=element('div','college-sheet-head');
    const title=element('h2','',t('书院主题','College themes'));title.id='college-dialog-title';
    const close=element('button','college-close','×');close.type='button';
    close.setAttribute('aria-label',t('关闭主题选择','Close theme picker'));close.onclick=()=>dialog.close();
    top.append(title,close);
    const opts=element('div','college-choices');opts.setAttribute('role','group');opts.setAttribute('aria-label',title.textContent);
    for(const item of all){
      const tile=element('button','college-choice');tile.type='button';tile.dataset.themeChoice=item.id;
      tile.dataset.college=item.id;
      const desc=element('span','college-choice-caption');
      desc.append(element('b','',label(item.id)),element('small','',item.motif[english()?1:0]));
      const tick=element('span','college-check','✓');tick.setAttribute('aria-hidden','true');
      tile.append(poster(item.id),desc,tick);tile.onclick=event=>savePreference(item.id,true,event.detail===0);
      opts.append(tile);
    }
    const follow=element('label','college-follow');
    const box=element('input');box.type='checkbox';box.dataset.followCollege='';
    box.onchange=()=>{if(box.checked)savePreference('',true,box.matches(':focus-visible'));else if(activeId())savePreference(activeId(),false);else{box.checked=true;opts.querySelector('button').focus();}};
    const followText=element('span');
    followText.append(element('b','',t('跟随所属书院','Use my college’s theme')),element('small','college-follow-name'));
    follow.append(box,followText);
    const status=element('p','college-source-status');status.setAttribute('aria-live','polite');
    dialog.replaceChildren(top,opts,follow,status);syncDialog();
  }
  function open() {
    if(dialog?.open)return;
    dialog=element('dialog','college-sheet');
    dialog.setAttribute('aria-labelledby','college-dialog-title');
    dialog.setAttribute('data-i18n-skip','');
    document.body.append(dialog);
    dialog.addEventListener('close',({currentTarget:closed})=>{
      closed.remove();
      if(dialog===closed)dialog=null;
    },{once:true});
    dialog.addEventListener('click',e=>{if(e.target===dialog){
      const b=dialog.getBoundingClientRect();
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
    }});
    populate();dialog.showModal();
    const current=dialog.querySelector('[aria-pressed="true"]')||dialog.querySelector('.college-choice');
    current.focus({preventScroll:true});
  }
  const button=document.getElementById('appearance-button');
  if(button){button.setAttribute('aria-haspopup','dialog');button.addEventListener('click',open);}
  paintIdentity();
  window.addEventListener('campus:language-change',()=>{
    paintIdentity();if(dialog){
      const current=document.activeElement?.dataset.themeChoice;
      populate();if(current)dialog.querySelector('[data-theme-choice="'+current+'"]').focus({preventScroll:true});
    }
  });
  window.addEventListener('storage',e=>{if(e.key===KEY||e.key===null){override=readPreference();paintIdentity();syncDialog();}});
  window.CampusColleges={all,open,applyProfile,label};
})();
