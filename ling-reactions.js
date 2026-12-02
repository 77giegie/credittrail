(() => {
  'use strict';
  const poses=['dash','leap','roar','turn'];
  const scriptUrl=document.currentScript.src;
  const controls='button, input[type="button"], input[type="submit"], input[type="reset"], input[type="image"], [role="button"], [role="tab"], summary';

  // Sample without replacement, including a different first pose after each shuffle.
  function makePicker(variants){
    let bag=[],last;
    return ()=>{
      if(!bag.length){
        bag=variants.slice();
        for(let i=bag.length-1;i>0;i--){
          const j=Math.floor(Math.random()*(i+1));
          [bag[i],bag[j]]=[bag[j],bag[i]];
        }
        if(bag[0]===last)[bag[0],bag[1]]=[bag[1],bag[0]];
      }
      last=bag.shift();
      return last;
    };
  }

  function place(effect,rect){
    const screen=window.visualViewport;
    const left=screen?.offsetLeft||0,top=screen?.offsetTop||0;
    const width=screen?.width||document.documentElement.clientWidth;
    const height=screen?.height||document.documentElement.clientHeight;
    const size=Math.min(width<600?80:104,width-8,height-8),gap=5;
    if(size<1)return;
    const middleX=(rect.left+rect.right-size)/2,middleY=(rect.top+rect.bottom-size)/2;
    const candidates=[
      [rect.right+gap,middleY],[rect.left-gap-size,middleY],
      [middleX,rect.top-gap-size],[middleX,rect.bottom+gap]
    ];
    let best=null,bestScore=Infinity;
    for(const [x,y] of candidates){
      const px=Math.min(Math.max(x,left+4),left+width-size-4);
      const py=Math.min(Math.max(y,top+4),top+height-size-4);
      const overlapX=Math.max(0,Math.min(rect.right,px+size)-Math.max(rect.left,px));
      const overlapY=Math.max(0,Math.min(rect.bottom,py+size)-Math.max(rect.top,py));
      let score=overlapX*overlapY+Math.abs(px-x)+Math.abs(py-y);
      // Prefer clear space to nearby buttons and input fields, particularly in dialogs.
      for(const offset of [.25,.5,.75]){
        const under=document.elementFromPoint(px+size*offset,py+size*.55);
        if(under?.closest(controls+',a,input,select,textarea'))score+=size;
      }
      if(score<bestScore){bestScore=score;best=[px,py];}
    }
    effect.style.width=size+'px';
    effect.style.height=size+'px';
    effect.style.left=Math.round(best[0])+'px';
    effect.style.top=Math.round(best[1])+'px';
  }

  function mount(){
    const nextPose=makePicker(poses);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const layer=document.createElement('div');
    layer.className='ling-reactions-layer';
    layer.setAttribute('aria-hidden','true');
    layer.inert=true;
    if(layer.showPopover)layer.popover='manual';

    const images=new Map(poses.map(pose=>{
      const image=new Image();
      image.decoding='async';
      image.src=new URL('ling-baize-'+pose+'.webp',scriptUrl).href;
      return [pose,image];
    }));
    const live=new Set();
    function discard(effect){
      cancelAnimationFrame(effect.frame);
      clearTimeout(effect.timer);
      effect.node?.remove();
      live.delete(effect);
      if(!live.size)layer.remove();
    }
    function clear(){for(const effect of live)discard(effect);}

    function attachLayer(){
      const dialogs=document.querySelectorAll('dialog[open]');
      const host=dialogs[dialogs.length-1]||document.body;
      if(layer.parentNode!==host)host.append(layer);
      // A manual popover keeps the artwork above modal backdrops without taking focus.
      if(layer.showPopover&&!layer.matches(':popover-open'))layer.showPopover();
    }
    const modalChanges=new MutationObserver(()=>{
      if(live.size&&layer.childElementCount)attachLayer();
    });
    modalChanges.observe(document.body,{childList:true});
    function dialogToggle(event){
      if(event.target instanceof HTMLDialogElement&&live.size&&layer.childElementCount)attachLayer();
    }
    document.addEventListener('toggle',dialogToggle,true);

    function show(effect,rect){
      if(!live.has(effect))return;
      if(document.documentElement.dataset.college!=='ling'||document.hidden){discard(effect);return;}
      const node=document.createElement('div');
      node.className='ling-reaction';node.dataset.variant=effect.pose;
      const flourish=document.createElement('i');
      flourish.className='ling-reaction-flourish';
      const art=images.get(effect.pose).cloneNode();
      art.className='ling-reaction-art';art.alt='';art.draggable=false;
      node.append(flourish,art);effect.node=node;
      place(node,rect);
      attachLayer();layer.append(node);
      effect.timer=setTimeout(()=>discard(effect),reduced.matches?540:1170);
    }
    function click(event){
      if(event.button>0||document.hidden||document.documentElement.dataset.college!=='ling')return;
      const button=event.target.closest?.(controls);
      if(!button||button.matches(':disabled,[aria-disabled="true"]'))return;
      if(button.closest('.ling-forest-return')){clear();return;}
      if(button.closest('.la-entry,.ling-summon')||document.querySelector('main[data-ling-arrival]'))return;
      const rect=button.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      // Take the position during capture. The action itself may remove or replace this button.
      const effect={pose:nextPose(),frame:0,timer:0,node:null};
      if(live.size>=2)discard(live.values().next().value);
      live.add(effect);
      effect.frame=requestAnimationFrame(()=>{
        const image=images.get(effect.pose);
        if(image.complete&&image.naturalWidth){show(effect,rect);return;}
        image.decode().then(()=>show(effect,rect),()=>discard(effect));
      });
    }
    function visibility(){if(document.hidden)clear();}
    document.addEventListener('click',click,true);
    document.addEventListener('visibilitychange',visibility);
    return {destroy(){
      document.removeEventListener('click',click,true);
      document.removeEventListener('visibilitychange',visibility);
      document.removeEventListener('toggle',dialogToggle,true);
      modalChanges.disconnect();clear();
    }};
  }
  window.LingReactions={mount,makePicker};
})();
