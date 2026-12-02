(() => {
  'use strict';

  const t=(zh,en)=>window.CampusI18n.t(zh,en);
  const format=n=>new Intl.NumberFormat(window.CampusI18n.lang,{maximumFractionDigits:2}).format(n);
  const number=n=>Number.isFinite(n)?format(n):'—';

  function mount(host,actions,{sectionLink}={}){
    const board=document.createElement('section');
    board.className='shaw-degree';
    board.setAttribute('aria-labelledby','shaw-degree-title');
    board.innerHTML=`
      <div class="sd-intro">
        <div class="sd-college"><i aria-hidden="true"></i><span></span></div>
        <h1 id="shaw-degree-title"></h1>
        <p class="sd-person"></p>
        <div class="sd-actions">
          <button type="button" class="sd-record"><span aria-hidden="true">＋</span><strong></strong></button>
          <button type="button" class="sd-cloud"><span class="sd-cloud-label"></span></button>
        </div>
      </div>
      <div class="sd-postcard" data-side="photo">
        <div class="sd-photo-face" id="shaw-photo-face">
          <div class="sd-photo"></div>
          <span class="sd-fofo-stamp" aria-hidden="true"><img alt="" src="shaw-fofo-graduation.webp" width="512" height="512"></span>
        </div>
        <div class="sd-credit-face" id="shaw-credit-face" hidden>
          <div class="sd-credit-label"></div>
          <p class="sd-credit-number"><strong></strong><span></span></p>
          <progress hidden></progress><p class="sd-credit-note"></p>
        </div>
        <button type="button" class="sd-flip" aria-controls="shaw-credit-face" aria-expanded="false">
          <span class="sd-flip-legend"></span><span class="sd-flip-label" data-shaw-cloud-face></span>
        </button>
      </div>`;
    host.append(board);
    const el=selector=>board.querySelector(selector);
    const photo=el('.sd-photo-face'), back=el('.sd-credit-face'), flip=el('.sd-flip');
    const postbox=window.ShawPostbox.mount(board,sectionLink);
    const coverCleanup=window.ShawCover.mount(photo,postbox.setCover);
    let state=actions.getState(),flipped=false;
    const primary=el('.sd-record'),cloud=el('.sd-cloud');
    primary.addEventListener('click',()=>state.profile?actions.record():actions.profile());
    cloud.addEventListener('click',()=>actions.go('ledger'));
    function update(next){
      state=next;
      postbox.update();
      const profile=state.profile,earned=profile?state.earned:null,goal=profile?state.goal:null;
      el('.sd-college span').textContent=t('逸夫书院','Shaw College');
      el('#shaw-degree-title').textContent=t('我的修课手记','My course journal');
      const personal=profile?[profile.nickname, profile.year?t(profile.year+' 级',profile.year+' intake'):''].filter(Boolean).join(' · '):'';
      el('.sd-person').textContent=personal||t('按你的专业方案，登记课程并核对毕业学分。','Record courses and check credits against your programme.');
      primary.querySelector('strong').textContent=profile?t('登记课程','Record a course'):t('填写学习档案','Set up my profile');
      cloud.querySelector('.sd-cloud-label').textContent=t('查看课程账本','Open my ledger');
      el('.sd-credit-label').textContent=t('已获毕业学分','Credits earned');
      el('.sd-credit-number strong').textContent=number(earned);
      el('.sd-credit-number span').textContent=Number.isFinite(goal)&&goal>0?t(' / '+number(goal)+' 学分',' / '+number(goal)+' credits'):'';
      const bar=back.querySelector('progress');
      const known=Number.isFinite(goal)&&goal>0&&Number.isFinite(earned);
      bar.hidden=!known;
      bar.setAttribute('aria-label',t('毕业学分进度','Degree credit progress'));
      if(known){bar.max=goal;bar.value=Math.min(goal,Math.max(0,earned));}
      el('.sd-credit-note').textContent=!profile?t('建立学习档案后可在这里核对学分。','Set up your profile to check credits here.'):
        known?t('距离目标还差 '+number(Math.max(0,goal-earned))+' 学分','Remaining to target: '+number(Math.max(0,goal-earned))+' credits'):
        t('学分目标请按专业方案核对。','Check the credit target in your programme handbook.');
      el('.sd-flip-legend').textContent=flipped?t('毕业学分','Degree credits'):t('FOFO 学分明信片','FOFO’s credit postcard');
      el('.sd-flip-label').textContent=flipped?t('翻回封面','Show photo'):t('翻看学分','Check credits');
      flip.setAttribute('aria-label',flipped?t('FOFO 学分明信片，翻回封面','FOFO’s credit postcard, show photo'):t('翻开 FOFO 明信片查看学分','Turn FOFO’s postcard to check credits'));
    }
    flip.addEventListener('click',()=>{
      flipped=!flipped;
      photo.hidden=flipped;back.hidden=!flipped;
      el('.sd-postcard').dataset.side=flipped?'credits':'photo';
      flip.setAttribute('aria-expanded',String(flipped));
      update(state);
    });
    update(state);
    return {update,destroy(){postbox.destroy();coverCleanup();board.remove();}};
  }

  window.DegreeShaw={mount};
})();
