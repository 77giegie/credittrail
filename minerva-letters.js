(() => {
  'use strict';

  // The three smaller plinths sit forward of the long base, as on the college sign.
  // Contours are in front-elevation coordinates, with the baseline at y = 0.
  const glyphs = [
    {
      letter: 'M', x: 36, y: 242, width: 166, hop: 17, lean: -1.2,
      face: ['#ffb084', '#f1724c', '#c54d38'], edge: ['#ab624e', '#773e3d'], tube: '#ff865f',
      path: 'M0 0 L18 -140 Q18.5 -144 22 -145 L73 -155 L90 -112 L107 -156 L154 -147 L170 -1 L116 -1 L104 -46 L88 -23 L69 -48 L58 0 Z'
    },
    {
      letter: 'I', x: 190, y: 264, width: 48, front: true, hop: 28, lean: 2,
      face: ['#ffe096', '#f6b74f', '#cd832f'], edge: ['#bd8e53', '#935f3d'], tube: '#ffd16e', pattern: 'zigzag',
      path: 'M0 0 L1 -100 L45 -101 L46 0 Z'
    },
    {
      letter: 'N', x: 245, y: 242, width: 112, hop: 20, lean: -1.4,
      face: ['#afe7d5', '#65b4a4', '#3c8e89'], edge: ['#4d8b82', '#335c60'], tube: '#77e2d4',
      path: 'M0 0 L0 -81 L33 -94 L33 -69 C42 -86 56 -97 76 -96 C105 -94 117 -68 118 -32 L118 0 L83 0 L83 -31 C83 -48 79 -57 67 -58 C54 -59 43 -51 43 -32 L43 0 Z'
    },
    {
      letter: 'E', x: 362, y: 264, width: 82, front: true, hop: 26, lean: 1.25,
      face: ['#8985be', '#686091', '#584676'], edge: ['#777296', '#453958'], tube: '#bcb2ff', pattern: 'diagonal',
      path: 'M0 0 L0 -143 L79 -143 L79 -118 Q58 -118 57 -109 Q57 -98 79 -97 L79 -68 Q48 -67 48 -56 Q48 -45 80 -44 L80 0 Z'
    },
    {
      letter: 'R', x: 447, y: 242, width: 100, hop: 18, lean: -1.4,
      face: ['#ffd081', '#f3a33e', '#ce7635'], edge: ['#c3904b', '#8a5e3d'], tube: '#ffc26d',
      path: 'M0 0 L0 -118 Q15 -124 43 -124 C83 -124 99 -105 98 -77 Q97 -54 77 -41 Q94 -25 100 -1 L60 0 Q55 -22 34 -24 L34 0 Z M32 -93 L32 -57 Q58 -57 62 -74 Q65 -91 32 -93 Z'
    },
    {
      letter: 'V', x: 528, y: 264, width: 115, front: true, hop: 25, lean: 1.45,
      face: ['#ffb68e', '#f68561', '#d46048'], edge: ['#c37d68', '#8b4c4a'], tube: '#ff9e89',
      path: 'M0 -98 L32 -99 Q38 -73 53 -58 Q68 -76 71 -101 L109 -98 Q101 -57 68 0 L43 0 Q14 -45 0 -98 Z'
    },
    {
      letter: 'A', x: 623, y: 242, width: 153, hop: 17, lean: -1.15,
      face: ['#a996b9', '#866891', '#925d82'], edge: ['#9d7e9b', '#65465f'], tube: '#ffc0de', pattern: 'vertical',
      path: 'M0 0 Q13 -87 53 -153 L106 -153 Q138 -86 153 0 L98 0 L93 -27 L59 -27 L54 0 Z M60 -53 L85 -53 L71 -97 Z'
    }
  ];
  let instance = 0;

  function gradient(id, colours, start, end, material = '') {
    const stops = colours.map((colour, i) =>
      `<stop offset="${i / (colours.length - 1)}" stop-color="${colour}"/>`).join('');
    return `<linearGradient id="${id}" class="${material}" x1="${start[0]}%" y1="${start[1]}%" x2="${end[0]}%" y2="${end[1]}%">${stops}</linearGradient>`;
  }

  function plate(x, y, width, id) {
    return `<g transform="translate(${x} ${y})">
      <path d="M0 0 l10 -10 h${width} l-10 10z" fill="url(#${id}-top)"/>
      <path d="M0 0 h${width} v6 h-${width}z" fill="url(#${id}-apron)"/>
      <path d="M${width} 0 l10 -10 v6 l-10 10z" fill="#927a76"/>
      <path d="M1 .4h${width - 2}" stroke="#fff5e9"/>
    </g>`;
  }

  function drawGlyph(g, id) {
    const ref = `#${id}-${g.letter}`;
    const contour = `<use href="${ref}"`;
    // The offset contour stack also gives the edges of the R and A counters depth.
    const sides = [8, 6, 4, 2].map(offset =>
      `${contour} transform="translate(${offset} ${-offset})" fill="url(${ref}-side)" stroke="url(${ref}-side)" stroke-width="3"/>`
    ).join('');
    const i = glyphs.indexOf(g);
    const phase = [0, -1.5, -3.65, -6.4, -1.75, -.3, -8.6][i];
    return `<g transform="translate(${g.x} ${g.y})" style="--mv-sign-delay:${(i * .16).toFixed(2)}s;--mv-sign-hop:-${g.hop}px;--mv-sign-lean:${g.lean}deg">
      <ellipse class="mv-sign-shadow" cx="${g.width / 2 + 2}" cy="2" rx="${g.width * .48}" ry="3.5" fill="#493e49" filter="url(#${id}-contact)"/>
      <ellipse cx="${g.width / 2}" cy="3.5" rx="${g.width * .57}" ry="5" fill="url(${ref}-spill)"/>
      <g class="mv-sign-glyph" data-letter="${g.letter}" stroke-linejoin="round">
        <g class="mv-sign-acrylic" style="--mv-lamp-offset:${phase}s">
        <defs>
          ${gradient(ref.slice(1) + '-face', g.face, [6, 0], [84, 100], 'mv-lens-face')}
          ${gradient(ref.slice(1) + '-side', g.edge, [10, 0], [50, 100], 'mv-lens-wall')}
          <radialGradient class="mv-sign-spill" id="${id}-${g.letter}-spill"><stop stop-color="${g.tube}" stop-opacity=".68"/><stop offset="1" stop-color="${g.tube}" stop-opacity="0"/></radialGradient>
        </defs>
        ${sides}
        ${contour} class="mv-lens-rim" fill="url(${ref}-face)" stroke="${g.edge[1]}" stroke-width="6"/>
        ${g.pattern ? `${contour} fill="url(#${id}-${g.pattern})"/>` : ''}
        ${contour} fill="url(#${id}-acrylic)"/>
        ${contour} class="mv-sign-halo" fill="none" stroke="${g.tube}" stroke-width="10" filter="url(#${id}-light)"/>
        ${contour} class="mv-sign-tube" fill="none" stroke="${g.tube}" stroke-width="5.6"/>
        ${contour} fill="none" stroke="#fff8f3" stroke-width="2.35"/>
        </g>
      </g>
    </g>`;
  }

  function createSign() {
    const id = `mv-sign-${++instance}`;
    const contours = glyphs.map(g => {
      const ref = `${id}-${g.letter}`;
      return `<path id="${ref}" d="${g.path}" fill-rule="evenodd"/>`;
    }).join('');
    const back = glyphs.filter(g => !g.front).map(g => drawGlyph(g, id)).join('');
    const front = glyphs.filter(g => g.front).map(g => drawGlyph(g, id)).join('');
    const art = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    art.classList.add('mv-letter-sign');
    art.setAttribute('viewBox', '0 0 814 323');
    art.setAttribute('role', 'img');
    art.setAttribute('aria-label', 'MINERVA');
    art.setAttribute('focusable', 'false');
    art.innerHTML = `<defs>
      ${contours}
      ${gradient(id + '-top', ['#e6c9ba', '#f9e9da', '#dcdfdc', '#ede5e2', '#edd2cd'], [0, 0], [100, 10])}
      ${gradient(id + '-apron', ['#a8897c', '#c1a891', '#aaa9ab', '#af969d'], [0, 0], [100, 0])}
      <pattern id="${id}-diagonal" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
        <path d="M0 0v14" stroke="#f4e5ed" stroke-width="2.2"/>
      </pattern>
      <pattern id="${id}-vertical" width="12.5" height="12.5" patternUnits="userSpaceOnUse">
        <path d="M1 0v12.5" stroke="#ffe5e8" stroke-width="1.75"/>
      </pattern>
      <pattern id="${id}-zigzag" width="26" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(9)">
        <path d="M-2 8l8 -5 7 6 9 -6 6 5" stroke="#fff0c8" stroke-width="2.2" fill="none"/>
      </pattern>
      <radialGradient id="${id}-acrylic" cx=".26" cy=".18" r="1">
        <stop stop-color="#fff4d7" stop-opacity=".2"/><stop offset=".44" stop-color="#f9d1ac" stop-opacity="0"/>
        <stop offset=".85" stop-color="#663143" stop-opacity=".12"/><stop offset="1" stop-color="#fdd3a1" stop-opacity=".15"/>
      </radialGradient>
      <filter id="${id}-light" x="-45%" y="-23%" width="190%" height="146%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="3.5"/></filter>
      <filter id="${id}-contact" x="-35%" y="-130%" width="170%" height="360%"><feGaussianBlur stdDeviation="2.2"/></filter>
      <radialGradient id="${id}-ground"><stop stop-color="#9d827a" stop-opacity=".32"/><stop offset=".62" stop-color="#b3a6a3" stop-opacity=".21"/><stop offset="1" stop-color="#b3a6a3" stop-opacity="0"/></radialGradient>
    </defs>
    <g aria-hidden="true">
      <ellipse cx="406" cy="277" rx="399" ry="19" fill="url(#${id}-ground)"/>
      ${plate(20, 247, 760, id)}${back}
      ${glyphs.filter(g => g.front).map(g => plate(g.x - 8, g.y + 4, g.width + 16, id)).join('')}
      ${front}
    </g>`;
    return art;
  }

  function mount(host) {
    const art = createSign();
    host.append(art);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const contrast = window.matchMedia('(forced-colors: active)');
    let active = true;
    let inView = !('IntersectionObserver' in window);
    function sync() {
      art.dataset.playing = String(active && inView && !document.hidden && !reduced.matches && !contrast.matches);
    }
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    }) : null;
    observer?.observe(art);
    reduced.addEventListener('change', sync);
    contrast.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return {
      setActive(value) { active = Boolean(value); sync(); },
      destroy() {
        observer?.disconnect();
        reduced.removeEventListener('change', sync);
        contrast.removeEventListener('change', sync);
        document.removeEventListener('visibilitychange', sync);
        art.remove();
      }
    };
  }
  window.MinervaLetters = {mount, createSign};
})();
