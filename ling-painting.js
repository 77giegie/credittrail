(() => {
  'use strict';
  const width = 1080, height = 460.6875;

  // The mesh covers the painted silhouette with room for the antlers and plume to travel.
  function makeMesh() {
    const left = 548, bottom = 398, columns = 133, rows = 100;
    const positions = new Float32Array((columns + 1) * (rows + 1) * 2);
    const indices = new Uint16Array(columns * rows * 6);
    let i = 0, k = 0;
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= columns; col++) {
        positions[i++] = left + (width - left) * col / columns;
        positions[i++] = bottom * row / rows;
        if (col < columns && row < rows) {
          const a = row * (columns + 1) + col, b = a + columns + 1;
          indices.set([a,b,a+1, a+1,b,b+1],k);
          k += 6;
        }
      }
    }
    return {positions, indices};
  }
  const fragment = `
    precision highp float;
    uniform sampler2D uActor;
    uniform float uBlink;
    varying vec2 vUv;
    const vec2 sheet=vec2(1080.,460.6875);
    // A lid grows down over the iris without altering the iris itself. Use the
    // light fur painted above each eye for the moving lid and its native ink
    // colour for the fine curved lash. Corners stay pinned to the original art.
    vec3 lid(vec3 ink,vec2 point,vec2 center,vec2 axis,float halfWidth,float top,float bottom) {
      vec2 normal=vec2(-axis.y,axis.x);
      vec2 d=point-center;
      float x=dot(d,axis), y=dot(d,normal), u=x/halfWidth;
      if(abs(u)>=1.) return ink;
      float bow=sqrt(max(0.,1.-u*u));
      float upper=-top*bow, lower=bottom*bow;
      if(y<upper-2. || y>lower+2.) return ink;
      float crease=(.55*bottom+.45)*bow*bow;
      float edge=mix(upper,crease,uBlink), bottomEdge=mix(lower,crease,uBlink);
      float upperLid=1.-smoothstep(edge-.32,edge+.38,y);
      float lowerLid=smoothstep(bottomEdge-.32,bottomEdge+.38,y);
      float mask=smoothstep(upper-2.,upper+.55,y)*(1.-smoothstep(lower+.1,lower+2.,y))
        *min(1.,upperLid+lowerLid)*smoothstep(0.,.23,bow)*smoothstep(0.,.14,uBlink);
      // Pick the light, nearby cheek fur. Sampling directly above the lash
      // would pick up its dark outline and the turquoise forehead markings.
      vec2 fur=center+vec2(.44*x-1.3,bottom+6.7+.14*y);
      vec3 light=texture2D(uActor,fur/sheet).rgb;
      float shade=.994-.052*exp(-.52*abs(edge-y));
      vec3 skin=light*shade;
      float outer=normal.x<0. ? -u : u;
      float thickness=(.44+.63*bow)*(.96+.18*outer);
      float lash=(1.-smoothstep(.15*bow,thickness,abs(edge-y)))*smoothstep(.04,.70,bow);
      return mix(ink,mix(skin,vec3(.30,.236,.196),lash*.90),mask);
    }
    void main() {
      vec4 texel=texture2D(uActor,vUv);
      if(texel.a==0.) discard;
      vec3 ink=texel.rgb;
      if(uBlink>0.) {
        vec2 p=vUv*sheet;
        if(p.x>661. && p.x<725. && p.y>113. && p.y<141.) {
          ink=lid(ink,p,vec2(679.55,127.65),vec2(.863,.505),14.9,8.65,7.8);
          ink=lid(ink,p,vec2(712.5,127.35),vec2(.582,-.813),11.7,5.9,3.9);
        }
      }
      gl_FragColor=vec4(ink,texel.a);
    }`;

  function renderer(gl, actor) {
    const owned = [];
    function own(value, release) {
      if (!value) throw Error('Unavailable Bai Ze rendering resource');
      owned.push(() => release.call(gl, value));
      return value;
    }
    function destroy() { while (owned.length) owned.pop()(); }
    try {
      const vertex = `
        attribute vec2 aPosition;
        uniform vec4 uView;
        uniform float uJoinedEdge;
        varying vec2 vUv;
        ${window.LingActorMotion.vertex}
        void main() {
          vec2 point = actorPosition(aPosition);
          // Pin the narrow seam where the opening's hand-finished plume joins.
          point = mix(point,aPosition,uJoinedEdge*smoothstep(1059.,1077.,aPosition.x));
          vec2 xy = (point - uView.xy) / uView.zw;
          gl_Position = vec4(xy.x*2.-1., 1.-xy.y*2., 0., 1.);
          vUv = aPosition / vec2(1080.,460.6875);
        }`;
      const program = own(gl.createProgram(), gl.deleteProgram);
      for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader = own(gl.createShader(type), gl.deleteShader);
        gl.shaderSource(shader,source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program,shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      gl.useProgram(program);
      const {positions,indices} = makeMesh();
      function buffer(target,data) {
        gl.bindBuffer(target,own(gl.createBuffer(),gl.deleteBuffer));
        gl.bufferData(target,data,gl.STATIC_DRAW);
      }
      buffer(gl.ARRAY_BUFFER,positions);
      buffer(gl.ELEMENT_ARRAY_BUFFER,indices);
      const loc = gl.getAttribLocation(program,'aPosition');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,own(gl.createTexture(),gl.deleteTexture));
      for (const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
      for (const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
      // Premultiplied texels keep the antialiased pale hairs clean over the dark ridge.
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,actor);
      gl.uniform1i(gl.getUniformLocation(program,'uActor'),0);
      gl.clearColor(0,0,0,0);
      const view = gl.getUniformLocation(program,'uView');
      const joined = gl.getUniformLocation(program,'uJoinedEdge');
      const pose = window.LingActorMotion.bind(gl,program);
      return {destroy, draw(time,arrival,kind,progress,joinedEdge) {
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
        gl.uniform4f(view,0,0,width,height);
        gl.uniform1f(joined,joinedEdge);
        pose(time,arrival,kind,progress);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      }};
    } catch (error) { destroy(); throw error; }
  }

  function mount(canvas, original) {
    const events = new AbortController(), listen = {signal:events.signal};
    const phone = matchMedia('(max-width:640px)');
    const quiet = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
    const backdrop = new Image(), actor = new Image();
    backdrop.className = 'ling-ridge-still';
    actor.className = 'ling-actor-still';
    backdrop.alt = actor.alt = '';
    backdrop.src = 'ling-ridge-still.webp';
    actor.src = 'ling-baize-actor.webp';
    // All renderers share one sheet. Only the camera framing changes between
    // the full landscape and the cropped illustration in the course atlas.
    const viewport = document.createElement('div'), plane = document.createElement('div');
    viewport.className = 'ling-actor-viewport';
    viewport.setAttribute('aria-hidden','true');
    plane.className = 'ling-actor-plane';
    canvas.before(backdrop,viewport);
    viewport.append(plane);
    plane.append(actor,canvas);
    function framing() {
      const rect = original.getBoundingClientRect();
      const scale = Math.max(rect.width/width,rect.height/height);
      return {rect,scale,x:rect.left+(rect.width-width*scale)*(phone.matches?1:.5),
        y:rect.top+(rect.height-height*scale)*(phone.matches?.03:.08)};
    }
    function place(x,y,scale) {
      plane.style.transform = 'translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    }
    function home() {
      const {rect,x,y,scale} = framing();
      place(x-rect.left,y-rect.top,scale);
    }
    home();
    let dead = false, visible = true, gl, core, raf = 0, last = null, time = 0;
    let arrival = 0, joinedEdge = 0, reaction = null, reactionProgress = 0, flipbook;
    function sizeBuffer() {
      if (!actor.naturalWidth) return;
      // Size against the settled painting, independent of the moving camera.
      // Reallocating the drawing buffer on every scale step makes fur shimmer.
      const scale = framing().scale;
      const density = phone.matches ? 3 : window.devicePixelRatio||1;
      const dw = Math.min(actor.naturalWidth,Math.max(1,Math.ceil(width*scale*density)));
      const dh = Math.max(1,Math.round(dw*height/width));
      if (canvas.width!==dw || canvas.height!==dh) { canvas.width=dw; canvas.height=dh; }
    }
    function draw(now) {
      if (!core || dead || !visible || document.hidden) return;
      if (last!==null && !quiet.matches) time += Math.min(.09,Math.max(0,(now-last)/1000));
      last = now;
      core.draw(quiet.matches ? 0 : time, quiet.matches ? 0 : arrival,
        quiet.matches ? null : reaction,reactionProgress,joinedEdge);
    }
    function frame(now) {
      raf=0;
      draw(now);
      if (!quiet.matches) wake();
    }
    function wake() {
      if (!raf && !dead && core && visible && !document.hidden) raf=requestAnimationFrame(frame);
    }
    function pause() { cancelAnimationFrame(raf); raf=0; last=null; }
    function install() {
      if (!gl || gl.isContextLost()) return false;
      try {
        sizeBuffer();
        core=renderer(gl,actor);
        draw(performance.now());
        canvas.dataset.paintEngine='webgl';
        flipbook?.destroy();
        flipbook=null;
        actor.hidden=true;
        wake();
        return true;
      } catch {
        core?.destroy();
        core=null;
        return false;
      }
    }
    function useFrames() {
      canvas.dataset.paintEngine='frames';
      actor.hidden=false;
      if (!flipbook) flipbook=window.LingActorFrames.mount(actor);
    }
    function syncFrames() {
      if (!flipbook) return;
      if (quiet.matches || !visible || document.hidden) flipbook.rest();
      else if (reaction) flipbook.play(reaction);
      else if (arrival>0 && arrival<1) flipbook.play('arrival');
      else flipbook.idle();
    }
    const resize = new ResizeObserver(() => {
      sizeBuffer();
      if (!viewport.classList.contains('ling-poem')) home();
      draw(performance.now());
      wake();
    });
    resize.observe(original);
    const intersection = new IntersectionObserver(([entry]) => {
      visible=entry.isIntersecting;
      if (visible) wake(); else pause();
      syncFrames();
    });
    intersection.observe(viewport);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pause(); else wake();
      syncFrames();
    },listen);
    for (const query of [phone,quiet]) query.addEventListener('change',() => {wake(); syncFrames();},listen);
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      pause();
      core=null;
      useFrames();
      syncFrames();
    },listen);
    canvas.addEventListener('webglcontextrestored', () => { if (!dead && !install()) useFrames(); },listen);
    const ready = (async () => {
      try {
        await Promise.all([actor.decode(),backdrop.decode()]);
        if (dead) return false;
        try {
          gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,depth:false,stencil:false,antialias:false});
        } catch { gl=null; }
        if (gl && 'drawingBufferColorSpace' in gl) gl.drawingBufferColorSpace='srgb';
        if (!install()) {useFrames(); syncFrames();}
        return true;
      } catch { return false; }
    })();
    return {ready,viewport,framing,place,home,
      joinPlume(weight) {joinedEdge=weight;},
      prepare(kind) {
        if (quiet.matches) return;
        if (!canvas.dataset.paintEngine) return ready.then(() => flipbook?.prepare(kind));
        return flipbook?.prepare(kind);
      },
      setProgress(p) {arrival=Math.max(0,Math.min(1,p));syncFrames();wake();},
      setReaction(kind,p) {reaction=kind;reactionProgress=Math.max(0,Math.min(1,p));syncFrames();wake();},
      destroy() {
        dead=true;
        pause();events.abort();intersection.disconnect();resize.disconnect();
        flipbook?.destroy();core?.destroy();gl?.getExtension('WEBGL_lose_context')?.loseContext();
        viewport.remove();backdrop.remove();
        delete canvas.dataset.paintEngine;
      }
    };
  }
  window.LingPainting={mount};
})();
