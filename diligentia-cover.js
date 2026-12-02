(() => {
  'use strict';

  function build(button) {
    if (button.querySelector('.dp-cover-volume')) return;
    const scene = document.createElement('span');
    scene.className = 'dp-cover-scene';
    scene.setAttribute('aria-hidden', 'true');

    const volume = document.createElement('span');
    volume.className = 'dp-cover-volume';
    for (const side of ['front', 'back', 'spine', 'fore', 'head', 'tail']) {
      const face = document.createElement('span');
      face.className = 'dp-board dp-board-' + side;
      if (side === 'front') face.append(button.querySelector('.dp-cover-emblem'));
      volume.append(face);
    }
    scene.append(volume);
    button.append(scene);
  }

  const mix=(a,b,t)=>a+(b-a)*t;
  function ramp(p,begin,end){
    const x=Math.max(0,Math.min(1,(p-begin)/(end-begin)));
    return x*x*(3-2*x);
  }

  // The actual rotating cover stays on the hinge. The two surfaces revealed
  // underneath are the live identity and course pages, with their current ink.
  function unfold(shell,main,opening,complete){
    const cover=shell.querySelector('.dp-cover'),spread=shell.querySelector('.dp-spread');
    const scene=cover.querySelector('.dp-cover-scene'),volume=scene.querySelector('.dp-cover-volume');
    const board=volume.querySelector('.dp-board-front'),back=volume.querySelector('.dp-board-back');
    const left=spread.querySelector('.dp-left'),right=spread.querySelector('.dp-visa');
    const parent=scene.parentElement, page=main.parentElement;
    const outside=[...page.querySelectorAll('.degree-header, #skip-ledger, #workspace, .degree-credits')];
    const wasInert=outside.map(node=>node.inert);
    const stacked=matchMedia('(max-width:620px)').matches;
    // Measure both end layouts within one task, before anything is painted.
    cover.hidden=false;spread.hidden=true;
    main.setAttribute('data-passport-closed','');
    const closedHeight=stacked?0:shell.offsetHeight,from=scene.getBoundingClientRect();
    const closedPose=getComputedStyle(volume).transform;
    const startsBackward=closedPose!=='none'&&new DOMMatrixReadOnly(closedPose).m33<0;
    const thickness=getComputedStyle(volume.querySelector('.dp-board-fore')).width;
    cover.hidden=true;spread.hidden=false;main.removeAttribute('data-passport-closed');
    const openHeight=stacked?0:shell.offsetHeight,origin=shell.getBoundingClientRect();
    const originX=origin.left+shell.clientLeft,originY=origin.top+shell.clientTop;
    const a=left.getBoundingClientRect(),b=right.getBoundingClientRect();
    const model=document.createElement('div');
    model.className='dp-binding-model';model.setAttribute('aria-hidden','true');
    model.style.width=from.width+'px';model.style.height=from.height+'px';
    model.style.setProperty('--dp-depth',thickness);
    shell.append(model);model.append(scene);
    shell.dataset.binding=opening?'opening':'closing';
    main.setAttribute('data-passport-binding','');
    spread.inert=true;
    for(const node of outside)node.inert=true;
    const align=volume.animate([{transform:closedPose},{transform:'none'}],{duration:1000,fill:'both'});
    align.pause();
    const leafAxis=stacked?'rotateX':'rotateY';
    const hinge=stacked?'center top':'left center';
    board.style.transformOrigin=hinge;
    const lens=5600;
    const modelLens=lens*(stacked?from.height/a.height:from.width/a.width);
    const duration=opening?1120:925;
    let frame=0,active=true,lastTime=null,elapsed=0;
    function draw(p){
      const move=ramp(p,.08,.98),turn=ramp(p,.19,.90);
      let x=mix(from.left,b.left,move),y=mix(from.top,b.top,move);
      const w=mix(from.width,b.width,move),h=mix(from.height,b.height,move);
      // On narrow screens the binding is horizontal, as on the course leaves.
      const fw=mix(w,a.width,turn),fh=mix(h,a.height,turn);
      const angle=(stacked?180:-180)*turn;
      // Keep the outward corner inside the reading area as the book grows.
      // The same projected hinge is used on both sides of the binding.
      const rad=Math.PI*turn,extent=(stacked?a.height:a.width);
      const reach=Math.max(0,-Math.cos(rad))/(1-extent*Math.sin(rad)/lens);
      if(stacked)y=Math.max(y,a.top+fh*reach);
      else x=Math.max(x,a.left+fw*reach);
      // The two mobile pages already have their final vertical positions.
      // Keep the ledger underneath still while the cover and paper move.
      if(!stacked)shell.style.height=mix(closedHeight,openHeight,move)+'px';
      model.style.transform='translate('+(x-originX)+'px,'+(y-originY)+'px) scale('+fw/from.width+','+fh/from.height+')';
      const aligned=ramp(p,0,.24);
      align.currentTime=1000*aligned;
      // Only a book picked up with its back towards the reader can cross
      // edge-on before the hinge begins. Sample its actual alignment then.
      let facing=true;
      if(startsBackward&&aligned<1){
        const pose=getComputedStyle(volume).transform;
        facing=pose==='none'||new DOMMatrixReadOnly(pose).m33>=0;
      }
      scene.style.perspective=mix(1150,modelLens,aligned)+'px';
      scene.style.perspectiveOrigin=(stacked?50:50*(1-aligned))+'% '+46*(1-aligned)+'%';
      board.style.transform='translateZ('+(parseFloat(thickness)*.5*(1-ramp(p,.13,.35)))+'px) '+leafAxis+'('+angle+'deg)';
      // WebKit can paint the back of a nested 3D board above the identity
      // page. The two surfaces trade places precisely when the hinge is edge-on.
      board.style.visibility=facing&&turn<.5?'':'hidden';
      back.style.visibility=facing?'hidden':'';
      left.style.visibility=turn<.5?'hidden':'';
      right.style.transform='translate('+(x-b.left)+'px,'+(y-b.top)+'px) scale('+w/b.width+','+h/b.height+')';
      right.style.opacity=ramp(p,.12,.25);
      const backAngle=angle+(stacked?-180:180);
      const dx=stacked?x+fw/2-(a.left+a.width/2):x-a.right,ly=stacked?a.bottom:a.top;
      left.style.transform='translate('+dx+'px,'+(y-ly)+'px) scale('+fw/a.width+','+fh/a.height+') perspective('+lens+'px) '+leafAxis+'('+backAngle+'deg)';
      shell.style.setProperty('--dp-edges',1-ramp(p,.12,.34));
      shell.style.setProperty('--dp-paper-shadow',(.28*Math.sin(turn*Math.PI)).toFixed(3));
      shell.style.setProperty('--dp-case',ramp(p,.71,.97));
      page.style.setProperty('--dp-ledger-reveal',ramp(p,.70,.99));
    }
    function finish(){
      if(!active)return;
      active=false;cancelAnimationFrame(frame);align.cancel();
      parent.append(scene);model.remove();
      scene.style.removeProperty('perspective');scene.style.removeProperty('perspective-origin');
      for(const el of [board,left,right]){el.style.removeProperty('transform');el.style.removeProperty('transform-origin');el.style.removeProperty('opacity');el.style.removeProperty('visibility');}
      back.style.removeProperty('visibility');
      for(const key of ['height','--dp-edges','--dp-paper-shadow','--dp-case'])shell.style.removeProperty(key);
      page.style.removeProperty('--dp-ledger-reveal');main.removeAttribute('data-passport-binding');
      delete shell.dataset.binding;
      outside.forEach((node,i)=>{node.inert=wasInert[i];});
      spread.inert=false;
      complete();
    }
    function step(time){
      // A costly first paint must not skip the part where the boards separate.
      if(lastTime!==null)elapsed+=Math.min(46,Math.max(0,time-lastTime));
      lastTime=time;
      const p=Math.min(1,elapsed/duration);
      draw(opening?p:1-p);
      if(p===1)finish();else frame=requestAnimationFrame(step);
    }
    draw(opening?0:1);frame=requestAnimationFrame(step);
    return {finish};
  }
  window.DiligentiaCover = {build,unfold};
})();
