(() => {
  'use strict';

  // Each flyer uses the dimensions of the postcard in the box. The first four
  // projected corners come straight from the model, including its perspective.
  const width = 342, height = 194;
  const clamp = v => Math.min(1, Math.max(0, v));
  const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  function place(card, corners) {
    const [a,b,c,d] = corners;
    const ux=b.x-c.x, uy=b.y-c.y, vx=d.x-c.x, vy=d.y-c.y;
    const kx=a.x-b.x+c.x-d.x, ky=a.y-b.y+c.y-d.y;
    const det=ux*vy-vx*uy;
    const g=Math.abs(det)>0.001?(kx*vy-vx*ky)/det:0;
    const h=Math.abs(det)>0.001?(ux*ky-kx*uy)/det:0;
    const matrix=[
      (b.x*(1+g)-a.x)/width,(b.y*(1+g)-a.y)/width,0,g/width,
      (d.x*(1+h)-a.x)/height,(d.y*(1+h)-a.y)/height,0,h/height,
      0,0,1,0,a.x,a.y,0,1
    ];
    card.style.transform='matrix3d('+matrix.join(',')+')';
  }

  function cornersAt(x,y,w,h,roll,pitch,yaw) {
    const cos=Math.cos, sin=Math.sin, distance=Math.max(520,w*1.8);
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
      const u=i*w/2, v=j*h/2, z=v*sin(pitch);
      const xx=u*cos(yaw)+z*sin(yaw), yy=v*cos(pitch);
      const scale=distance/(distance+u*sin(yaw)-z*cos(yaw));
      return {x:x+scale*(xx*cos(roll)-yy*sin(roll)), y:y+scale*(xx*sin(roll)+yy*cos(roll))};
    });
  }

  function printCard(kind, target, board) {
    const sheet=document.createElement('div');
    sheet.className='spf-card';
    sheet.dataset.mail=kind;
    if(kind==='photo') {
      sheet.innerHTML='<div class="spf-photo"></div><img class="spf-photo-fofo" alt="" src="shaw-fofo-graduation.webp"><span class="spf-photo-caption"></span>';
      const photo=board.querySelector('.sd-photo');
      sheet.firstElementChild.style.backgroundImage=getComputedStyle(photo).backgroundImage;
      sheet.lastElementChild.textContent=board.querySelector('.sd-flip-legend').textContent;
      if(target.dataset.side==='credits'){
        // Print the student's existing reverse at its native size. As the card
        // flattens into its resting box, even the numerals have the same scale.
        const box=target.getBoundingClientRect(),balance=document.createElement('div');
        balance.className='spf-balance';
        Object.assign(balance.style,{width:box.width+'px',height:box.height+'px',
          transform:'scale('+width/box.width+','+height/box.height+')'});
        balance.hidden=true;
        const reverse=target.querySelector('.sd-credit-face');
        const panel=reverse.cloneNode(true);
        panel.removeAttribute('id');
        const r=reverse.getBoundingClientRect();
        Object.assign(panel.style,{left:r.left-box.left+'px',top:r.top-box.top+'px',width:r.width+'px',height:r.height+'px'});
        const legend=target.querySelector('.sd-flip-legend').cloneNode(true);
        legend.classList.add('spf-balance-legend');
        const l=target.querySelector('.sd-flip-legend').getBoundingClientRect();
        Object.assign(legend.style,{left:l.left-box.left+'px',top:l.top-box.top+'px'});
        balance.append(panel,legend);sheet.append(balance);
      }
    } else {
      sheet.innerHTML='<div class="spf-airline"></div><span class="spf-indicia"><img alt="" src="shaw-fofo-hello.webp"></span><i class="spf-cancel"></i><span class="spf-imprint">SHAW COLLEGE</span><strong class="spf-title"></strong><i class="spf-ruling"></i>';
      const title=target.querySelector('h1,h2,h3');
      sheet.querySelector('.spf-title').textContent=title?.textContent||target.getAttribute('aria-label')||'';
    }
    return sheet;
  }

  function targets(main,board,visibleOnly=false){
    const workspace=main.querySelector('#workspace');
    const candidates=[
      ['photo',board.querySelector('.sd-postcard'),1],
      ['journal',board.querySelector('.sd-intro'),-1],
      ['records',workspace.querySelector('.gr-panels'),-.72],
      ['progress',workspace.querySelector('.gr-overview'),.64]
    ];
    const present=[];
    for(const [kind,target,lane] of candidates){
      if(!target)continue;
      const box=target.getBoundingClientRect();
      if(!box.width||!box.height)continue;
      if(visibleOnly&&(box.top>=innerHeight-12||box.bottom<=0))continue;
      // On a phone the overview often starts well below the screen. Let the
      // natural page reveal those records instead of sending cards out of view.
      if(kind==='progress'&&box.top>innerHeight-90)continue;
      // For a long syllabus, land against its visible first panel, not its
      // midpoint several screens down. The actual panel stays in normal flow.
      const h=kind==='records'||kind==='progress'?
        Math.min(box.height,Math.max(132,Math.min(340,innerHeight-box.top))):box.height;
      present.push({kind,target,lane,box,h});
    }
    return present;
  }

  function start({main,board,origin,corners,face,originCorners,getFace,release,onLand}) {
    const air=document.createElement('div');
    air.className='spf-airmail';
    air.setAttribute('aria-hidden','true');
    air.inert=true;
    document.body.append(air);
    const source=corners?.length===4?corners:cornersAt(
      origin.left+origin.width/2,origin.top+origin.height/2,origin.width,origin.height,-.08,0,0);
    const compact=innerWidth<=610;
    const headerBottom=Math.max(0,main.getBoundingClientRect().top);
    const workspace=main.querySelector('#workspace');
    const cards=[];
    for(const {kind,target,lane,box,h} of targets(main,board)){
      const card=printCard(kind,target,board);
      air.append(card);
      const oldInert=target.inert;
      target.inert=true;
      target.dataset.spfTarget=kind;
      target.style.setProperty('--spf-ink','0');
      cards.push({target,card,lane,box,h,oldInert,balance:card.querySelector('.spf-balance'),landed:false});
    }
    const backdrop=[],waiting=[];
    for(const node of [board,workspace.querySelector('.gr-break'),main.querySelector('.degree-credits'),
      workspace.querySelector('.gr-overview')]){
      if(node&&!node.hasAttribute('data-spf-target')){
        node.dataset.spfBackdrop='';
        backdrop.push(node);
        if(node!==board&&!node.inert){node.inert=true;waiting.push(node);}
      }
    }
    function landCard(f){
      f.card.remove();
      f.target.inert=f.oldInert;
      delete f.target.dataset.spfTarget;
      f.target.style.removeProperty('--spf-ink');
      f.landed=true;
    }
    let frame=0,finished=false;
    function clear(){
      if(finished)return;
      finished=true;cancelAnimationFrame(frame);
      for(const f of cards)if(!f.landed)landCard(f);
      for(const node of waiting)node.inert=false;
      for(const node of backdrop)delete node.dataset.spfBackdrop;
      air.remove();
    }
    const duration=1120,stagger=130;
    const startTime=performance.now();
    function takeCard(f,index){
      f.source=(index&&originCorners?.())||source;
      f.cx=f.source.reduce((sum,p)=>sum+p.x/4,0);
      f.cy=f.source.reduce((sum,p)=>sum+p.y/4,0);
      f.launchWidth=Math.hypot(f.source[1].x-f.source[0].x,f.source[1].y-f.source[0].y);
      const print=index?getFace?.():face;
      if(print?.width&&print?.height){
        const canvas=document.createElement('canvas');
        canvas.width=print.width;canvas.height=print.height;
        const context=canvas.getContext('2d');
        if(context){context.drawImage(print,0,0);f.card.append(canvas);f.print=canvas;}
      }
      release?.();
    }
    function draw(now){
      const elapsed=Math.max(0,now-startTime);
      if(elapsed>=780)while(waiting.length)waiting.pop().inert=false;
      let flying=false;
      for(const [i,f] of cards.entries()){
        if(f.landed)continue;
        const p=clamp((elapsed-stagger*i)/duration);
        if(p===1){landCard(f);continue;}
        flying=true;
        if(elapsed<stagger*i){f.card.style.visibility='hidden';continue;}
        if(!f.source)takeCard(f,i);
        const {cx,cy,launchWidth}=f;
        f.card.style.visibility='visible';
        // A quick lift followed by an independent arc, then a flat landing.
        // Flat paper and the destination occupy the same box for the handoff.
        const trip=smooth(p/.84),fan=Math.sin(trip*Math.PI);
        const endX=f.box.left+f.box.width/2,endY=f.box.top+f.h/2;
        const travelWidth=Math.min(launchWidth*.97,compact?205:308);
        const headroom=Math.max(16,(Math.min(cy,endY)-headerBottom-travelWidth*.40)*.85);
        const cxNow=mix(cx,endX,trip)+fan*f.lane*Math.min(innerWidth*(compact?.24:.12),149);
        const cyNow=mix(cy,endY,trip)-fan*Math.min(innerHeight*.23,172,headroom)*(1-i*.1);
        const lightness=smooth((p-.12)/.3);
        const spread=1+Math.sin(p*Math.PI)*.06;
        const seat=smooth((p-.44)/.40);
        const travelHeight=travelWidth*height/width;
        const w=mix(mix(launchWidth,travelWidth,lightness)*spread,f.box.width,seat);
        const h=mix(mix(launchWidth*height/width,travelHeight,lightness)*spread,f.h,seat);
        const flip=f.balance?smooth((p-.20)/.46):0;
        const backShown=flip>=.5;
        const yaw=fan*f.lane*.48*Math.abs(1-2*flip)+(backShown?flip-1:flip)*Math.PI;
        const quad=cornersAt(cxNow,cyNow,w,h,fan*f.lane*(compact?.30:.38),
          (1-trip)*.50-fan*.24,yaw);
        const turn=smooth(p/.26);
        for(let n=0;n<4;n++){
          quad[n].x=mix(f.source[n].x+(cxNow-cx),quad[n].x,turn);
          quad[n].y=mix(f.source[n].y+(cyNow-cy),quad[n].y,turn);
        }
        place(f.card,quad);
        if(f.balance)f.balance.hidden=!backShown;
        if(f.print)f.print.style.opacity=String(f.balance?(backShown?0:1):1-smooth((p-.24)/.22));
        const emergence=(f.print||i===0)?1:smooth(p/.12);
        f.card.style.setProperty('--spf-print-ink',String(1-smooth((p-.59)/.19)));
        const reveal=smooth((p-.68)/.26);
        f.card.style.opacity=String(emergence*(1-reveal));
        f.target.style.setProperty('--spf-ink',String(reveal));
        if(p>=.95)landCard(f);
      }
      if(flying){frame=requestAnimationFrame(draw);return;}
      clear();onLand?.();
    }
    draw(startTime);
    return clear;
  }

  // A print of the visible part of the real journal, at its exact current
  // size. This preserves the student's cover, selected course tab and credits
  // for the instant when a sheet lifts from the page.
  const printStyles=('display position top right bottom left width height box-sizing min-width max-width min-height max-height '+
    'padding margin border border-radius background color font letter-spacing text-align text-decoration text-transform white-space line-height '+
    'box-shadow overflow opacity z-index isolation filter clip-path mask-image mask-size mask-repeat align-items align-content justify-content justify-items align-self flex flex-flow gap '+
    'grid-template-columns grid-template-rows grid-column grid-row object-fit object-position transform transform-origin').split(' ');
  function pagePrint(target,rect,visibleHeight){
    const lens=document.createElement('div');
    lens.className='spf-live';
    Object.assign(lens.style,{width:rect.width+'px',height:visibleHeight+'px',
      transform:'scale('+width/rect.width+','+height/visibleHeight+')'});
    const bottom=rect.top+visibleHeight;
    const shadow=lens.attachShadow({mode:'closed'});
    function applyStyle(clone,css){
      for(const prop of printStyles)clone.style.setProperty(prop,css.getPropertyValue(prop));
    }
    function decoration(source,side){
      const css=getComputedStyle(source,side);
      if(css.content==='none'||css.content==='normal'||css.display==='none')return null;
      const span=document.createElement('span');
      if(css.content.startsWith('"'))span.textContent=css.content.slice(1,-1);
      applyStyle(span,css);return span;
    }
    function copy(node){
      if(node.nodeType===Node.TEXT_NODE)return document.createTextNode(node.data);
      if(!(node instanceof HTMLElement))return null;
      const b=node.getBoundingClientRect();
      if(!b.width||!b.height||b.bottom<rect.top||b.top>=bottom)return null;
      const clone=node.cloneNode(false),css=getComputedStyle(node);
      clone.removeAttribute('id');clone.removeAttribute('name');clone.removeAttribute('autofocus');
      applyStyle(clone,css);clone.style.animation='none';clone.style.transition='none';
      const before=decoration(node,'::before'),after=decoration(node,'::after');
      if(before)clone.append(before);
      for(const child of node.childNodes){const part=copy(child);if(part)clone.append(part);}
      if(after)clone.append(after);
      return clone;
    }
    const page=copy(target);
    if(page){Object.assign(page.style,{margin:'0',position:'relative',inset:'auto',transform:'none',width:rect.width+'px'});shadow.append(page);}
    return lens;
  }

  function repack({main,board,model,onClosed}){
    const air=document.createElement('div');air.className='spf-airmail';air.inert=true;air.setAttribute('aria-hidden','true');
    const compact=innerWidth<=610;
    const cards=targets(main,board,true).map(({kind,target,box,h,lane},index)=>{
      const card=document.createElement('div'),live=pagePrint(target,box,h);
      card.className='spf-card spf-return';card.dataset.mail=kind;
      if(kind==='journal'){
        const cover=board.getBoundingClientRect(),paint=getComputedStyle(board);
        Object.assign(live.style,{backgroundColor:paint.backgroundColor,backgroundImage:paint.backgroundImage,
          backgroundSize:cover.width+'px '+cover.height+'px',
          backgroundPosition:(cover.left-box.left)+'px '+(cover.top-box.top)+'px'});
      }else live.style.backgroundColor=getComputedStyle(document.body).backgroundColor;
      const face=model.cardFace(index),print=document.createElement('canvas');
      if(face?.width){print.width=face.width;print.height=face.height;print.getContext('2d')?.drawImage(face,0,0);card.append(print);}
      card.append(live);air.append(card);
      return {card,live,print,box,h,lane,index,back:kind==='photo'&&target.dataset.side==='credits'};
    }).reverse();
    if(!cards.length){onClosed();return ()=>{};}
    document.body.append(air);
    model.update();model.setLid(1);model.receive(cards.length,[]);
    const mouth=model.mouth();
    if(mouth.length!==4){air.remove();onClosed();return ()=>{};}
    const mx=mouth.reduce((v,q)=>v+q.x/4,0),my=mouth.reduce((v,q)=>v+q.y/4,0);
    const mw=Math.hypot(mouth[1].x-mouth[0].x,mouth[1].y-mouth[0].y);
    const mh=mw*height/width, stagger=115,trip=900,drop=185;
    const lidStart=trip+drop+stagger*(cards.length-1)+35, lidTime=530;
    const start=performance.now();
    let raf=0,done=false,stackFull=false;
    const save=[board,main.querySelector('#workspace'),main.querySelector('.degree-credits')].filter(Boolean).map(node=>[node,node.inert]);
    for(const [node] of save)node.inert=true;
    function clear(){
      if(done)return;
      done=true;cancelAnimationFrame(raf);air.remove();
      for(const [node,old] of save)node.inert=old;
      for(const prop of ['--spb-board','--spb-receive','--spb-welcome'])main.style.removeProperty(prop);
    }
    function draw(now){
      const elapsed=now-start, active=[];
      let remaining=cards.length;
      main.style.setProperty('--spb-board',String(1-smooth(elapsed/300)));
      main.style.setProperty('--spb-receive',String(smooth(elapsed/355)));
      main.style.setProperty('--spb-welcome',String(smooth((elapsed-lidStart-155)/345)));
      for(const [order,f] of cards.entries()){
        const age=elapsed-order*stagger;
        const p=clamp(age/trip);
        if(age>=trip){
          f.card.hidden=true;
          if(age>=trip+drop)remaining--;
          else active.push({index:f.index,drop:smooth((age-trip)/drop)});
          continue;
        }
        const q=smooth(p), arc=Math.sin(q*Math.PI),cx=f.box.left+f.box.width/2,cy=f.box.top+f.h/2;
        const x=mix(cx,mx,q)+arc*f.lane*(compact?47:96);
        const rise=Math.max(20,Math.min(compact?60:112,Math.min(cy,my)-55));
        const y=mix(cy,my,q)-arc*rise;
        const seat=smooth((p-.56)/.44);
        const w=mix(f.box.width,mw,smooth(p/.73)),h=mix(f.h,mh,smooth(p/.73));
        const flip=f.back?smooth((p-.19)/.43):0,front=flip>=.5;
        const yaw=(front?flip-1:flip)*Math.PI-arc*f.lane*.45*Math.abs(1-2*flip);
        const quad=cornersAt(x,y,w,h,arc*f.lane*.22,arc*.47,yaw);
        for(let n=0;n<4;n++){
          quad[n].x=mix(quad[n].x,mouth[n].x+x-mx,seat);
          quad[n].y=mix(quad[n].y,mouth[n].y+y-my,seat);
        }
        place(f.card,quad);
        const stock=f.back?Number(front):smooth((p-.17)/.38);
        f.live.style.opacity=String(1-stock);
        f.print.style.opacity=String(stock);
        f.card.style.setProperty('--spf-shadow',String(1-seat));
      }
      if(elapsed<=lidStart)model.receive(remaining,active);
      else{
        if(!stackFull){model.receive(0,[]);stackFull=true;}
        model.setLid(1-smooth((elapsed-lidStart)/lidTime));
      }
      if(elapsed<lidStart+lidTime)raf=requestAnimationFrame(draw);
      else{clear();onClosed();}
    }
    draw(start);
    return clear;
  }

  window.ShawPostboxFlight={start,repack};
})();
