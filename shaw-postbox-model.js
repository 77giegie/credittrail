(() => {
  'use strict';
  const W=374,D=218,H=51,LIP=11,CARD_W=342,CARD_H=194;
  const clamp=v=>Math.max(0,Math.min(1,v));
  const ease=v=>(v=clamp(v),v*v*(3-2*v));
  function block(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h);}
  function line(g,points,ink,width=1){
    g.strokeStyle=ink;g.lineWidth=width;g.beginPath();
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
  }
  function rule(g,x,y,w,h,ink,width=1){g.strokeStyle=ink;g.lineWidth=width;g.strokeRect(x,y,w,h);}
  function envelope(g,x,y,w,ink){
    const h=w*.59;
    g.save();g.translate(x,y);g.lineJoin='round';g.lineCap='round';
    rule(g,0,0,w,h,ink,w*.019);
    line(g,[[0,0],[w*.5,h*.64],[w,0]],ink,w*.019);
    line(g,[[0,h],[w*.31,h*.44]],ink,w*.012);
    line(g,[[w,h],[w*.69,h*.44]],ink,w*.012);
    g.restore();
  }
  function star(g,x,y,r,color){
    g.fillStyle=color;g.beginPath();
    for(let i=0;i<8;i++){
      const angle=Math.PI*i/4-Math.PI/2,size=i%2?r*.26:r;
      const a=x+Math.cos(angle)*size,b=y+Math.sin(angle)*size;
      if(i)g.lineTo(a,b);else g.moveTo(a,b);
    }
    g.closePath();g.fill();
  }
  function cover(g,img,x,y,w,h){
    if(!img.naturalWidth)return;
    const scale=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const sw=w/scale,sh=h/scale;
    g.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)*.54,sw,sh,x,y,w,h);
  }
  function fit(g,img,x,y,w,h){
    if(!img.naturalWidth)return;
    const scale=Math.min(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;
    g.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);
  }
  function texture(w,h,paint){
    const canvas=document.createElement('canvas');canvas.width=w*3;canvas.height=h*3;
    const g=canvas.getContext('2d');g.scale(3,3);paint(g);return canvas;
  }
  function grain(){
    const grain=document.createElement('canvas');grain.width=grain.height=114;
    const g=grain.getContext('2d'),pixels=g.createImageData(114,114);
    let seed=923517;
    for(let i=0;i<pixels.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const v=((seed>>>12)&1)?255:0;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=v;pixels.data[i+3]=(seed>>>27)*.78;
    }
    g.putImageData(pixels,0,0);return grain;
  }
  function fibers(g,w,h,grain,strength=1){
    g.save();g.globalAlpha=strength;g.fillStyle=g.createPattern(grain,'repeat');g.fillRect(0,0,w,h);g.restore();
  }
  function postalWaves(g,x,y,w,ink){
    g.strokeStyle=ink;g.lineWidth=.8;
    for(let i=0;i<4;i++){
      const b=y+3.3*i;g.beginPath();g.moveTo(x,b);
      g.bezierCurveTo(x+w*.27,b-6,x+w*.41,b+4,x+w*.61,b);g.quadraticCurveTo(x+w*.8,b-3,x+w,b);g.stroke();
    }
  }
  function postmark(g,x,y,r,ink){
    g.save();g.translate(x,y);g.rotate(-.20);g.strokeStyle=ink;g.lineWidth=1.1;
    for(const a of [r,r-2.4]){g.beginPath();g.arc(0,0,a,0,Math.PI*2);g.stroke();}
    star(g,0,0,r*.43,ink);g.restore();
  }
  function stamp(g,fofo){
    const w=93,h=107;
    g.save();g.translate(248,32);g.rotate(.075);
    g.save();g.shadowColor='#27153180';g.shadowBlur=4;g.shadowOffsetY=1.8;
    g.beginPath();g.rect(0,0,w,h);
    for(let x=3.45;x<w;x+=6.65){for(const y of [0,h]){g.moveTo(x+1.8,y);g.arc(x,y,1.8,0,Math.PI*2,true);}}
    for(let y=4.3;y<h;y+=6.55){for(const x of [0,w]){g.moveTo(x+1.8,y);g.arc(x,y,1.8,0,Math.PI*2,true);}}
    // Punch the perforations out of an isolated paper tile rather than the box's printing.
    g.clip('evenodd');block(g,0,0,w,h,'#fff3d9');g.restore();
    const grd=g.createLinearGradient(0,4,0,h-7);grd.addColorStop(0,'#b4a5ca');grd.addColorStop(.60,'#ded2d9');grd.addColorStop(1,'#e8d5b3');
    block(g,5,5,w-10,h-10,grd);rule(g,5,5,w-10,h-10,'#91748d',.7);
    for(const [x,y,r] of [[15,29,3.5],[77,25,3],[69,38,1.3],[22,38,1.5]])star(g,x,y,r,'#fff8de');
    fit(g,fofo,5,11,83,85);
    g.restore();
  }
  function lidTexture(assets,noise){
    return texture(W,D,g=>{
      const plum=g.createLinearGradient(0,0,W,D);plum.addColorStop(0,'#796088');plum.addColorStop(.38,'#694b76');plum.addColorStop(1,'#49344f');block(g,0,0,W,D,plum);
      for(let x=0;x<W;x+=1.5)block(g,x,0,.33,D,'#eadac818');
      for(let y=0;y<D;y+=2)block(g,0,y,W,.42,'#28192d2e');fibers(g,W,D,noise);
      const foil=g.createLinearGradient(0,0,W,D);foil.addColorStop(0,'#e3bd81');foil.addColorStop(.30,'#fff0c9');foil.addColorStop(.62,'#c3996f');foil.addColorStop(.84,'#ecd0a5');foil.addColorStop(1,'#e3c5ad');
      rule(g,7,7,W-14,D-14,'#35263b',1.8);rule(g,7,6.4,W-14,D-14,foil,.8);
      rule(g,10.7,10,W-21.4,D-20,'#ceb1969c',.55);
      for(const [x,y,zx,zy] of [[13,13,1,1],[W-13,13,-1,1],[13,D-13,1,-1],[W-13,D-13,-1,-1]]){
        g.save();g.translate(x,y);g.scale(zx,zy);
        line(g,[[0,14],[0,4],[4,4],[4,0],[17,0]],foil,.8);g.restore();
      }
      // A foil envelope and its looping mail route share the lid with FOFO's stamp.
      g.save();g.translate(71,85);g.rotate(-.10);
      g.shadowColor='#301d38';g.shadowOffsetY=.8;
      envelope(g,0,0,76,foil);g.restore();
      g.save();g.strokeStyle='#dec09ba8';g.lineWidth=1;g.setLineDash([2.5,4.5]);
      g.beginPath();g.moveTo(143,112);g.bezierCurveTo(167,121,196,122,192,99);
      g.bezierCurveTo(188,79,160,94,178,108);g.bezierCurveTo(198,124,228,120,248,140);g.stroke();g.restore();
      stamp(g,assets.hello);
      // Fine intaglio cloud lines echo FOFO's cloud seat along the lower edge.
      g.save();g.beginPath();g.rect(17,158,W-34,44);g.clip();
      for(let i=0;i<8;i++){
        const y=179+i*3.0;g.beginPath();g.moveTo(8,y+8);
        g.bezierCurveTo(86,y+20,117,y-16,166,y-5);g.bezierCurveTo(214,y+6,229,y+7,272,y-6);
        g.bezierCurveTo(300,y-12,327,y+5,371,y-2);g.strokeStyle=i===3?'#ddbd954d':'#bd97b151';g.lineWidth=.6;g.stroke();
      }g.restore();
      g.save();g.translate(272,151);g.rotate(-.12);postalWaves(g,0,-2,75,'#f3ddbdad');g.restore();
      postmark(g,268,145,20,'#dcc7adb8');
    });
  }
  function insideTexture(noise){
    return texture(W,D,g=>{
      const soft=g.createLinearGradient(0,0,0,D);soft.addColorStop(0,'#e4d5dc');soft.addColorStop(.78,'#f7e9df');soft.addColorStop(1,'#c7b3bf');block(g,0,0,W,D,soft);
      for(let i=-1;i<10;i++)for(let j=-1;j<7;j++){
        const x=i*49+(j%2)*21,y=j*42;
        g.strokeStyle='#ad92a338';g.lineWidth=.9;g.beginPath();g.moveTo(x-8,y+6);
        g.quadraticCurveTo(x-3,y+5,x-3,y+1);g.bezierCurveTo(x-2,y-4,x+5,y-4,x+7,y);g.quadraticCurveTo(x+15,y-5,x+16,y+4);
        g.quadraticCurveTo(x+23,y+3,x+23,y+8);g.lineTo(x-8,y+8);g.stroke();
      }
      fibers(g,W,D,noise,.55);rule(g,8,8,W-16,D-16,'#9e788b',.75);rule(g,11,11,W-22,D-22,'#b89caa',.55);
      postmark(g,W/2,D/2,14,'#927389');postalWaves(g,W/2+6,D/2-4,30,'#a68c9a');
    });
  }
  function cardTexture(index,assets,noise){
    return texture(CARD_W,CARD_H,g=>{
      block(g,0,0,CARD_W,CARD_H,'#fcf2df');fibers(g,CARD_W,CARD_H,noise,.48);
      if(index===0){
        block(g,6,6,CARD_W-12,CARD_H-31,'#cfccce');cover(g,assets.campus,6,6,CARD_W-12,CARD_H-31);
        fit(g,assets.grad,17,85,77,82);
        postalWaves(g,CARD_W-55,174,42,'#aa92a4');
      }else{
        const accents=['#ad91b5','#8d9bae','#bd9e8e','#908d9f'];
        const accent=accents[(index-1)%accents.length];
        for(let k=-20;k<CARD_W+18;k+=22){g.fillStyle=accent;g.beginPath();g.moveTo(k,3);g.lineTo(k+10,3);g.lineTo(k+5,7);g.lineTo(k-5,7);g.fill();}
        envelope(g,18,18,24,'#815f79');
        line(g,[[CARD_W*.51,41],[CARD_W*.51,CARD_H-18]],'#cab3b9',.8);
        for(let i=0;i<3;i++)line(g,[[CARD_W*.57,99+i*20],[CARD_W*.93,99+i*20]],'#bba6aa',.72);
        rule(g,CARD_W-58,15,37,44,accent);fit(g,assets.hello,CARD_W-56,20,32,32);
        postmark(g,CARD_W-66,58,15,'#9c818e');postalWaves(g,CARD_W-62,53,49,'#a18a94');
        fit(g,index%2?assets.grad:assets.hello,29,57,108,97);
      }
    });
  }
  function wallTexture(w,h,front,lip,noise){
    return texture(w,h,g=>{
      const gradient=g.createLinearGradient(0,0,0,h);
      gradient.addColorStop(0,lip?'#765d7f':front?'#715777':'#624b6b');
      gradient.addColorStop(.32,lip?'#674f70':front?'#6d5475':'#59415f');
      gradient.addColorStop(1,lip?'#513a59':front?'#57415f':'#45334e');
      block(g,0,0,w,h,gradient);
      for(let x=0;x<w;x+=2.2)block(g,x,0,.45,h,'#24142f27');
      for(let y=0;y<h;y+=1.8)block(g,0,y,w,.38,'#ecd3c51c');
      fibers(g,w,h,noise);block(g,0,h-1.35,w,1.35,'#37263b99');
      if(lip){block(g,0,1,w,.75,'#ebcfacaf');block(g,0,h-3,w,.8,'#b6948f');}
      else{
        block(g,0,h-4,w,.7,'#d5b8979c');
        for(const x of [7,w-8])line(g,[[x,3],[x,h-7]],'#dcc4b44d',.55);
        if(front){
          const x=w*.5;block(g,x-19,7,38,11,'#473549');rule(g,x-19,7,38,11,'#bda284',1.25);
          block(g,x-13,10,26,3,'#bca488');block(g,x-10,11,20,2,'#6c536b');
        }
      }
    });
  }
  function mount(host){
    const native=document.createElement('canvas');native.className='spbm-canvas';native.setAttribute('aria-hidden','true');host.append(native);
    let context;
    try{context=native.getContext('2d');}catch{}
    if(!context){
      const box=document.createElement('span');box.className='spbm-still';box.setAttribute('aria-hidden','true');
      native.replaceWith(box);
      const noop=()=>{};
      return {update:noop,shake:noop,open:noop,reset:noop,release:noop,setCover:noop,
        receive:noop, setLid:noop, cardFace:()=>null, mouth:()=>[],
        origin:()=>box.getBoundingClientRect(),face:()=>null,originCorners:()=>null,destroy:()=>box.remove()};
    }
    const assets={hello:new Image(),grad:new Image(),campus:new Image()},noise=grain();
    const defaultCampus=assets.campus;
    let coverSource='',pendingCover=null;
    const inside=insideTexture(noise),wall=wallTexture(W,H,true,false,noise),side=wallTexture(D,H,false,false,noise);
    const lip=wallTexture(W,LIP,true,true,noise),lipSide=wallTexture(D,LIP,false,true,noise);
    let lid,cards,printing=0;
    let width=0,height=0,dpr=1,closedShake=0,progress=0,opening=0,raf=0,released=0,gone=false;
    let corners=[],mouth=[],arriving=[];
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    function print(){
      printing=0;
      if(gone)return;
      lid=lidTexture(assets,noise);
      cards=Array.from({length:4},(_,i)=>cardTexture(i,assets,noise));
      draw(performance.now());
    }
    function queuePrint(){if(!printing)printing=requestAnimationFrame(print);}
    function setCover(url=''){
      if(url===coverSource||gone)return;
      coverSource=url;
      if(pendingCover){pendingCover.onload=pendingCover.onerror=null;pendingCover=null;}
      function use(img){
        assets.campus=img;
        cards[0]=cardTexture(0,assets,noise);draw(performance.now());
      }
      if(!url){use(defaultCampus);return;}
      const photo=new Image();pendingCover=photo;
      photo.onload=()=>{if(!gone&&coverSource===url){pendingCover=null;use(photo);}};
      photo.onerror=()=>{if(!gone&&coverSource===url){pendingCover=null;use(defaultCampus);}};
      photo.src=url;
    }
    function draw(now){
      if(!context||!width||!height||!lid)return;
      const elapsed=opening?Math.max(0,now-opening):0;
      if(opening)progress=ease((elapsed-275)/490);
      const shake=opening?closedShake*(1-ease(elapsed/165))+
        Math.sin(elapsed/38)*Math.sin(Math.PI*clamp(elapsed/355))*.98:closedShake;
      const tilt=.735,ca=Math.cos(-.18+shake*.08),sa=Math.sin(-.18+shake*.08);
      const down=Math.sin(tilt),up=Math.cos(tilt),bank=shake*.07,cb=Math.cos(bank),sb=Math.sin(bank);
      const scale=Math.min(width*.93/420,(height-20)/(242+199*progress),1.47);
      const midX=width*.5+shake*6*scale,midY=height*.5+(24+100*progress)*scale;
      function project(x,y,z){
        const u=x*ca-y*sa, v=(x*sa+y*ca)*down-z*up;
        return [midX+(u*cb-v*sb)*scale,midY+(u*sb+v*cb)*scale];
      }
      function face(coords,material,outline){
        const p=coords.map(a=>project(...a)),[a,b,,d]=p;
        const right=[b[0]-a[0],b[1]-a[1]],down=[d[0]-a[0],d[1]-a[1]];
        if(right[0]*down[1]-right[1]*down[0]<.02)return;
        const ctx=context;ctx.save();ctx.beginPath();
        p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
        if(typeof material==='string'){ctx.fillStyle=material;ctx.fill();}
        else{
          const w=material.width,h=material.height;
          ctx.transform(right[0]/w,right[1]/w,down[0]/h,down[1]/h,a[0],a[1]);ctx.drawImage(material,0,0);
        }
        ctx.restore();
        if(outline){ctx.strokeStyle=outline;ctx.lineWidth=.65*scale;ctx.stroke();}
      }
      function plane(x,y,z,w,h){return [[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]];}
      const g=context;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,width,height);
      // Broad bounced shadow and a second, close contact shadow seat the box on the page.
      for(const [sw,sh,off,opacity] of [[236,87,11,.16],[203,65,5,.22]]){
        const ground=project(-2,11,-off);g.save();g.translate(ground[0]+9*scale,ground[1]+10*scale);
        g.rotate(-.12);g.scale(sw*scale,sh*scale);
        const shadow=g.createRadialGradient(0,0,0,0,0,1);shadow.addColorStop(0,'rgba(49,31,52,'+opacity+')');shadow.addColorStop(.60,'rgba(65,42,66,'+(opacity*.52)+')');shadow.addColorStop(1,'#47344b00');
        g.fillStyle=shadow;g.fillRect(-1,-1,2,2);g.restore();
      }
      const x=-W/2,y=-D/2;
      // Four inner walls and the card block are separate from the hinged cover.
      face(plane(x,y,H,W,D),'#8d748e');
      face(plane(x+3,y+3,H-.1,W-6,D-6),'#5d465f');
      face(plane(x+7,y+7,H-1,W-14,D-14),'#b59fb1');
      const pile=5-released;
      for(let i=0;i<pile;i++){
        const z=H-8+i*1.45,cx=-CARD_W/2+((i%3)-1)*.7,cy=-CARD_H/2+(i%2)*.6;
        const top=plane(cx,cy,z,CARD_W,CARD_H);
        face(top,i===pile-1?cards[Math.min(released,cards.length-1)]:'#eadccf');
        face([[cx,cy+CARD_H,z],[cx+CARD_W,cy+CARD_H,z],[cx+CARD_W,cy+CARD_H,z-1.45],[cx,cy+CARD_H,z-1.45]],i%2?'#bcaaaa':'#e4d4c3');
        if(i===pile-1)corners=top.map(a=>project(...a));
      }
      if(!pile)corners=plane(-CARD_W/2,-CARD_H/2,H-8,CARD_W,CARD_H).map(a=>project(...a));
      // Receive each sheet above the rim. Paint the walls afterwards so the
      // edge and thickness of the paper are occluded as it settles in the tray.
      const entryHeight=H+39;
      mouth=plane(-CARD_W/2,-CARD_H/2,entryHeight,CARD_W,CARD_H).map(a=>project(...a));
      for(const {index,drop} of arriving){
        const layer=4-index;
        const cx=-CARD_W/2+((layer%3)-1)*.7*drop,cy=-CARD_H/2+(layer%2)*.6*drop;
        const z=entryHeight+drop*(H-8+layer*1.45-entryHeight);
        face(plane(cx,cy,z,CARD_W,CARD_H),cards[index]);
        face([[cx,cy+CARD_H,z],[cx+CARD_W,cy+CARD_H,z],[cx+CARD_W,cy+CARD_H,z-1.45],[cx,cy+CARD_H,z-1.45]],'#d2bebc');
      }
      function bodyFace(a,b){
        const points=[[a[0],a[1],H],[b[0],b[1],H],[b[0],b[1],0],[a[0],a[1],0]];
        face(points,a[1]===b[1]?wall:side,'#584659');
      }
      bodyFace([x,y+D],[x+W,y+D]);bodyFace([x,y],[x,y+D]);
      bodyFace([x+W,y+D],[x+W,y]);bodyFace([x+W,y],[x,y]);
      const angle=progress*1.95,s=Math.sin(angle),c=Math.cos(angle);
      function hinge(u,v,z){return [u,y+v*c-z*s,H+v*s+z*c];}
      const rear=-1,fore=D+2,l=x-2,r=-x+2;

      const top=[hinge(l,rear,LIP),hinge(r,rear,LIP),hinge(r,fore,LIP),hinge(l,fore,LIP)];
      const underside=[hinge(l,fore,0),hinge(r,fore,0),hinge(r,rear,0),hinge(l,rear,0)];
      face(top,lid,'#ae929d');face(underside,inside,'#a58b94');
      for(const [a,b,tex] of [[[l,fore],[r,fore],lip],[[l,rear],[l,fore],lipSide],[[r,fore],[r,rear],lipSide],[[r,rear],[l,rear],lip]]){
        face([hinge(...a,LIP),hinge(...b,LIP),hinge(...b,0),hinge(...a,0)],tex,'#735969');
      }
    }
    function animate(now){
      raf=0;draw(now);
      if(!gone&&opening&&now-opening<770)raf=requestAnimationFrame(animate);
    }
    function resize(){
      const bounds=native.getBoundingClientRect();
      width=native.clientWidth||bounds.width;height=native.clientHeight||bounds.height;
      dpr=Math.min(devicePixelRatio||1,2.5);
      if(width&&height){
        if(native.width!==Math.round(width*dpr))native.width=Math.round(width*dpr);
        if(native.height!==Math.round(height*dpr))native.height=Math.round(height*dpr);
        draw(performance.now());
      }
    }
    const observer=new ResizeObserver(resize);observer.observe(native);
    function open(){
      if(gone||opening||progress===1)return;
      if(reduced.matches){closedShake=0;progress=1;draw(performance.now());return;}
      opening=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(animate);
    }
    function reset(){
      cancelAnimationFrame(raf);raf=0;opening=0;progress=0;closedShake=0;released=0;arriving=[];draw(performance.now());
    }
    function originCorners(){
      draw(performance.now());
      const b=native.getBoundingClientRect();
      return corners.length&&width&&height?corners.map(([x,y])=>({x:b.x+x*b.width/width,y:b.y+y*b.height/height})):
        [{x:b.left,y:b.top},{x:b.right,y:b.top},{x:b.right,y:b.bottom},{x:b.left,y:b.bottom}];
    }
    function origin(){
      const p=originCorners(),xs=p.map(q=>q.x),ys=p.map(q=>q.y);
      return new DOMRect(Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
    }
    function motionChanged(){
      if(reduced.matches&&opening){cancelAnimationFrame(raf);raf=opening=0;progress=1;draw(performance.now());}
    }
    reduced.addEventListener('change',motionChanged);
    print();resize();
    for(const [key,url] of Object.entries({hello:'shaw-fofo-hello.webp',grad:'shaw-fofo-graduation.webp',campus:'shaw-campus.webp'})){
      assets[key].onload=queuePrint;assets[key].src=url;
    }
    return {
      update:resize,open,reset,origin,originCorners,setCover,
      setLid(fraction){
        cancelAnimationFrame(raf);raf=opening=0;closedShake=0;progress=clamp(fraction);draw(performance.now());
      },
      receive(remaining,incoming){
        released=remaining;arriving=incoming;draw(performance.now());
      },
      cardFace(index){return cards?.[index];},
      mouth(){
        const b=native.getBoundingClientRect();
        return width&&height?mouth.map(([x,y])=>({x:b.x+x*b.width/width,y:b.y+y*b.height/height})):[];
      },
      face(){return cards?.[Math.min(released,cards.length-1)];},
      release(){released=Math.min(5,released+1);draw(performance.now());},
      shake(amount){if(!opening&&progress===0){closedShake=reduced.matches?0:Math.max(-1,Math.min(1,amount));draw(performance.now());}},
      destroy(){gone=true;cancelAnimationFrame(raf);cancelAnimationFrame(printing);observer.disconnect();reduced.removeEventListener('change',motionChanged);
        if(pendingCover)pendingCover.onload=pendingCover.onerror=null;
        defaultCampus.onload=null;
        for(const img of Object.values(assets))img.onload=null;native.remove();}
    };
  }
  window.ShawPostboxModel={mount};
})();
