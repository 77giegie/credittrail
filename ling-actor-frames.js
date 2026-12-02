// Transparent frames rendered from the same puppet for devices without WebGL.
(() => {
  'use strict';
  function mount(still) {
    const frame = new Image();
    frame.alt = '';
    frame.className = 'ling-actor-frames';
    frame.hidden = true;
    still.after(frame);
    const clips = new Map();
    const cancel = new AbortController();
    let active = null, url, serial = 0;
    let idleSession = 0, idling = false, idleTimer = 0, cue = 0;
    // These alpha-only takes each start and finish in the original painted pose.
    // Leave different lengths of stillness between them, as an animal at rest would.
    const idleCues = [
      ['blink', 1400, 1160], ['listen', 1050, 1380], ['breath', 2050, 1660],
      ['blink', 1600, 1160], ['breath', 2600, 1660], ['listen', 1950, 1380]
    ];
    function stopClip() {
      if (!active) return;
      serial++;
      active = null;
      still.hidden = false;
      frame.hidden = true;
      frame.removeAttribute('src');
      if (url) URL.revokeObjectURL(url);
      url = null;
    }
    function prepare(kind) {
      if (!clips.has(kind)) {
        const path='ling-pose-'+kind+'.webp';
        let clip;
        if (location.protocol==='file:') {
          const image=new Image();
          image.src=path;
          clip=image.decode().then(()=>image.src);
        } else {
          clip=fetch(path,{signal:cancel.signal}).then(response => {
            if (!response.ok) throw Error('Unavailable Bai Ze pose');
            return response.blob();
          });
        }
        clips.set(kind,clip.catch(() => { clips.delete(kind); return null; }));
      }
      return clips.get(kind);
    }
    async function showClip(kind) {
      if (kind === active) return;
      stopClip();
      active = kind;
      const request = ++serial;
      try {
        const clip = await prepare(kind);
        if (!clip) return;
        if (request !== serial) return;
        // A fresh URL starts a new WebP timeline even on consecutive revisits.
        if (typeof clip==='string') {
          frame.src=clip+'?play='+request;
        } else {
          url=URL.createObjectURL(clip);
          frame.src=url;
        }
        await frame.decode();
        if (request !== serial) return;
        frame.hidden = false;
        still.hidden = true;
      } catch {
        if (request === serial) clips.delete(kind);
      }
    }
    function rest() {
      idling = false;
      idleSession++;
      clearTimeout(idleTimer);
      stopClip();
    }
    function play(kind) {
      if (idling) rest();
      return showClip(kind);
    }
    function idle() {
      if (idling) return;
      stopClip();
      idling = true;
      const session = ++idleSession;
      function schedule() {
        const [kind, wait, length] = idleCues[cue];
        idleTimer = setTimeout(async () => {
          await showClip(kind);
          if (session !== idleSession) return;
          idleTimer = setTimeout(() => {
            stopClip();
            cue = (cue + 1) % idleCues.length;
            schedule();
          }, length);
        }, wait);
      }
      schedule();
    }
    return {prepare,play,idle,rest,destroy() {
      rest(); cancel.abort(); clips.clear(); frame.remove();
    }};
  }
  window.LingActorFrames={mount};
})();
