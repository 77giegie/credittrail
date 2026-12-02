(() => {
  'use strict';
  const databaseName = 'campusdesk.appearance.v1';
  const key = 'shaw-cover';
  const signalKey = 'campusdesk.shaw-cover.updated';
  const defaultCover = 'url("shaw-campus.webp")';
  const mounts = new WeakMap();
  const messages = {
    change: ['更换封面', 'Change cover'],
    upload: ['选择本机图片', 'Choose a photo'],
    reset: ['恢复书院封面', 'Restore college photo'],
    credit: ['图片来源 · 逸夫书院', 'Photo source · Shaw College'],
    saving: ['正在保存…', 'Saving…'],
    restored: ['已恢复书院封面。', 'College photo restored.'],
    saved: ['新封面已保存到本机。', 'Your cover was saved on this device.'],
    format: ['请选择 JPG、PNG 或 WebP 图片。', 'Choose a JPG, PNG or WebP image.'],
    size: ['图片过大，请选择 20 MB 以内的图片。', 'Choose an image under 20 MB.'],
    pixels: ['图片分辨率过高，请先缩小后重试。', 'Reduce the image resolution and try again.'],
    invalid: ['无法读取这张图片，请换一张。', 'This image could not be opened. Try another photo.'],
    store: ['无法访问本机图片存储，请检查浏览器的站点存储设置。', 'Local image storage is unavailable. Check your browser’s site storage settings.']
  };
  function label(id) {
    const pair = messages[id];
    return window.CampusI18n ? CampusI18n.t(...pair) : pair[0];
  }

  // Each operation owns its database connection. Resolve writes only after the transaction commits.
  function stored(operation, blob) {
    return new Promise((resolve, reject) => {
      const opening = indexedDB.open(databaseName, 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore('images');
      opening.onerror = () => reject(opening.error);
      opening.onsuccess = () => {
        const db = opening.result;
        const reading = operation === 'get';
        const tx = db.transaction('images', reading ? 'readonly' : 'readwrite');
        const store = tx.objectStore('images');
        const request = reading ? store.get(key) : blob ? store.put(blob, key) : store.delete(key);
        tx.oncomplete = () => { db.close(); resolve(reading ? request.result : undefined); };
        tx.onabort = () => { db.close(); reject(tx.error || new Error('store')); };
      };
    });
  }

  async function prepare(file) {
    const error = id => Object.assign(new Error(id), {coverMessage:id});
    if (!file.size || file.size > 20 * 1024 * 1024) throw error(file.size ? 'size' : 'invalid');
    // Sniff the format so missing OS MIME labels still work and SVG is never loaded.
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const png = [137,80,78,71,13,10,26,10].every((v,i) => bytes[i] === v);
    const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp = String.fromCharCode(...bytes.slice(0,4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8,12)) === 'WEBP';
    if (!png && !jpg && !webp) throw error('format');
    const source = URL.createObjectURL(file);
    try {
      const photo = new Image();
      photo.src = source;
      await photo.decode().catch(() => {throw error('invalid');});
      if (!photo.naturalWidth || !photo.naturalHeight) throw error('invalid');
      if (photo.naturalWidth * photo.naturalHeight > 72e6) throw error('pixels');
      const scale = Math.min(1, 2048 / Math.max(photo.naturalWidth, photo.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw error('invalid');
      context.fillStyle = '#ebe4f8';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(photo, 0, 0, canvas.width, canvas.height);
      return await new Promise((resolve, reject) => canvas.toBlob(
        blob => blob ? resolve(blob) : reject(error('invalid')), 'image/webp', .85
      ));
    } finally { URL.revokeObjectURL(source); }
  }

  let writes = Promise.resolve();
  function mount(element, onCoverChange) {
    mounts.get(element)?.();
    let url = '', unmounted = false, busy = false, status = '', readVersion = 0;
    element.style.setProperty('--shaw-cover', defaultCover);
    const menu = document.createElement('details');
    menu.className = 'shaw-cover-tools';
    menu.innerHTML = '<summary><i aria-hidden="true"></i><span></span></summary><div class="shaw-cover-options"><button type="button" data-cover-upload></button><button type="button" data-cover-reset hidden></button><a target="_blank" rel="noopener" href="https://shaw.cuhk.edu.cn/taxonomy/term/101"></a><small aria-live="polite" role="status"></small></div><input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" hidden>';
    element.append(menu);
    const summary = menu.querySelector('summary');
    const input = menu.querySelector('input');
    const upload = menu.querySelector('[data-cover-upload]');
    const reset = menu.querySelector('[data-cover-reset]');
    const credit = menu.querySelector('a');
    const live = menu.querySelector('small');
    function translate() {
      summary.querySelector('span').textContent = label('change');
      upload.textContent = label('upload');
      reset.textContent = label('reset');
      credit.textContent = label('credit');
      live.textContent = status ? label(status) : '';
    }
    function show(blob) {
      const old = url;
      url = blob instanceof Blob ? URL.createObjectURL(blob) : '';
      element.style.setProperty('--shaw-cover', url ? 'url("' + url + '")' : defaultCover);
      onCoverChange?.(url);
      element.toggleAttribute('data-custom-cover', Boolean(url));
      reset.hidden = !url;
      credit.hidden = Boolean(url);
      if (old) URL.revokeObjectURL(old);
    }
    async function reload() {
      const version = ++readVersion;
      try {
        const data = await stored('get');
        if (!unmounted && version === readVersion) show(data);
      } catch {
        if (!unmounted && version === readVersion) { status = 'store'; translate(); }
      }
    }
    function change(file) {
      if (busy) return;
      busy = true;
      upload.disabled = reset.disabled = true;
      status = 'saving';
      translate();
      const write = writes.then(async () => {
        const blob = file ? await prepare(file) : null;
        await stored('write', blob);
        window.dispatchEvent(new Event(signalKey));
        if (!unmounted && channel) channel.postMessage('updated');
        else try { localStorage.setItem(signalKey, String(Date.now()) + Math.random()); } catch {}
      });
      writes = write.catch(() => {});
      write.then(() => {
        if (unmounted) return;
        status = file ? 'saved' : 'restored';
        menu.open = false;
        summary.focus({preventScroll:true});
      }).catch(error => {
        if (!unmounted) { status = error.coverMessage || 'store'; menu.open = true; }
      }).finally(() => {
        if (!unmounted) { busy = false; upload.disabled = reset.disabled = false; translate(); }
      });
    }
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(signalKey) : null;
    if (channel) channel.onmessage = reload;
    function onStorage(event) { if (event.key === signalKey || !event.key) reload(); }
    function outside(event) { if (!menu.contains(event.target)) menu.open = false; }
    function keydown(event) {
      if (event.key === 'Escape' && menu.open) {
        event.stopPropagation(); menu.open = false; summary.focus();
      }
    }
    const events = new AbortController();
    const options = {signal:events.signal};
    window.addEventListener('campus:language-change', translate, options);
    window.addEventListener(signalKey, reload, options);
    window.addEventListener('storage', onStorage, options);
    document.addEventListener('pointerdown', outside, options);
    menu.addEventListener('keydown', keydown, options);
    menu.addEventListener('toggle', () => {
      if (menu.open && ['saved','restored'].includes(status)) { status = ''; translate(); }
    }, options);
    upload.onclick = () => input.click();
    reset.onclick = () => change(null);
    input.onchange = () => { const file = input.files[0]; input.value = ''; if (file) change(file); };
    translate();
    reload();
    function cleanup() {
      if (unmounted) return;
      unmounted = true;
      events.abort();
      channel?.close();
      if (url) URL.revokeObjectURL(url);
      menu.remove();
      element.style.removeProperty('--shaw-cover');
      element.removeAttribute('data-custom-cover');
      mounts.delete(element);
    }
    mounts.set(element, cleanup);
    return cleanup;
  }
  window.ShawCover = {mount};
})();
