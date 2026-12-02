(() => {
  'use strict';
  const names=['body','rear-arm','rear-primary','front-arm','front-primary'];
  const scriptUrl=document.currentScript.src;
  const between=(lo,hi) => lo+Math.random()*(hi-lo);
  let feathers;

  function loadFeathers() {
    if (!feathers) {
      feathers=Promise.all(names.map(async name => {
        const image=new Image(540,360);
        image.alt='';
        image.draggable=false;
        image.src=new URL('harmonia-gull-'+name+'.webp',scriptUrl).href;
        await image.decode();
        return [name,image];
      })).then(parts => Object.fromEntries(parts)).catch(error => {
        feathers=null;
        throw error;
      });
    }
    return feathers;
  }

  function buildRig(art) {
    const rig=document.createElement('span');
    rig.className='ha-wing-rig';
    for (const side of ['rear','front']) {
      const arm=document.createElement('span');
      arm.className='ha-wing-arm ha-wing-'+side;
      const inner=art[side+'-arm'].cloneNode();
      const tip=art[side+'-primary'].cloneNode();
      tip.className='ha-wing-tip';
      arm.append(inner,tip);
      if (side==='front') rig.append(art.body.cloneNode());
      rig.append(arm);
    }
    return rig;
  }

  function mount(flock,quiet) {
    const birds=['near','lead','far'].map(key=>flock.querySelector('.ha-gull-'+key)).filter(Boolean);
    const events=new AbortController();
    const listen={signal:events.signal};
    let ready=false, loading=false, timer=0, due=[];
    const running=()=>!document.hidden && !quiet.matches && !events.signal.aborted;

    function stop() {
      clearTimeout(timer);
      for (const bird of birds) delete bird.dataset.wingbeat;
    }
    function nextBeat() {
      if (!running() || !birds.length) return;
      const index=due.indexOf(Math.min(...due));
      timer=setTimeout(()=>{
        if (!running()) return;
        const bird=birds[index];
        const tempo=between(800,965);
        const count=Math.random()<.40 ? 2 : 1;
        bird.style.setProperty('--ha-beat-time',tempo+'ms');
        bird.style.setProperty('--ha-beat-count',String(count));
        bird.dataset.wingbeat='';
        const duration=tempo*count;
        due[index]=performance.now()+duration+between(8200,14500);
        timer=setTimeout(()=>{
          delete bird.dataset.wingbeat;
          timer=setTimeout(nextBeat,650);
        },duration);
      },Math.max(0,due[index]-performance.now()));
    }
    function sync() {
      stop();
      if (!running()) return;
      if (!ready) {
        if (loading) return;
        loading=true;
        loadFeathers().then(art=>{
          if (events.signal.aborted) return;
          for (const bird of birds) {
            bird.append(buildRig(art));
            bird.dataset.wingRig='';
          }
          ready=true;sync();
        }).catch(()=>{loading=false;});
        return;
      }
      const now=performance.now();
      due=[now+between(2100,2700),now+between(5600,7400),now+between(9400,11500)].slice(0,birds.length);
      nextBeat();
    }
    quiet.addEventListener('change',sync,listen);
    document.addEventListener('visibilitychange',sync,listen);
    sync();
    return {destroy() {
      events.abort();stop();
      for (const bird of birds) {
        bird.querySelector('.ha-wing-rig')?.remove();
        delete bird.dataset.wingRig;
        bird.style.removeProperty('--ha-beat-time');
        bird.style.removeProperty('--ha-beat-count');
      }
    }};
  }
  window.HarmoniaGullFlight={mount};
})();
