(() => {
  'use strict';
  const page = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), forced = matchMedia('(forced-colors: active)');
  const cloudCheckboxLabel = 'label:is(.college-follow, .gr-ack)';
  const controls = [
    'button', 'input:is([type="button"], [type="submit"], [type="reset"], [type="image"])',
    '[role="button"]', '[role="tab"]', 'summary', 'a.btn', 'a.degree-brand', 'a.skip-link',
    cloudCheckboxLabel + ' input[type="checkbox"]'
  ].join(',');
  const textureUrl = new URL('shaw-cloud.webp', document.currentScript.src).href;
  const textures = new Map();
  const active = new Map();
  const layer = document.createElement('div');
  layer.className = 'shaw-dispersal-layer';
  layer.inert = true;
  layer.setAttribute('aria-hidden', 'true');
  if (layer.showPopover)
    layer.popover = 'manual';
  const eligible = () => page.dataset.college === 'shaw' && !reduced.matches && !forced.matches && !document.hidden;

  function attachLayer() {
    const dialogs = document.querySelectorAll('dialog[open]');
    const host = dialogs[dialogs.length - 1] || document.body;
    if (layer.parentNode !== host)
      host.append(layer);
    if (layer.showPopover && !layer.matches(':popover-open'))
      layer.showPopover();
  }
  // A click can open a dialog or remove a form before its first animation frame.
  const modals = new MutationObserver(() => {
    if (active.size && layer.childElementCount)
      attachLayer();
  });

  function finish(effect) {
    if (active.get(effect.face) !== effect)
      return;
    cancelAnimationFrame(effect.frame);
    effect.canvas?.remove();
    effect.face.classList.remove('shaw-cloud-evaporating');
    active.delete(effect.face);
    if (!active.size) {
      modals.disconnect();
      layer.remove();
    }
  }

  function refresh() {
    if (eligible()) return;
    for (const effect of active.values()) finish(effect);
  }
  new MutationObserver(refresh).observe(page, { attributes: true, attributeFilter: ['data-college'] });
  reduced.addEventListener('change', refresh);
  forced.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);

  const kinds = ['drift', 'split', 'lift', 'swirl'];
  let bag = [], previous = '';

  function nextKind() {
    if (!bag.length) {
      bag = kinds.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[0] === previous)
        [bag[0], bag[1]] = [bag[1], bag[0]];
    }
    previous = bag.shift();
    return previous;
  }

  const grid = Float32Array.from({ length: 1024 }, () => Math.random());

  function noise(x, y) {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const left = x0 & 31, right = (x0 + 1) & 31;
    const row = (y0 & 31) * 32, next = ((y0 + 1) & 31) * 32;
    let u = x - x0, v = y - y0;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const top = grid[row + left] + (grid[row + right] - grid[row + left]) * u;
    const bottom = grid[next + left] + (grid[next + right] - grid[next + left]) * u;
    return top + (bottom - top) * v;
  }

  function getTexture(url) {
    if (!textures.has(url)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = url;
      textures.set(url, image);
    }
    return textures.get(url);
  }

  function textureBox(face) {
    const box = face.getBoundingClientRect(), art = getComputedStyle(face, '::before');
    if (!box.width || !box.height)
      return null;
    const texture = art.backgroundImage.match(/url\(["']?([^)"']*shaw-cloud[^)"']*\.webp)["']?\)/);
    const hasCloud = art.content !== 'none' && !!texture;
    const px = value => Number.parseFloat(value) || 0;
    const width = hasCloud ? px(art.width) || box.width : box.width;
    const height = hasCloud ? px(art.height) || box.height : box.height;
    // getBoundingClientRect has no pseudo-element equivalent. Resolve its inset and
    // translation so a small cloud on a wide disclosure animates at its actual position.
    const shift = hasCloud && art.transform !== 'none' ? new DOMMatrixReadOnly(art.transform) : null;
    const [translateX, translateY] = (art.translate || '').split(/\s+/).map(px);
    const left = art.left === 'auto' && art.right !== 'auto' ? box.width - width - px(art.right) : px(art.left);
    const top = art.top === 'auto' && art.bottom !== 'auto' ? box.height - height - px(art.bottom) : px(art.top);
    return {
      left: box.left + (hasCloud ? left + px(art.marginLeft) + (shift?.e || 0) + (translateX || 0) : 0),
      top: box.top + (hasCloud ? top + px(art.marginTop) + (shift?.f || 0) + (translateY || 0) : 0),
      width, height, flipped: shift?.a < 0,
      url: hasCloud ? new URL(texture[1], textureUrl).href : textureUrl,
      opacity: hasCloud ? px(art.opacity) || .85 : .85
    };
  }

  function play(effect) {
    if (active.get(effect.face) !== effect || !eligible()) {
      finish(effect);
      return;
    }
    const { rect, kind, face, image } = effect;
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, 220 / rect.width, 76 / rect.height);
    const sourceWidth = Math.max(1, Math.round(rect.width * scale));
    const sourceHeight = Math.max(1, Math.round(rect.height * scale));
    const travelX = Math.min(sourceWidth * .51, 53 * scale), travelY = Math.min(sourceHeight * .91, 50 * scale);
    const padX = Math.ceil(travelX * 1.22) + 2, padY = Math.ceil(travelY * 1.22) + 2;
    const canvas = document.createElement('canvas');
    canvas.className = 'shaw-cloud-plume';
    canvas.dataset.variant = kind;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = sourceWidth + 2 * padX;
    canvas.height = sourceHeight + 2 * padY;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      finish(effect);
      return;
    }
    if (rect.flipped)
      ctx.setTransform(-1, 0, 0, 1, sourceWidth, 0);
    ctx.drawImage(image, 0, 0, sourceWidth, sourceHeight);
    ctx.resetTransform();
    let source;
    try {
      source = ctx.getImageData(0, 0, sourceWidth, sourceHeight).data;
    }
    catch {
      finish(effect);
      return;
    }
    const pixels = ctx.createImageData(canvas.width, canvas.height), output = pixels.data;
    const count = canvas.width * canvas.height;
    const windX = new Float32Array(count), windY = new Float32Array(count);
    const density = new Float32Array(count), legibility = new Float32Array(count);
    const seedX = Math.random() * 24, seedY = Math.random() * 24, sign = Math.random() < .5 ? -1 : 1;
    for (let y = 0, i = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++, i++) {
        const u = (x - padX) / sourceWidth, v = (y - padY) / sourceHeight;
        const gust = noise(seedX + u * 4.3, seedY + v * 2.6), fine = noise(seedX + u * 13 + 7, seedY + v * 8);
        const across = Math.tanh((u - .5) * 5), height = Math.tanh((v - .5) * 4), strength = .34 + .60 * gust;
        // Sample continuous fields so adjacent parts of a billow stay joined until they thin into vapour.
        switch (kind) {
          case 'split':
            windX[i] = travelX * across * (.74 + .25 * gust);
            windY[i] = travelY * (-.24 + (fine - .5) * .65);
            break;
          case 'lift':
            windX[i] = travelX * (sign * .2 + (gust - .5) * .92);
            windY[i] = -travelY * (.46 + .52 * fine);
            break;
          case 'swirl':
            windX[i] = travelX * (sign * height * .70 + (gust - .5) * .50);
            windY[i] = travelY * (-.26 - sign * across * .54 + (fine - .5) * .33);
            break;
          default:
            windX[i] = sign * travelX * strength;
            windY[i] = travelY * (-.14 - .38 * fine + (gust - .5) * .45);
        }
        density[i] = .48 * gust + .32 * fine + .20 * noise(seedX + u * 29, seedY + v * 13);
        // Leave the live label readable even when the control has moved into a modal.
        const edge = Math.max(Math.abs(u - .5) * 2.5, Math.abs(v - .5) * 4.6);
        legibility[i] = .18 + .82 * Math.min(1, Math.max(0, (edge - .55) * 2.7));
      }
    }
    Object.assign(canvas.style, {
      left: (rect.left - padX / scale) + 'px', top: (rect.top - padY / scale) + 'px',
      width: canvas.width / scale + 'px', height: canvas.height / scale + 'px'
    });
    effect.canvas = canvas;
    attachLayer();
    layer.append(canvas);
    face.classList.add('shaw-cloud-evaporating');
    const duration = 640 + Math.random() * 130, started = performance.now();
    const canvasWidth = canvas.width, canvasHeight = canvas.height;

    function draw(now) {
      const progress = Math.min(1, Math.max(0, (now - started) / duration));
      if (progress === 1) {
        finish(effect);
        return;
      }
      const travel = progress * (2 - progress);
      const curl = sign * .15 * Math.sin(Math.PI * progress);
      const fade = rect.opacity * (1 - .78 * progress * progress);
      for (let y = 0, i = 0; y < canvasHeight; y++) {
        for (let x = 0; x < canvasWidth; x++, i++) {
          const fromX = Math.round(x - padX - travel * windX[i] + curl * windY[i]);
          const fromY = Math.round(y - padY - travel * windY[i] - curl * windX[i]);
          const offset = i * 4, remains = Math.min(1, (density[i] + .50 - 1.50 * progress) * 2.05);
          if (fromX < 0 || fromX >= sourceWidth || fromY < 0 || fromY >= sourceHeight || remains <= 0) {
            output[offset + 3] = 0;
            continue;
          }
          const sourceOffset = (fromY * sourceWidth + fromX) * 4;
          output[offset] = source[sourceOffset];
          output[offset + 1] = source[sourceOffset + 1];
          output[offset + 2] = source[sourceOffset + 2];
          output[offset + 3] = source[sourceOffset + 3] * remains * fade * legibility[i];
        }
      }
      ctx.putImageData(pixels, 0, 0);
      if (progress > .59)
        face.classList.remove('shaw-cloud-evaporating');
      effect.frame = requestAnimationFrame(draw);
    }
    draw(started);
  }

  document.addEventListener('click', event => {
    if (event.button > 0 || !eligible())
      return;
    const control = event.target.closest?.(controls);
    if (!control || control.matches(':disabled,[aria-disabled="true"]'))
      return;
    // A click on label text forwards a second, native click to its input.
    // Only the input matches controls, so pointing and pressing Space each trigger one plume.
    const face = control.closest(cloudCheckboxLabel) || control.querySelector('[data-shaw-cloud-face]') || control;
    const rect = textureBox(face);
    if (!rect)
      return;
    if (active.has(face))
      finish(active.get(face));
    if (active.size >= 3)
      finish(active.values().next().value);
    const image = getTexture(rect.url);
    const effect = { face, rect, image, kind: nextKind(), frame: 0, canvas: null };
    active.set(face, effect);
    if (active.size === 1)
      modals.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    effect.frame = requestAnimationFrame(() => {
      if (image.complete && image.naturalWidth)
        play(effect);
      else
        image.decode().then(() => play(effect), () => finish(effect));
    });
  }, true);
})();
