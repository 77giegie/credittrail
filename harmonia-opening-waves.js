// The three transparent impressions share a registered 1942 × 809 artboard.
// Gesture coordinates, travel delays and deformation distances below are in CSS pixels.
(() => {
  'use strict';
  const paperWidth = 1942, paperHeight = 809;
  const layers = ['distance', 'far', 'middle', 'near'];
  // Height of the carved foam ridges at evenly spaced longitudes in the print.
  const crests = [
    [.477,.465,.497,.485,.477,.483,.499,.483,.483,.483,.502,.498,.489,.489,.489,.483,.486,.493,.491,.491,.483],
    [.545,.539,.556,.572,.557,.575,.595,.625,.618,.632,.601,.593,.587,.592,.600,.611,.643,.638,.597,.566,.561],
    [.896,.886,.852,.839,.844,.890,.906,.933,.934,.948,.990,.990,.981,.963,.896,.867,.878,.864,.832,.822,.766]
  ];
  const clamp = (x, low, high) => Math.max(low,Math.min(high,x));
  function crestAt(row, u) {
    const a = crests[row], position = clamp(u,0,1)*(a.length-1);
    const left = Math.min(a.length-2,Math.floor(position));
    return a[left]+(a[left+1]-a[left])*(position-left);
  }
  function strength(row,v,peak) {
    // The ridge and the water immediately beneath the finger travel together.
    // Submerged ink keeps more of its amplitude until the foot of the print.
    const spread=[.10,.17,.19][row];
    const d=(v-peak)*(v>peak?.60:1)/spread;
    return Math.exp(-.5*d*d)*clamp((1-v)/.043,0,1);
  }
  function readMasks(images) {
    const sampler=document.createElement('canvas');
    sampler.width=486;sampler.height=202;
    const g=sampler.getContext('2d',{willReadFrequently:true});
    if(!g)return null;
    return images.slice(1).map(image=>{
      g.clearRect(0,0,sampler.width,sampler.height);
      g.drawImage(image,0,0,sampler.width,sampler.height);
      const {data}=g.getImageData(0,0,sampler.width,sampler.height);
      const alpha=new Uint8Array(sampler.width*sampler.height);
      for(let i=0;i<alpha.length;i++)alpha[i]=data[i*4+3];
      return {alpha,w:sampler.width,h:sampler.height};
    });
  }

  function measure(container) {
    const {width:w, height:h, left, top} = container.getBoundingClientRect();
    // Match the CSS poster, including its bleed and 49% background-position.
    const scale = Math.max(w*1.08/paperWidth,h*1.06/paperHeight);
    const iw = paperWidth*scale, ih = paperHeight*scale;
    const x = -.04*w+(w*1.08-iw)*.49, y = -.03*h+(h*1.06-ih)*.49;
    const bleed = Math.ceil(Math.max(55,scale*55));
    const cols = clamp(Math.ceil((w+2*bleed)/14),32,146);
    const rows = clamp(Math.ceil((h+2*bleed)/32),16,50);
    const step = (w+2*bleed)/cols;
    const density = Math.min(devicePixelRatio || 1,2,Math.sqrt(2700000/Math.max(1,w*h)));
    return {w,h,left,top,scale,iw,ih,x,y,bleed,cols,rows,step,density};
  }

  function newCanvas() {
    const canvas = document.createElement('canvas');
    canvas.className = 'ha-ocean-surface';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none;visibility:hidden';
    return canvas;
  }

  // The mesh is dense in X where the hand bends the ridge. Its lower rows
  // approach rest, so lifting a crest also reveals the painting underneath.
  function useGL(canvas,images) {
    const gl = canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false});
    if (!gl) throw Error('No WebGL surface');
    const program = gl.createProgram();
    const vertex = `attribute vec4 vertex;
      attribute float strength; attribute vec2 flow;
      uniform vec2 viewport; varying vec2 uv;
      void main() {
        uv=vertex.zw;
        vec2 p=(vertex.xy+flow*strength)/viewport;
        gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
      }`;
    const fragment = `precision highp float; varying vec2 uv; uniform sampler2D ink;
      void main() { gl_FragColor=texture2D(ink,uv); }`;
    const shaders = [];
    const buffers = [];
    const textures = [];
    function dispose() {
      buffers.forEach(b => gl.deleteBuffer(b));
      textures.forEach(tex => gl.deleteTexture(tex));
      shaders.forEach(s => gl.deleteShader(s));
      gl.deleteProgram(program);
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    const makeBuffer = () => {const b=gl.createBuffer();buffers.push(b);return b;};
    try {
      for (const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader = gl.createShader(kind);shaders.push(shader);
        gl.shaderSource(shader,source);gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error('Ocean shader unavailable');
        gl.attachShader(program,shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error('Ocean mesh unavailable');
      gl.useProgram(program);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      for (const img of images) {
        const texture=gl.createTexture();textures.push(texture);
        gl.bindTexture(gl.TEXTURE_2D,texture);
        for (const side of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,side,gl.CLAMP_TO_EDGE);
        for (const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      }
      if (gl.getError()!==gl.NO_ERROR) throw Error('Ocean texture upload failed');
      const vertexLoc=gl.getAttribLocation(program,'vertex'), strengthLoc=gl.getAttribLocation(program,'strength');
      const flowLoc=gl.getAttribLocation(program,'flow'), viewport=gl.getUniformLocation(program,'viewport');
      const mesh=images.map(makeBuffer), flowBuffer=makeBuffer(), indexBuffer=makeBuffer();
      let offsets,indexCount,verticesPerColumn;
      function resize(s) {
        canvas.width=Math.max(1,Math.round(s.w*s.density));canvas.height=Math.max(1,Math.round(s.h*s.density));
        gl.viewport(0,0,canvas.width,canvas.height);gl.uniform2f(viewport,s.w,s.h);
        verticesPerColumn=s.rows+1;
        const count=(s.cols+1)*verticesPerColumn;
        const data=new Float32Array(count*5);
        offsets=new Float32Array(count*2);
        const indices=new Uint16Array(s.cols*s.rows*6);
        let at=0;
        for (let c=0;c<s.cols;c++) for (let r=0;r<s.rows;r++) {
          const a=c*verticesPerColumn+r,b=a+verticesPerColumn;
          indices.set([a,b,a+1,b,b+1,a+1],at);at+=6;
        }
        indexCount=indices.length;
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
        for(let layer=0;layer<mesh.length;layer++) {
          for(let c=0;c<=s.cols;c++) {
            const px=c*s.step-s.bleed,u=(px-s.x)/s.iw;
            const peak=layer ? crestAt(layer-1,u) : 0;
            for(let r=0;r<=s.rows;r++) {
              const py=(s.h+2*s.bleed)*r/s.rows-s.bleed,v=(py-s.y)/s.ih;
              const weight=layer ? strength(layer-1,v,peak) : 0;
              data.set([px,py,u,v,weight],5*(c*verticesPerColumn+r));
            }
          }
          gl.bindBuffer(gl.ARRAY_BUFFER,mesh[layer]);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,flowBuffer);gl.bufferData(gl.ARRAY_BUFFER,offsets.byteLength,gl.DYNAMIC_DRAW);
      }
      function draw(bands) {
        for(let layer=0;layer<mesh.length;layer++) {
          gl.bindTexture(gl.TEXTURE_2D,textures[layer]);
          gl.bindBuffer(gl.ARRAY_BUFFER,mesh[layer]);
          gl.enableVertexAttribArray(vertexLoc);gl.vertexAttribPointer(vertexLoc,4,gl.FLOAT,false,20,0);
          gl.enableVertexAttribArray(strengthLoc);gl.vertexAttribPointer(strengthLoc,1,gl.FLOAT,false,20,16);
          if(layer) {
            const band=bands[layer-1];
            for(let c=0;c<band.x.length;c++) {
              const dx=band.x[c],dy=band.y[c];
              for(let r=0;r<verticesPerColumn;r++) {
                const i=2*(c*verticesPerColumn+r);
                offsets[i]=dx;offsets[i+1]=dy;
              }
            }
            gl.bindBuffer(gl.ARRAY_BUFFER,flowBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,offsets);
            gl.enableVertexAttribArray(flowLoc);gl.vertexAttribPointer(flowLoc,2,gl.FLOAT,false,0,0);
          } else {
            gl.disableVertexAttribArray(flowLoc);gl.vertexAttrib2f(flowLoc,0,0);
          }
          gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,0);
        }
      }
      return {resize,draw,dispose,kind:'webgl'};
    } catch(error) {dispose();throw error;}
  }

  // With GPU acceleration unavailable, draw only the visible strips. Shared
  // integer output boundaries keep the paper from showing through column seams.
  function use2D(canvas,images) {
    const ctx=canvas.getContext('2d',{alpha:false});
    if (!ctx) return null;
    let s;
    function resize(size) {
      s=size;const d=Math.min(s.density,1.5);
      canvas.width=Math.max(1,Math.round(s.w*d));canvas.height=Math.max(1,Math.round(s.h*d));
    }
    function draw(bands) {
      const d=canvas.width/s.w,dy=canvas.height/s.h;
      ctx.setTransform(d,0,0,dy,0,0);ctx.drawImage(images[0],s.x,s.y,s.iw,s.ih);
      bands.forEach((band,l)=>{
        const lowerBleed=Math.max(1,s.y+s.ih-s.h-1);
        const rise=y=>l===2 && y<0 ? lowerBleed*Math.tanh(y/lowerBleed) : y;
        for(let c=0;c<s.cols;c++) {
          const x=c*s.step-s.bleed;
          const x0=Math.round((x+band.x[c])*d)/d,x1=Math.round((x+s.step+band.x[c+1])*d)/d;
          if (x1<=0||x0>=s.w||x1<=x0) continue;
          const leftRise=rise(band.y[c]);
          const slope=(rise(band.y[c+1])-leftRise)/(x1-x0);
          ctx.setTransform(d,dy*slope,0,dy,d*x0,dy*(s.y+leftRise));
          ctx.drawImage(images[l+1],(x-s.x)/s.scale,0,s.step/s.scale,paperHeight,0,0,x1-x0,s.ih);
        }
      });
    }
    return {draw,resize,dispose(){},kind:'2d'};
  }

  function mount(container,quiet) {
    let size=measure(container), bands=[], frame=0, lastTime=0;
    let gesture=null, history=[], dead=false, backend=null, images, masks, canvas=newCanvas();
    const events=new AbortController();
    const listen={signal:events.signal};
    container.append(canvas);

    function resize() {
      size=measure(container);
      bands=crests.map(()=>({
        x:new Float32Array(size.cols+1),y:new Float32Array(size.cols+1),
        vx:new Float32Array(size.cols+1),vy:new Float32Array(size.cols+1)
      }));
      gesture=null;history=[];lastTime=0;cancelAnimationFrame(frame);frame=0;
      if(backend && size.w && size.h) {backend.resize(size);backend.draw(bands);}
    }

    function sampleFor(layer,now) {
      for(let i=history.length-1;i>=0;i--) {
        const sample=history[i];
        if(now>=sample.time+sample.stroke.delays[layer]) return sample;
      }
      return null;
    }
    function animate(now) {
      frame=0;
      if(!backend||dead||quiet.matches||document.hidden||!history.length) return;
      const dt=clamp((now-lastTime)/1000,.004,.032);
      lastTime=now;
      let moving=false;
      for(let l=0;l<3;l++) {
        const band=bands[l],sample=sampleFor(l,now);
        const direct=sample?.held && l===sample.stroke.hit;
        const gain=sample ? [1,.58,.36][Math.abs(l-sample.stroke.hit)] : 0;
        for(let c=0;c<=size.cols;c++) {
          let tx=0,ty=0;
          if(sample?.held) {
            const u=(c*size.step-size.bleed-sample.center)/sample.stroke.radius;
            if(Math.abs(u)<1.60) {
              const peak=Math.exp(-2.7*u*u);
              const trailing=u+.95*Math.sign(sample.sway);
              const edge=clamp((1.60-Math.abs(u))/.55,0,1);
              const taper=edge*edge*(3-2*edge);
              tx=sample.sway*peak*gain*taper;
              ty=sample.lift*gain*taper*(-peak+.18*Math.exp(-6*trailing*trailing));
            }
          }
          let x=band.x[c],y=band.y[c],vx=band.vx[c],vy=band.vy[c];
          if(direct) {
            // The ridge being held follows on this paint, including reversals.
            const rate=1-Math.exp(-dt*85);
            vx=clamp((tx-x)*rate/dt,-430,430);vy=clamp((ty-y)*rate/dt,-430,430);
            x+=(tx-x)*rate;y+=(ty-y)*rate;
          } else {
            // Two short spring steps remain stable on displays with uneven frames.
            const step=dt/2,omega=sample?.held?27:19;
            for(let k=0;k<2;k++) {
              vx+=((tx-x)*omega*omega-1.42*omega*vx)*step;
              vy+=((ty-y)*omega*omega-1.42*omega*vy)*step;
              x+=vx*step;y+=vy*step;
            }
          }
          if(Math.abs(x-tx)+Math.abs(y-ty)+.04*(Math.abs(vx)+Math.abs(vy))<.055) {
            x=tx;y=ty;vx=vy=0;
          } else {moving=true;}
          band.x[c]=x;band.y[c]=y;band.vx[c]=vx;band.vy[c]=vy;
        }
      }
      backend.draw(bands);
      while(history.length>2 && history[1].time<now-450) history.shift();
      if(moving || now<history[history.length-1].time+340) frame=requestAnimationFrame(animate);
      else if(!gesture) history=[];
    }
    function schedule() {
      if(!frame && backend && !quiet.matches && !document.hidden) {
        lastTime=performance.now()-12;frame=requestAnimationFrame(animate);
      }
    }
    function selectInk(stroke) {
      const {x,y}=stroke;
      const u=(x-size.x)/size.iw;
      const heights=crests.map((_,i)=>size.y+crestAt(i,u)*size.ih);
      let hit=0;
      for(let i=1;i<3;i++)if(Math.abs(heights[i]-y)<Math.abs(heights[hit]-y))hit=i;
      // Inspect the topmost real ink, accounting for a wave still in motion on
      // a second grab. In sky or clear water the nearest crest accepts the pull.
      if(masks)for(let i=2;i>=0;i--) {
        let px=x,py=y;
        for(let pass=0;pass<2;pass++) {
          const c=clamp((px+size.bleed)/size.step,0,size.cols-.001);
          const k=Math.floor(c),fraction=c-k;
          const dx=bands[i].x[k]*(1-fraction)+bands[i].x[k+1]*fraction;
          const dy=bands[i].y[k]*(1-fraction)+bands[i].y[k+1]*fraction;
          const weight=backend?.kind==='2d'?1:strength(i,(py-size.y)/size.ih,crestAt(i,(px-size.x)/size.iw));
          px=x-dx*weight;py=y-dy*weight;
        }
        const m=masks[i];
        const column=clamp(Math.floor((px-size.x)/size.iw*m.w),0,m.w-1);
        const row=clamp(Math.floor((py-size.y)/size.ih*m.h),0,m.h-1);
        if(m.alpha[row*m.w+column]>85) {hit=i;break;}
      }
      stroke.hit=hit;
      stroke.delays=heights.map((v,i)=>i===hit?0:clamp(74+Math.abs(v-heights[hit])/size.ih*465,92,300));
    }
    function press(clientX,clientY) {
      if(dead||quiet.matches||!size.w||!size.h)return;
      gesture={x:clientX-size.left,y:clientY-size.top,radius:clamp(size.w*.19,92,245)};
      selectInk(gesture);
      drag(clientX,clientY);
    }
    function drag(clientX,clientY) {
      if(!gesture||dead||quiet.matches)return;
      const dx=clientX-size.left-gesture.x,dy=clientY-size.top-gesture.y;
      const cap=Math.min(47*size.scale,size.w*.145);
      const sway=cap*Math.tanh(dx/cap);
      const liftCap=Math.min(40*size.scale,Math.max(25,size.w*.081));
      const lift=clamp(liftCap*Math.tanh(Math.abs(dx)/(liftCap*1.15))-dy*.14,-liftCap*.2,liftCap*1.08);
      const center=gesture.x+dx-sway;
      history.push({stroke:gesture,time:performance.now(),held:true,center,sway,lift});
      schedule();
    }
    function release() {
      if(!gesture)return;
      history.push({stroke:gesture,time:performance.now(),held:false});
      gesture=null;schedule();
    }
    function reset() {
      cancelAnimationFrame(frame);frame=0;lastTime=0;history=[];gesture=null;
      bands.forEach(band=>Object.values(band).forEach(a=>a.fill(0)));
      backend?.draw(bands);
    }

    function attach(force2D=false) {
      if(dead)return;
      try {
        if(!force2D) backend=useGL(canvas,images);
      } catch { /* Switch to the same layered artwork on a 2D surface. */ }
      if(!backend) {
        const replacement=newCanvas();
        canvas.replaceWith(replacement);canvas=replacement;
        backend=use2D(canvas,images);
      }
      if(!backend) return;
      if (size.w!==container.clientWidth || size.h!==container.clientHeight) resize();
      else {backend.resize(size);backend.draw(bands);}
      const readyCanvas=canvas;
      canvas.addEventListener('webglcontextlost',event=>{
        event.preventDefault();
        if(dead||readyCanvas!==canvas)return;
        backend.dispose();backend=null;attach(true);
      },listen);
      canvas.style.visibility='visible';
      container.dataset.oceanReady=backend.kind;
      if(history.length) schedule();
    }
    const resizeObserver=new ResizeObserver(()=>{
      if(size.w!==container.clientWidth||size.h!==container.clientHeight)resize();
    });
    resizeObserver.observe(container);
    quiet.addEventListener('change',reset,listen);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();},listen);
    resize();
    Promise.all(layers.map(name=>{
      const image=new Image();image.src='harmonia-opening-'+name+'.webp';
      return image.decode().then(()=>image);
    })).then(plates=>{
      if(dead)return;
      images=plates;
      try {masks=readMasks(plates);} catch { /* The carved crest positions also work without pixel readback. */ }
      if(gesture)selectInk(gesture);
      attach();
    }).catch(()=>{ /* The original print remains visible if a plate is unavailable. */ });

    return {press,drag,release,reset,destroy(){
      dead=true;cancelAnimationFrame(frame);events.abort();resizeObserver.disconnect();
      backend?.dispose();backend=null;images=null;masks=null;history=[];gesture=null;
      canvas.remove();delete container.dataset.oceanReady;
    }};
  }

  window.HarmoniaOpeningWaves={mount};
})();
