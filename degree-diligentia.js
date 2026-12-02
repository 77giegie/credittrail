(() => {
  'use strict';

  const t = (zh, en) => window.CampusI18n.t(zh, en);
  const statuses = {
    done: ['已修毕', 'Completed'], taking: ['在修', 'In progress'],
    planned: ['计划修读', 'Planned'], exempt: ['已豁免', 'Exempt']
  };
  const allocations = {
    core: ['大学核心', 'University core'], major: ['主修', 'Major'],
    minor: ['辅修', 'Minor'], free: ['自由选修', 'Free electives'],
    cec: ['国情教育', 'Civic education']
  };
  const motto = ['修己以善群，力行致良知', 'Cultivating the self to serve society; Pursuing excellence to achieve moral integrity'];
  const sections = ['ledger', 'core', 'major', 'minor', 'free', 'cec'];
  const turnTiming = {duration: 660, easing: 'cubic-bezier(.24,.65,.28,1)'};
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');

  function mount(host, actions, {sectionLink} = {}) {
    const shell = document.createElement('section');
    shell.className = 'dp-shell cd-diligentia';
    shell.setAttribute('data-record-browser', '');
    shell.innerHTML = `
      <div class="dp-cover">
        <button type="button" class="dp-open" aria-expanded="false" aria-controls="dp-spread">
          <img class="dp-cover-emblem" src="diligentia-emblem.webp" alt="">
        </button>
      </div>
      <div class="dp-spread" id="dp-spread" hidden>
        <div class="dp-stack dp-stack-left" aria-hidden="true"></div>
        <div class="dp-stack dp-stack-right" aria-hidden="true"></div>
        <div class="dp-left">
        <section class="dp-identity" aria-labelledby="dp-title">
          <div class="dp-masthead"><img class="dp-emblem" src="diligentia-emblem.webp" alt=""><span class="dp-school"></span></div>
          <h1 id="dp-title" class="dp-title"></h1>
          <div class="dp-bearer">
            <img class="dp-lion cd-lion" src="diligentia-ryan-visa.webp" width="660" height="660" fetchpriority="high" alt="">
            <dl class="dp-fields">
              <div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div>
            </dl>
          </div>
          <p class="dp-motto"></p>
        </section>
          <div class="dp-history" hidden></div>
          <button type="button" class="dp-close" aria-controls="dp-spread" aria-expanded="true"></button>
        </div>
        <section class="dp-visa dp-recto" aria-labelledby="dp-visa-title">
          <div class="cd-pass-line"><span id="dp-visa-title" class="dp-visa-title"></span><span class="dp-folio"></span></div>
          <div class="cd-pass-entry">
            <span class="dp-stamp"></span>
            <h2 class="dp-code"></h2><p class="cd-pass-name"></p>
            <dl class="dp-credits"><div><dt></dt><dd></dd></div><div><dt></dt><dd></dd></div></dl>
            <p class="dp-allocation"></p>
          </div>
          <div class="dp-actions">
            <button class="cd-pass-edit" data-control="passport-edit" type="button"></button>
            <button class="cd-pass-new" data-control="passport-add" type="button"></button>
          </div>
          <nav class="cd-pass-flip">
            <button class="cd-turn dp-prev" type="button"></button><span class="dp-rule" aria-hidden="true"></span><button class="cd-turn dp-next" type="button"></button>
          </nav>
        </section>
        <div class="dp-under" hidden aria-hidden="true" inert></div>
        <div class="dp-leaf" hidden aria-hidden="true" inert>
            <div class="dp-leaf-front"></div>
            <div class="dp-leaf-back"></div>
        </div>
      </div>
      <span class="sr-only dp-announcement" role="status"></span>`;
    host.append(shell);
    const get = (selector) => shell.querySelector(selector);
    const cover = get('.dp-cover'), spread = get('.dp-spread'), visa = get('.dp-visa');
    const identity = get('.dp-identity'), open = get('.dp-open'), close = get('.dp-close');
    const edit = get('.cd-pass-edit'), add = get('.cd-pass-new');
    const prev = get('.dp-prev'), next = get('.dp-next'), stamp = get('.dp-stamp'), leaf = get('.dp-leaf');
    const fields = [...get('.dp-fields').children];
    const main = host.closest('main');
    const abort = new AbortController();
    const compact = matchMedia('(max-width: 620px)');
    const history = get('.dp-history'), under = get('.dp-under');
    const front = get('.dp-leaf-front'), back = get('.dp-leaf-back');
    // The printed copies share layout with the live sheet but have no controls, IDs or focus targets.
    for (const node of visa.querySelectorAll('[class]')) node.dataset.ink = node.className;
    const makePrint = () => {
      const sheet = document.createElement('div');
      sheet.className = 'dp-recto dp-printed';
      sheet.innerHTML = visa.innerHTML;
      for (const node of sheet.querySelectorAll('[id]')) node.removeAttribute('id');
      for (const node of sheet.querySelectorAll('button, nav')) {
        const ink = document.createElement('span');
        ink.dataset.ink = node.dataset.ink;
        ink.append(...node.childNodes);
        node.replaceWith(ink);
      }
      for (const node of sheet.querySelectorAll('[class]')) node.removeAttribute('class');
      return sheet;
    };
    const facePrint = makePrint(), underPrint = makePrint();
    front.append(facePrint); under.append(underPrint);
    const historyMarkup = `
      <div class="dp-history-head"><span></span><small></small></div>
      <div class="dp-history-body"><p class="dp-archive-status"></p><strong></strong><p class="dp-history-name"></p></div>
      <p class="dp-history-foot"></p>`;
    history.innerHTML = historyMarkup;
    history.querySelector('strong').className = 'dp-history-code';
    const verso = document.createElement('div');
    verso.className = 'dp-archive-print'; verso.innerHTML = historyMarkup; back.append(verso);
    const stacks = [get('.dp-stack-left'), get('.dp-stack-right')];
    for (const stack of stacks) {
      for (let level = 7; level >= 1; level--) {
        const edge = document.createElement('i');
        edge.style.setProperty('--edge', level);
        stack.append(edge);
      }
    }
    main.setAttribute('data-passport-closed', '');
    window.DiligentiaCover.build(open);
    const seal = window.DiligentiaStamp.mount(shell);
    const animations = new Map();
    let state, index = 0, selected = null, touch = null, turn = null, destination = null, binding = null;

    function cancel(channel) {
      animations.get(channel)?.cancel();
      animations.delete(channel);
    }
    function play(channel, node, frames, timing) {
      cancel(channel);
      if (motionPreference.matches || !node.animate) return;
      const animation = node.animate(frames, timing);
      animations.set(channel, animation);
      animation.onfinish = () => { if (animations.get(channel) === animation) cancel(channel); };
    }
    function clearTurn() {
      turn?.animation.cancel();
      turn = null;
      destination = null;
      under.hidden = true;
      leaf.hidden = true;
      spread.removeAttribute('data-turning');
    }
    function showHistory(sheet, i) {
      const row = state.courses[i];
      sheet.querySelector('.dp-history-head span').textContent = t('签注存页', 'Filed course entry');
      sheet.querySelector('.dp-history-head small').textContent = String(i + 1).padStart(2, '0');
      sheet.querySelector('.dp-history-body strong').textContent = row.code;
      sheet.querySelector('.dp-history-name').textContent = row.name;
      const status = sheet.querySelector('.dp-archive-status');
      status.dataset.status = row.status;
      status.textContent = t(...(statuses[row.status] || ['已登记', 'Recorded']));
      sheet.querySelector('.dp-history-foot').textContent = t('计入毕业', 'Toward graduation') + '  ·  ' +
        window.CampusGraduation.degreeUnitsFor(row.code) + t(' 学分', ' credits');
    }
    function leftPage(at) {
      history.hidden = at === 0;
      identity.toggleAttribute('data-filed', at !== 0);
      identity.inert = at !== 0;
      if (at > 0) showHistory(history, at - 1);
    }
    function updateStacks() {
      [index, Math.max(0, state.courses.length - index - 1)].forEach((count, side) => {
        const stack = stacks[side];
        stack.dataset.courses = count;
        const depth = Math.min(7, 2 + Math.ceil(Math.sqrt(count) * 1.4));
        for (const edge of stack.children) edge.hidden = Number(edge.style.getPropertyValue('--edge')) > depth;
      });
    }
    function paintRight(sheet, at) {
      const field = cls => sheet.querySelector('[data-ink~="' + cls + '"]');
      const rows = state.courses, course = rows[at];
      field('dp-visa-title').textContent = t('课程签注', 'Course entry');
      field('dp-folio').textContent = course ? (at + 1) + ' / ' + rows.length : '0 / 0';
      const impression = field('dp-stamp');
      impression.dataset.status = course?.status || 'empty';
      impression.textContent = course ? t(...(statuses[course.status] || ['已登记', 'Recorded'])) : t('待签注', 'Unstamped');
      field('dp-code').textContent = course?.code || t('第一张签注', 'Your first entry');
      field('cd-pass-name').textContent = course ? course.name : t('登记一门课程，在这里留下你的第一枚修读印章。', 'Record a course to leave your first stamp here.');
      const figures = field('dp-credits'), allocation = field('dp-allocation');
      figures.hidden = !course;
      allocation.hidden = !allocations[course?.where];
      if (course) {
        entry(figures.children[0], t('课程学分', 'Course credits'), course.units ?? '—');
        entry(figures.children[1], t('计入毕业', 'Toward graduation'), window.CampusGraduation.degreeUnitsFor(course.code));
        if (allocations[course.where]) allocation.textContent = t('课程归属 · ', 'Section · ') + t(...allocations[course.where]);
      }
      field('cd-pass-edit').textContent = course ? t('编辑这门课', 'Edit this entry') : t('登记第一门课', 'Record first course');
      field('cd-pass-new').textContent = t('＋ 登记课程', '＋ Add a course');
      field('cd-pass-new').hidden = !course;
      const previous = field('dp-prev'), following = field('dp-next');
      previous.textContent = '←  ' + t('上一页', 'Previous');
      following.textContent = t('下一页', 'Next') + '  →';
      previous.toggleAttribute('disabled', at === 0);
      following.toggleAttribute('disabled', at >= rows.length - 1);
    }
    function commitPage(at) {
      const focused = document.activeElement;
      index = at;
      selected = state.courses[at]?.code || null;
      leftPage(at); paintRight(visa, at); updateStacks();
      if ((focused === prev || focused === next) && focused.disabled) {
        const other = focused === prev ? next : prev;
        if (!other.disabled) other.focus({preventScroll: true});
      }
    }
    function continueTurn() {
      if (destination === null || destination === index) { destination = null; return; }
      const direction = Math.sign(destination - index), target = index + direction;
      const finish = () => {
        const queued = destination;
        clearTurn(); commitPage(target);
        get('.dp-announcement').textContent = selected + ', ' + get('.dp-folio').textContent;
        destination = queued;
        continueTurn();
      };
      if (motionPreference.matches || !leaf.animate) {
        const to = destination;
        clearTurn(); commitPage(to);
        get('.dp-announcement').textContent = selected + ', ' + get('.dp-folio').textContent;
        return;
      }
      // Both faces are opaque throughout. On a reverse turn the current recto stays
      // in place until the returning leaf physically lands on top of it.
      const paperIndex = direction > 0 ? index : target;
      paintRight(facePrint, paperIndex);
      showHistory(verso, paperIndex);
      if (direction > 0) {
        paintRight(underPrint, target); under.hidden = false;
      } else {
        leftPage(target);
      }
      leaf.hidden = false;
      spread.dataset.turning = direction > 0 ? 'forward' : 'back';
      const angle = compact.matches ? 'rotateX(180deg)' : 'rotateY(-180deg)';
      const frames = [{transform: compact.matches ? 'rotateX(0deg)' : 'rotateY(0deg)'}, {transform: angle}];
      const animation = leaf.animate(direction > 0 ? frames : frames.reverse(), {...turnTiming, fill: 'both'});
      turn = {animation};
      // The opposite corner can be pressed while a sheet is still moving.
      prev.disabled = next.disabled = false;
      animation.onfinish = () => { if (turn?.animation === animation) finish(); };
    }
    function flip(direction) {
      if (spread.hidden || binding) return;
      const target = (destination ?? index) + direction;
      if (!state.courses[target]) return;
      seal.cancel();
      destination = target;
      if (!turn) continueTurn();
    }
    function settle() {
      if (!turn) return;
      const to = destination;
      clearTurn();
      commitPage(to);
    }
    function setOpen(isOpen, focus = true, animate = true) {
      if(binding){
        if(animate)return;
        binding.finish();
      }
      if (cover.hidden === isOpen) return;
      settle();
      seal.cancel();
      const complete=()=>{
        binding=null;cover.hidden=isOpen;spread.hidden=!isOpen;
        open.setAttribute('aria-expanded',String(isOpen));
        close.setAttribute('aria-expanded',String(isOpen));
        main.toggleAttribute('data-passport-closed', !isOpen);
        if (!isOpen) get('.dp-announcement').textContent = '';
        if(focus && !abort.signal.aborted && !document.hidden && !document.querySelector('dialog[open]') &&
           (document.activeElement===document.body || shell.contains(document.activeElement))){
          (isOpen?close:open).focus({preventScroll:true});
        }
      };
      if(animate && !motionPreference.matches && !contrast.matches && !document.hidden && cover.animate){
        binding=window.DiligentiaCover.unfold(shell,main,isOpen,complete);
      }else complete();
    }
    function entry(field, label, value) {
      field.firstElementChild.textContent = label;
      field.lastElementChild.textContent = value;
    }
    function update(current) {
      // A changed record set or locale invalidates the ink on moving facsimiles.
      if (turn) clearTurn();
      const lastTab = state?.tab;
      state = current;
      const rows = state.courses;
      const found = rows.findIndex(row => row.code === selected);
      index = found >= 0 ? found : Math.min(index, Math.max(0, rows.length - 1));
      const profile = state.profile;
      commitPage(index);
      get('.dp-title').textContent = t('修读护照', 'Course passport');
      get('.dp-school').textContent = t('学勤书院  /  DILIGENTIA COLLEGE', 'Diligentia College');
      get('.dp-motto').textContent = t(...motto);
      get('.dp-lion').alt = t('学勤小狮莱恩举着火炬，怀里抱着修读护照。', 'The Diligentia lion holds a torch and a small course passport.');
      open.setAttribute('aria-label', t('翻开修读护照', 'Open course passport'));
      close.textContent = t('合上护照', 'Close passport');
      entry(fields[0], t('持照人', 'Holder'), profile?.nickname || t('待填写', 'Not entered'));
      entry(fields[1], t('入学年份', 'Entry year'), profile?.year || '—');
      entry(fields[2], t('预计毕业', 'Expected graduation'), profile?.graduation || '—');
      get('.cd-pass-flip').setAttribute('aria-label', t('护照翻页', 'Passport pages'));
      if (lastTab && lastTab !== state.tab) {
        const panel = document.getElementById('degree-section-panel');
        if (panel) {
          const side = sections.indexOf(state.tab) > sections.indexOf(lastTab) ? -1 : 1;
          play('chapter', panel, [
            {transform: 'perspective(1000px) rotateY(' + side * 6 + 'deg)', opacity: .55},
            {transform: 'perspective(1000px) rotateY(0deg)', opacity: 1}
          ], {duration: 290, easing: 'ease-out'});
        }
      }
    }
    open.onclick = () => setOpen(true);
    close.onclick = () => setOpen(false);
    prev.onclick = () => flip(-1);
    next.onclick = () => flip(1);
    edit.onclick = () => { settle(); return selected ? actions.openRecord(selected) : actions.record(); };
    add.onclick = () => { settle(); actions.record(); };
    shell.addEventListener('keydown', e => {
      if (spread.hidden || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); flip(e.key === 'ArrowRight' ? 1 : -1);
    });
    visa.addEventListener('touchstart', e => {
      const point = e.changedTouches[0];
      touch = e.touches.length === 1 && !e.target.closest('button,a,input,select') ?
        {id: point.identifier, x: point.clientX, y: point.clientY} : null;
    }, {passive: true});
    visa.addEventListener('touchcancel', () => { touch = null; });
    visa.addEventListener('touchend', e => {
      const point = touch && Array.from(e.changedTouches).find(p => p.identifier === touch.id);
      if (point) {
        const dx = point.clientX - touch.x, dy = point.clientY - touch.y;
        if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.6) flip(dx < 0 ? 1 : -1);
      }
      touch = null;
    }, {passive: true});
    document.addEventListener('click', e => {
      if ((!cover.hidden||binding) && e.target.closest?.('#skip-ledger,.degree-brand')) setOpen(true,false,false);
    }, {capture: true, signal: abort.signal});
    window.addEventListener('degree:course-saved', e => {
      clearTurn();
      selected = e.detail.code;
      update(actions.getState());
      if (selected !== e.detail.code) return;
      setOpen(true,false,false);
      seal.play(selected, stamp.textContent, stamp.dataset.status);
      get('.dp-announcement').textContent = t('已保存课程 ', 'Saved course ') + selected;
    }, {signal: abort.signal});
    const contrast=matchMedia('(forced-colors: active)');
    const endBinding=()=>binding?.finish();
    compact.addEventListener('change', () => {endBinding();settle();}, {signal:abort.signal});
    contrast.addEventListener('change',endBinding,{signal:abort.signal});
    window.addEventListener('resize',endBinding,{signal:abort.signal});
    window.addEventListener('hashchange', () => {
      if (sections.includes(location.hash.slice(1))) setOpen(true, false, false);
    }, {signal: abort.signal});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)endBinding();},{signal:abort.signal});
    window.addEventListener('campus:language-change',endBinding,{signal:abort.signal});
    motionPreference.addEventListener('change', () => {
      endBinding();settle();
      for (const key of [...animations.keys()]) cancel(key);
    }, {signal: abort.signal});
    update(actions.getState());
    if (sectionLink) setOpen(true, false, false);
    return {update, destroy() {
      abort.abort(); endBinding();clearTurn(); seal.destroy();
      for (const key of [...animations.keys()]) cancel(key);
      main.removeAttribute('data-passport-closed');
      shell.remove();
    }};
  }
  window.DegreeDiligentia = {mount};
})();
