(() => {
  'use strict';

  const pressDuration = 1250;
  const receiptDuration = 3050;

  function mount(shell) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const abort = new AbortController();
    let impression = null, tool = null, receipt = null, timeout = null, lastEntry = null;

    function clear() {
      clearTimeout(timeout);
      impression?.classList.remove('dp-ink-develop');
      impression?.style.removeProperty('--dp-strike-time');
      tool?.remove();
      receipt?.remove();
      impression = tool = receipt = lastEntry = null;
    }

    function makeReceipt(code, status, key) {
      receipt = document.createElement('div');
      receipt.className = 'dp-stamp-receipt';
      // The passport already announces the successful save in its live region.
      receipt.setAttribute('aria-hidden', 'true');
      receipt.innerHTML = '<span class="dp-receipt-label"></span><span class="dp-receipt-print"><b></b><small></small></span>';
      receipt.firstElementChild.textContent = window.CampusI18n.t('签注已保存', 'Course entry saved');
      const print = receipt.lastElementChild;
      print.dataset.status = key;
      print.firstElementChild.textContent = code;
      print.lastElementChild.textContent = status;
      document.body.append(receipt);
      return print;
    }

    function drawPress(frame, print) {
      const target = print.getBoundingClientRect();
      const origin = frame.getBoundingClientRect();
      tool = document.createElement('div');
      tool.className = 'dp-seal-strike';
      tool.setAttribute('aria-hidden', 'true');
      tool.style.left = (target.left + target.width / 2 - origin.left - frame.clientLeft) + 'px';
      tool.style.top = (target.top + target.height / 2 - origin.top - frame.clientTop) + 'px';
      tool.style.setProperty('--dp-press-width', Math.max(62, print.offsetWidth + 9) + 'px');
      tool.style.setProperty('--dp-strike-time', pressDuration + 'ms');
      tool.innerHTML = '<i class="dp-press-shadow"></i><i class="dp-press-body"><b class="dp-press-grip"></b><b class="dp-press-neck"></b><b class="dp-press-foot"></b></i>';
      frame.append(tool);
      print.style.setProperty('--dp-strike-time', pressDuration + 'ms');
      print.classList.add('dp-ink-develop');
      impression = print;
    }

    function play(code, status, key) {
      clear();
      if (abort.signal.aborted || !shell.isConnected || !code) return;
      lastEntry = [code, status, key];
      const print = shell.querySelector('.dp-visa .dp-stamp');
      const visa = print?.closest('.dp-visa');
      const rect = print?.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft || 0, top = viewport?.offsetTop || 0;
      const right = left + (viewport?.width || innerWidth);
      const bottom = top + (viewport?.height || innerHeight);
      // Leave room above the impression for the raised handle. When the passport
      // is offscreen, stamp a receipt next to the student's current viewport.
      const onPage = rect && rect.width > 0 && rect.height > 0 &&
        rect.left >= left && rect.right <= right && rect.top >= top + 120 && rect.bottom <= bottom - 6;
      if (onPage && !reduced.matches) {
        drawPress(visa, print);
      } else {
        const slip = makeReceipt(code, status, key);
        if (!reduced.matches) drawPress(receipt, slip);
      }
      timeout = setTimeout(clear, receipt ? receiptDuration : pressDuration + 100);
    }

    reduced.addEventListener('change', () => {
      if (lastEntry && reduced.matches) play(...lastEntry);
    }, {signal: abort.signal});
    shell.addEventListener('pointerdown', clear, {signal: abort.signal});
    shell.addEventListener('keydown', clear, {signal: abort.signal});
    return {play, cancel: clear, destroy() {
      abort.abort();
      clear();
    }};
  }

  window.DiligentiaStamp = {mount};
})();
