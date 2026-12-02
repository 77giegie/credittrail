(() => {
  'use strict';
  const t=(zh,en)=>window.CampusI18n.t(zh,en);
  const chapters=[
    ['ledger','课程账本','Course ledger'],['core','大学核心','University core'],
    ['major','主修要求','Major'],['minor','辅修要求','Minor'],
    ['free','自由选修','Free electives'],['cec','国情教育','Civic education']
  ];
  // Keep the entire last frame, including the two spindles. The painting inside
  // that frame is the registration point for the painting on the reading page.
  function captureRoll(front,paper){
    const source=front.querySelector('.dsm-canvas'),box=source.getBoundingClientRect();
    if(!box.width||!box.height)return null;
    const image=document.createElement('canvas');
    image.width=source.width;
    image.height=source.height;
    const ctx=image.getContext('2d');
    if(!ctx)return null;
    ctx.drawImage(source,0,0);
    return {image,box,paper};
  }

  function movePage(main,section,roll,closing,onLanded,coverScroll=window.scrollY){
    const view=section.querySelector('.ds-view').getBoundingClientRect();
    const landscape=section.querySelector('.ds-panorama');
    const painting=landscape.getBoundingClientRect();
    const panorama=painting.width&&painting.height?painting:view;
    const left=Math.max(view.left,panorama.left),top=Math.max(view.top,panorama.top);
    const w=Math.min(view.right,panorama.right)-left,h=Math.min(view.bottom,panorama.bottom)-top;
    if(w<=0||h<=0)return null;

    const {image,box,paper}=roll;
    const sx=w/paper.width,sy=h/paper.height;
    const dx=left-paper.left+(box.left-paper.left)*(sx-1);
    const dy=top-paper.top+(box.top-paper.top)*(sy-1);
    const flight=document.createElement('div'),edge=document.createElement('div');
    flight.className='ds-roll-flight';edge.className='ds-paper-edge';
    flight.setAttribute('aria-hidden','true');edge.setAttribute('aria-hidden','true');
    flight.inert=true;edge.inert=true;
    Object.assign(image.style,{left:box.left+'px',top:box.top+'px',width:box.width+'px',height:box.height+'px'});
    flight.append(image);
    // The model shows the whole landscape, while the live banner crops it to
    // the screen and selected chapter. Match that crop before the seam crosses it.
    const crop=document.createElement('div');
    if(painting.width&&painting.height){
      crop.className='ds-matched-paint';
      Object.assign(crop.style,{left:paper.left+'px',top:paper.top+'px',width:w+'px',height:h+'px'});
      const face=document.createElement('div');
      Object.assign(face.style,{left:(painting.left-left)+'px',top:(painting.top-top)+'px',
        width:painting.width+'px',height:painting.height+'px',background:getComputedStyle(landscape).background});
      crop.append(face);flight.append(crop);
    }
    main.before(flight);
    main.append(edge);
    main.setAttribute('data-duan-arriving','');

    const bounds=main.getBoundingClientRect();
    const flightWidth=flight.getBoundingClientRect().width;
    const readingScroll=window.scrollY;
    edge.style.top=Math.max(0,-bounds.top)+'px';
    let origin=closing?1:0,position=origin,startTime=performance.now(),frame=0;
    function ease(value){
      const v=Math.max(0,Math.min(1,value));
      return v*v*(3-2*v);
    }
    // Commit the same boundary to both layers, including the live page's hit
    // region. A compositor-only clip can leave newly exposed controls unhittable.
    function draw(now){
      const elapsed=Math.max(0,now-startTime);
      const time=closing?Math.max(0,origin-elapsed/900):Math.min(1,origin+elapsed/1080);
      position=time;
      // The closed cover is shorter than the ledger. Ease any necessary viewport
      // adjustment into the wipe, keeping the replica aligned with the live banner.
      let cameraY=0;
      if(closing&&coverScroll!==readingScroll){
        window.scrollTo({top:readingScroll+(coverScroll-readingScroll)*ease(1-time),behavior:'instant'});
        cameraY=readingScroll-window.scrollY;
        edge.style.top=Math.max(0,-bounds.top-cameraY)+'px';
      }
      const registration=ease(time/.37);
      const x=bounds.width*(1-ease((time-.12)/.88));
      image.style.transform='translate('+dx*registration+'px,'+(dy+cameraY)*registration+'px) scale('+
        (1+(sx-1)*registration)+','+(1+(sy-1)*registration)+')';
      if(crop.parentNode){
        crop.style.transform='translate('+(left-paper.left)*registration+'px,'+(top-paper.top+cameraY)*registration+
          'px) scale('+(registration+(1-registration)/sx)+','+(registration+(1-registration)/sy)+')';
        crop.style.opacity=String(registration);
      }
      main.style.clipPath='inset(-12px 0px -12px '+x+'px)';
      flight.style.clipPath='inset(0 '+Math.max(0,flightWidth-bounds.left-x-1)+'px 0 0)';
      edge.style.transform='translateX('+x+'px)';
      edge.style.opacity=String(.85*ease((time-.12)/.1)*(1-ease((time-.8)/.2)));
      if((closing&&time===0)||(!closing&&time===1)){onLanded();return;}
      frame=requestAnimationFrame(draw);
    }
    draw(startTime);
    return {
      turnBack(onRolled){
        closing=true;onLanded=onRolled;origin=position;startTime=performance.now();
      },
      stop(){
        cancelAnimationFrame(frame);
        flight.remove();edge.remove();
        main.style.removeProperty('clip-path');
        main.removeAttribute('data-duan-arriving');
      }
    };
  }

  function mount(host,actions){
    if (!document.getElementById('duan-typography')) {
      const type=document.createElement('link');
      type.id='duan-typography';
      type.rel='stylesheet';
      type.href='duan-typography.css';
      document.head.append(type);
    }
    const front=document.createElement('section');
    front.className='ds-frontispiece';
    const section=document.createElement('section');
    section.className='duan-scroll';section.setAttribute('aria-labelledby','duan-scroll-title');
    section.id='duan-reading';section.hidden=true;
    section.innerHTML=`
      <div class="ds-view">
        <div class="ds-panorama" aria-hidden="true"></div>
        <div class="ds-caption">
          <p class="ds-college"></p>
          <h1 id="duan-scroll-title"></h1>
          <p class="ds-motto"></p>
        </div>
        <button type="button" class="ds-reroll"><i aria-hidden="true"></i><span></span></button>
      </div>
      <div class="ds-mount"><div class="ds-tabs" role="tablist"></div></div>`;
    const list=section.querySelector('.ds-tabs'),heading=section.querySelector('h1');
    const college=section.querySelector('.ds-college'),motto=section.querySelector('.ds-motto');
    const compact=window.matchMedia('(max-width:720px)');
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const main=host.closest('main'),abort=new AbortController();
    const reroll=section.querySelector('.ds-reroll');
    let active=-1,hasPanel=false,phase='rolled',arrival=null;
    host.append(front,section);
    main.setAttribute('data-duan-rolled','');
    const model=window.DuanScrollModel.mount(front,openScroll);
    const brush=window.DuanBrush.mount(section);
    const opener=front.querySelector('.dsm-open');
    opener.setAttribute('aria-controls',section.id);
    opener.setAttribute('aria-expanded','false');
    reroll.setAttribute('aria-controls',section.id);
    reroll.setAttribute('aria-expanded','true');
    const buttons=chapters.map(([tab])=>{
      const b=document.createElement('button');b.type='button';b.className='ds-tab';
      b.id='duan-tab-'+tab;b.dataset.tab=tab;
      b.setAttribute('role','tab');b.setAttribute('aria-controls','degree-section-panel');
      const seal=document.createElement('i');seal.className='ds-seal';seal.setAttribute('aria-hidden','true');
      const text=document.createElement('span');text.className='ds-label';
      b.append(text,seal);
      b.addEventListener('click',()=>actions.go(tab));
      list.append(b);return b;
    });
    function stopArrival(){
      arrival?.stop();
      arrival=null;
    }
    function startReading(paper,fromFront){
      if(phase==='reading'||phase==='disposed')return;
      phase='reading';
      const returnFocus=fromFront&&(front.contains(document.activeElement)||document.activeElement===document.body);
      const animated=fromFront&&paper?.width&&paper.height&&!document.hidden&&!reduced.matches;
      const roll=animated?captureRoll(front,paper):null;
      opener.setAttribute('aria-expanded','true');
      front.hidden=true;section.hidden=false;
      main.removeAttribute('data-duan-rolled');

      function land(){
        stopArrival();
        if(returnFocus&&(front.contains(document.activeElement)||document.activeElement===document.body)&&!document.querySelector('dialog[open]')){
          buttons[active].focus({preventScroll:true});
        }
        if(fromFront&&!document.hidden)brush.chapter(buttons[active]);
      }
      if(roll)arrival=movePage(main,section,roll,false,land);
      if(!arrival)land();
    }
    function openScroll(){
      if(phase!=='rolled')return;
      phase='opening';
      model.reveal(paper=>{if(phase==='opening')startReading(paper,true);});
    }
    function bypassFront(){
      if(phase==='reading'){stopArrival();return;}
      stopArrival();
      main.inert=false;
      model.reset();startReading(null,false);
    }
    function showCover(){
      main.setAttribute('data-duan-rolled','');
      section.hidden=true;front.hidden=false;
      opener.setAttribute('aria-expanded','false');
    }
    function finishRoll(){
      stopArrival();phase='rolled';
      showCover();model.reset();
      main.inert=false;
      if(!document.hidden&&!document.querySelector('dialog[open]')&&
        (document.activeElement===document.body||main.contains(document.activeElement))){
        opener.focus({preventScroll:true});
      }
    }
    function windSilk(){
      stopArrival();showCover();
      model.reroll(finishRoll);
    }
    reroll.addEventListener('click',()=>{
      if(phase!=='reading')return;
      phase='closing';brush.cancel();main.inert=true;
      if(reduced.matches||document.hidden){finishRoll();return;}
      if(arrival){arrival.turnBack(windSilk);return;}

      // Lay out the actual cover momentarily so its painted aperture includes
      // the current font, viewport and final scroll position. No frame is shown.
      const x=window.scrollX,y=window.scrollY;
      showCover();
      const paper=model.openFrame();
      const coverScroll=window.scrollY;
      const roll=paper?.width&&paper.height?captureRoll(front,paper):null;
      if(!roll){finishRoll();return;}
      main.removeAttribute('data-duan-rolled');
      front.hidden=true;section.hidden=false;
      window.scrollTo({left:x,top:y,behavior:'instant'});
      arrival=movePage(main,section,roll,true,windSilk,coverScroll);
      if(!arrival)windSilk();
    });
    document.addEventListener('click',event=>{
      if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      if(event.target.closest?.('#skip-ledger,.degree-brand'))bypassFront();
    },{capture:true,signal:abort.signal});
    window.addEventListener('degree:course-saved',event=>{
      if(!event.detail?.code)return;
      bypassFront();stopArrival();brush.saved(event.detail.code);
    },{signal:abort.signal});
    function settleReading(){
      if(phase==='closing'){finishRoll();return;}
      if(!arrival)return;
      stopArrival();
      if(document.activeElement===document.body&&!document.hidden&&!document.querySelector('dialog[open]')){
        buttons[active].focus({preventScroll:true});
      }
    }
    document.addEventListener('keydown',event=>{
      if(event.key==='Tab'||event.key==='Escape'||event.key.startsWith('Arrow'))settleReading();
    },{capture:true,signal:abort.signal});
    main.addEventListener('focusin',event=>{
      if(phase==='reading'&&event.target!==reroll)stopArrival();
    },{signal:abort.signal});
    window.addEventListener('resize',settleReading,{signal:abort.signal});
    window.addEventListener('scroll',()=>{if(phase==='reading')stopArrival();},{passive:true,signal:abort.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)settleReading();},{signal:abort.signal});
    reduced.addEventListener('change',()=>{if(reduced.matches)settleReading();},{signal:abort.signal});
    function rove(index){
      buttons.forEach((button,i)=>{button.tabIndex=index===i?0:-1;});
    }
    list.addEventListener('focusin',event=>{
      const index=buttons.indexOf(event.target);
      if(index>=0)rove(index);
    });
    list.addEventListener('focusout',event=>{
      if(!list.contains(event.relatedTarget))rove(active);
    });
    list.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return;
      const index=buttons.indexOf(event.target);if(index===-1)return;
      const row=compact.matches?3:1;
      const destination={
        ArrowLeft:index-1,ArrowRight:index+1,ArrowUp:index-row,ArrowDown:index+row,
        Home:0,End:buttons.length-1
      }[event.key];
      if(destination===undefined)return;
      event.preventDefault();
      buttons[(destination+buttons.length)%buttons.length].focus({preventScroll:true});
    });
    function update(state){
      state=state||actions.getState();
      const next=Math.max(0,chapters.findIndex(chapter=>chapter[0]===state.tab));
      const panelReady=Boolean(document.getElementById('degree-section-panel'));
      const writeChapter=phase==='reading'&&active!==-1&&next!==active;
      if(active!==next){
        if(active!==-1&&hasPanel&&panelReady)section.dataset.unrolled='';
        active=next;
        section.dataset.chapter=chapters[active][0];
        // Open at the campus end of the painting, then read the handscroll from right to left.
        const remaining=(chapters.length-1-active)/(chapters.length-1);
        section.style.setProperty('--ds-position',String(remaining));
      }
      hasPanel=panelReady;
      college.textContent=t('永平书院','Duan Family College');
      heading.textContent=t('春山修读卷','My spring scroll');
      motto.textContent=t('敬天爱人、自识求真','Revere Heaven, Love People, Know Thyself, Seek Truth.');
      reroll.querySelector('span').textContent=t('收卷','Roll up');
      reroll.setAttribute('aria-label',t('收起春山修读卷','Roll up the spring scroll'));
      model.update();
      list.setAttribute('aria-label',t('修读手卷分区','Degree scroll chapters'));
      list.setAttribute('aria-description',t('用方向键浏览，按回车或空格选定分区。','Use the arrow keys to browse. Press Enter or Space to select a chapter.'));
      buttons.forEach((button,i)=>{
        button.querySelector('.ds-label').textContent=t(chapters[i][1],chapters[i][2]);
        button.setAttribute('aria-selected',String(i===active));
      });
      const focused=buttons.indexOf(document.activeElement);
      rove(focused===-1?active:focused);
      if(writeChapter){stopArrival();brush.chapter(buttons[active]);}
    }
    update(actions.getState());
    return {update,destroy(){
      phase='disposed';abort.abort();stopArrival();brush.destroy();model.destroy();
      main.inert=false;main.removeAttribute('data-duan-rolled');front.remove();section.remove();
    }};
  }
  window.DegreeDuan={mount};
})();
