(() => {
  'use strict';
  // The six existing chapters stay on the first six white keys. Accidentals and
  // B remain available for playing a melody without changing the current chapter.
  const octave=[
    {pitch:'C',step:0,tab:'ledger',name:['课程账本','Course ledger'],short:'Log'},
    {pitch:'C♯',step:0,sharp:true},
    {pitch:'D',step:1,tab:'core',name:['大学核心','Core']},
    {pitch:'D♯',step:1,sharp:true},
    {pitch:'E',step:2,tab:'major',name:['主修','Major']},
    {pitch:'F',step:3,tab:'minor',name:['辅修','Minor']},
    {pitch:'F♯',step:3,sharp:true},
    {pitch:'G',step:4,tab:'cec',name:['国情教育','Civic education'],short:'Civic'},
    {pitch:'G♯',step:4,sharp:true},
    {pitch:'A',step:5,tab:'free',name:['自由选修','Free electives'],short:'Free'},
    {pitch:'A♯',step:5,sharp:true},
    {pitch:'B',step:6}
  ];
  const naturals=octave.filter(note=>!note.sharp);
  const frequency=index=>440*2**((index-9)/12);
  const soundKey='credittrail.eighth.piano-sound.v1';
  const t=(zh,en)=>window.CampusI18n.t(zh,en);
  function node(tag,cls){
    const n=document.createElement(tag);n.className=cls;return n;
  }
  function button(cls){
    const b=node('button',cls);b.type='button';return b;
  }

  function piano(Audio,onError){
    let ctx=null,wave=null,generation=0,disposed=false,parking=null;
    const voices=new Set();
    function prepare(){
      if(!ctx||ctx.state==='closed'){
        ctx=new Audio();
        wave=ctx.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,.43,.24,.11,.05,.025]));
      }
    }
    function warm(){
      if(ctx||!Audio||disposed||document.hidden)return;
      try{
        prepare();
        if(ctx.state==='running'){
          parking=ctx.suspend().catch(()=>{}).finally(()=>{parking=null;});
        }
      }catch{} // Browsers that require a gesture retry in play().
    }
    function strike(hz){
      const sounding=[...voices].filter(voice=>!voice.releasing);
      if(sounding.length>=12)sounding[0].release();
      const osc=ctx.createOscillator(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
      const start=ctx.currentTime,end=start+.72,quiet=.0001;
      osc.setPeriodicWave(wave);osc.frequency.value=hz;
      filter.type='lowpass';filter.Q.value=.45;
      filter.frequency.setValueAtTime(3400,start);
      filter.frequency.exponentialRampToValueAtTime(680,end);
      const level=gain.gain;
      level.setValueAtTime(quiet,start);
      level.linearRampToValueAtTime(.15,start+.009);
      level.exponentialRampToValueAtTime(.066,start+.09);
      level.exponentialRampToValueAtTime(quiet,end);
      osc.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
      const voice={
        releasing:false,
        release(){
          if(voice.releasing)return;
          voice.releasing=true;
          const now=ctx.currentTime;
          if(typeof level.cancelAndHoldAtTime==='function')level.cancelAndHoldAtTime(now);
          else{
            const age=Math.max(0,now-start);
            const amplitude=age<.009?quiet+(.15-quiet)*age/.009:
              age<.09?.15*(.066/.15)**((age-.009)/.081):.066*(quiet/.066)**(Math.min(age-.09,.63)/.63);
            level.cancelScheduledValues(now);level.setValueAtTime(amplitude,now);
          }
          level.exponentialRampToValueAtTime(quiet,now+.012);
          osc.stop(now+.015);
        },
        detach(){
          osc.onended=null;osc.disconnect();filter.disconnect();gain.disconnect();
          voices.delete(voice);
        }
      };
      voices.add(voice);
      osc.onended=voice.detach;
      osc.start(start);osc.stop(end+.012);
    }
    async function play(hz){
      if(disposed||!Audio)return;
      const ticket=generation;
      try{
        prepare();
        if(parking||ctx.state!=='running')await ctx.resume();
        if(ticket!==generation||disposed)return;
        if(ctx.state!=='running')throw Error('Audio context did not start');
        strike(hz);
      }catch{
        if(!disposed&&ticket===generation){mute();onError();}
      }
    }
    function mute(){
      ++generation;
      for(const v of voices)v.release();
    }
    function destroy(){
      disposed=true;++generation;
      for(const v of voices)v.detach();
      if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{});
    }
    return {play,warm,mute,destroy};
  }

  function staff(parent){
    const ns='http://www.w3.org/2000/svg';
    function ink(tag,attrs,group){
      const el=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
      group.append(el);return el;
    }
    const stave=ink('svg',{viewBox:'0 0 443 100','aria-hidden':'true',focusable:'false'},parent);
    for(let y=18;y<=66;y+=12)ink('path',{class:'e8-staff-line',d:'M3 '+y+'H441'},stave);
    ink('path',{class:'e8-endbar',d:'M434 18V66 M440 18V66'},stave);
    // A single engraved contour for the treble clef keeps the score portable
    // on systems without a musical notation font. Its spiral circles the G line.
    ink('path',{class:'e8-clef',d:'M22 76C9 75 5 65 9 55C12 47 22 40 29 33C35 26 37 21 35 15C34 11 31 16 29 20C26 27 26 34 28 43L35 75C37 84 34 90 28 91C22 92 18 89 18 85C18 81 21 79 24 80C27 81 28 84 26 86C25 88 23 88 22 88C27 93 35 87 33 77L26 44C22 30 22 19 28 10C30 7 33 4 34 5C41 11 42 23 39 30C36 38 26 47 21 51C15 56 11 61 13 67C15 74 25 78 32 73C37 70 37 62 33 59C29 55 22 55 19 60C17 64 20 68 23 69C17 69 13 63 15 58C18 50 28 48 34 52C43 56 44 66 39 72C35 77 27 79 22 76Z'},stave);
    const slots=Array.from({length:7},(_,i)=>{
      const x=65+i*56;
      const group=ink('g',{class:'e8-score-note'},stave);
      const note=ink('g',{},group);
      const ledger=ink('path',{class:'e8-ledger-line',d:'M-12 0H12'},note);
      const sharp=ink('path',{class:'e8-accidental',d:'M-19 -7V7 M-15 -9V5 M-22 -1L-12 -4 M-22 4L-12 1'},note);
      ink('ellipse',{cx:0,cy:0,rx:5.6,ry:3.7,transform:'rotate(-22)'},note);
      const stem=ink('path',{class:'e8-stem'},note);
      const label=ink('text',{x,y:99,'text-anchor':'middle'},group);
      return {group,note,ledger,sharp,stem,label,x};
    });
    return (pitches,active)=>{
      slots.forEach(({group,note,ledger,sharp,stem,label,x},i)=>{
        const value=pitches[i];
        group.style.display=value?'':'none';
        if(!value)return;
        const y=78-value.step*6;
        note.setAttribute('transform','translate('+x+' '+y+')');
        group.classList.toggle('e8-last-note',active===i);
        ledger.style.display=value.step===0?'':'none';
        sharp.style.display=value.sharp?'':'none';
        stem.setAttribute('d',value.step<6?'M5 -1V-25':'M-5 1V25');
        label.textContent=value.pitch+'4';
      });
    };
  }

  function mount(host,actions,{sectionLink=false}={}){
    const section=node('section','e8-console');
    const cover=node('header','e8-cover'),mast=node('div','e8-mast');
    const college=node('p','e8-college'),title=node('h1','e8-title');
    const score=node('figure','e8-score-window'),scoreHead=node('figcaption','e8-score-head');
    const scoreLabel=node('span','e8-score-label'),reading=node('span','e8-reading');
    const stage=node('div','e8-score-stage');
    scoreHead.append(scoreLabel,reading);score.append(scoreHead,stage);
    const write=staff(stage);
    mast.append(college,title);cover.append(mast,score);

    const instrument=node('div','e8-instrument'),keyhead=node('div','e8-keyhead');
    const range=node('span','e8-range');range.textContent='C4 – B4';
    const sound=button('e8-sound'),symbol=node('i','e8-sound-symbol'),soundLabel=node('span','e8-sound-label');
    symbol.setAttribute('aria-hidden','true');sound.append(symbol,soundLabel);
    keyhead.append(range,sound);
    const bed=node('div','e8-keybed'),white=node('div','e8-white-keys'),tabs=node('div','e8-keys');
    tabs.setAttribute('role','tablist');white.append(tabs);bed.append(white);
    const record=button('e8-record');
    instrument.append(keyhead,bed,record);section.append(cover,instrument);host.append(section);
    for(const part of [mast,score,keyhead,bed,record])part.setAttribute('data-e8-land','');

    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const wide=matchMedia('(min-width:840px)');
    const narrow=matchMedia('(max-width:550px)');
    const orient=()=>tabs.setAttribute('aria-orientation',wide.matches?'vertical':'horizontal');
    wide.addEventListener('change',orient);orient();
    const Audio=window.AudioContext||window.webkitAudioContext;
    let state=actions.getState(),lastView=null,opening,enabled=Boolean(Audio),failed=false;
    try{if(localStorage.getItem(soundKey)==='off')enabled=false;}catch{}
    const synth=piano(Audio,()=>{enabled=false;failed=true;updateSound();});
    // Opening the audio device can take a full tenth of a second on a cold
    // launch. Prepare it while the piano is waiting, before the first beat.
    const warmPiano=()=>{if(enabled)synth.warm();};
    const useIdle='requestIdleCallback' in window;
    let warmup=null;
    if(!sectionLink&&enabled){
      warmup=useIdle?requestIdleCallback(warmPiano):setTimeout(warmPiano,150);
    }
    const workspace=document.getElementById('workspace');
    let melody=[],lastTone=null,ringKey=null;
    const keys=[];
    function updateSound(){
      const label=!Audio?t('无法发声','Unavailable'):failed?t('重试琴声','Retry sound'):enabled?t('琴声已开','Sound on'):t('琴声已关','Sound off');
      soundLabel.textContent=label;sound.disabled=!Audio;
      sound.setAttribute('aria-pressed',String(enabled));
      sound.setAttribute('aria-label',label);
    }
    function showScore(){
      scoreLabel.textContent=melody.length?t('刚刚弹奏','Recently played'):t('C 大调音阶','C major scale');
      const notes=melody.length?melody:naturals;
      write(notes,melody.length?notes.length-1:-1);
      // Include the visible note names in the accessible score description.
      score.setAttribute('aria-label',scoreLabel.textContent+' · '+notes.map(n=>n.pitch+'4').join(' '));
      reading.textContent=lastTone?lastTone.pitch+'4':'C4 – B4';
    }
    function press(index){
      const note=octave[index],key=keys[index].key;
      if(enabled)synth.play(frequency(index));
      lastTone=note;
      if(melody.length===7)melody.shift();
      melody.push(note);showScore();
      ringKey?.removeAttribute('data-sounding');
      key.setAttribute('data-sounding','');
      ringKey=key;
      if(!motion.matches)section.dataset.beat=section.dataset.beat==='a'?'b':'a';
      if(note.tab&&note.tab!==state.tab)actions.go(note.tab);
    }
    for(const [index,note] of octave.entries()){
      const key=button(note.sharp?'e8-black-key':'e8-key'),pitch=node('span','e8-pitch');
      const label=node('span','e8-key-label');
      key.dataset.note=note.pitch;key.dataset.midi=String(60+index);
      key.style.setProperty('--e8-stop',String(note.step+1));
      pitch.textContent=note.pitch+(note.sharp?'':'4');
      pitch.setAttribute('aria-hidden','true');key.append(pitch);
      if(note.tab){
        key.id='eighth-tab-'+note.tab;key.dataset.tab=note.tab;
        key.setAttribute('role','tab');key.setAttribute('aria-controls','degree-section-panel');
        key.append(label);tabs.append(key);
      }else if(note.sharp)bed.append(key);
      else white.append(key);
      keys.push({key,note,label});
      key.addEventListener('click',()=>{
        key.focus({preventScroll:true});
        press(index);
      });
    }
    const chapters=keys.filter(item=>item.note.tab);
    function rove(current){for(const {key} of chapters)key.tabIndex=key===current?0:-1;}
    tabs.addEventListener('focusin',e=>rove(e.target));
    tabs.addEventListener('focusout',e=>{
      if(!tabs.contains(e.relatedTarget))rove(chapters.find(({note})=>note.tab===state.tab)?.key||chapters[0].key);
    });
    bed.addEventListener('keydown',event=>{
      if(event.ctrlKey||event.altKey||event.metaKey||event.shiftKey||event.isComposing)return;
      const list=tabs.contains(event.target)?chapters:keys;
      const at=list.findIndex(({key})=>key===event.target);if(at<0)return;
      let next;
      switch(event.key){
        case 'ArrowUp':case 'ArrowLeft':next=(at+list.length-1)%list.length;break;
        case 'ArrowDown':case 'ArrowRight':next=(at+1)%list.length;break;
        case 'Home':next=0;break;
        case 'End':next=list.length-1;break;
        default:return;
      }
      event.preventDefault();list[next].key.focus({preventScroll:true});
    });
    function motionChange(){
      if(motion.matches){delete section.dataset.beat;if(workspace)delete workspace.dataset.e8Turn;}
    }
    motion.addEventListener('change',motionChange);
    sound.addEventListener('click',()=>{
      enabled=!enabled;failed=false;updateSound();
      try{localStorage.setItem(soundKey,enabled?'on':'off');}catch{}
      if(enabled)synth.play(frequency(lastTone?octave.indexOf(lastTone):0));
      else synth.mute();
    });
    record.addEventListener('click',()=>{if(state.profile)actions.record();else actions.profile();});

    function labelKeys(){
      for(const {key,note,label} of keys){
        const pitchName=note.sharp?t('升'+note.pitch[0]+'4',note.pitch[0]+' sharp 4'):note.pitch+'4';
        key.setAttribute('aria-label',note.tab?t(...note.name)+' · '+note.pitch+'4':t('弹奏 ','Play ')+pitchName);
        if(note.tab){
          label.textContent=t(note.name[0],(narrow.matches&&note.short)||note.name[1]);
          key.setAttribute('aria-selected',String(note.tab===state.tab));
        }
      }
    }
    narrow.addEventListener('change',labelKeys);
    function update(next){
      state=next||actions.getState();
      if(lastView&&lastView!==state.tab&&!motion.matches&&workspace)workspace.dataset.e8Turn=workspace.dataset.e8Turn==='a'?'b':'a';
      lastView=state.tab;
      section.dataset.section=state.tab;
      college.textContent=t('第八书院','Eighth College');
      title.textContent=t('学分总谱','Credits in Concert');
      tabs.setAttribute('aria-label',t('毕业课程分区','Degree programme chapters'));
      labelKeys();
      rove(tabs.contains(document.activeElement)?document.activeElement:chapters.find(({note})=>note.tab===state.tab)?.key||chapters[0].key);
      record.textContent=state.profile?t('登记课程','Record a course'):t('填写学习档案','Set up profile');
      updateSound();showScore();window.DegreeEighthScore?.update(state);opening?.update();
    }
    update(state);
    const notes=window.EighthNotes?.mount();
    opening=window.EighthOpening?.mount(section,{sectionLink,playPitch(midi){
      if(enabled&&Audio)synth.play(440*2**((midi-69)/12));
    }});
    return {update,destroy(){
      if(warmup!==null){if(useIdle)cancelIdleCallback(warmup);else clearTimeout(warmup);}
      opening?.destroy();notes?.destroy();synth.destroy();window.DegreeEighthScore?.destroy();
      motion.removeEventListener('change',motionChange);wide.removeEventListener('change',orient);
      narrow.removeEventListener('change',labelKeys);
      if(workspace)delete workspace.dataset.e8Turn;
      section.remove();
    }};
  }
  window.DegreeEighth={mount};
})();
