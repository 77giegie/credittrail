(() => {
  'use strict';

  // Latin outlines adapted from Lilita One under SIL OFL 1.1.
  // Copyright and terms are in licenses/Minerva-lettering-OFL.txt. Baseline is y=80.
  const contours = {
    'C': {width:56.1,path:'M44.9 30.5Q46.7 30.5 49.4 25.3Q52 20.2 52 16.7Q52 13.2 46.5 11.1Q40.9 9.1 33.6 9.1Q20.5 9.1 11.8 18.8Q3 28.5 3 45.5Q3 62.4 11.5 71.7Q20 81 33.2 81Q41.4 81 47.4 78.7Q53.4 76.4 53.4 72.5Q53.4 70.5 52 66.8Q50.6 63.2 49 61Q47.3 58.7 46.7 58.7Q46.1 58.7 45.9 58.9Q44.7 60.1 41.9 60.8Q39 61.4 36.7 61.4Q31.1 61.4 27.5 57.3Q23.8 53.2 23.8 44.8Q23.8 36.3 27.4 32.2Q30.9 28.1 36.7 28.1Q38.4 28.1 40.8 28.7Q43.1 29.4 43.8 29.9Q44.4 30.5 44.9 30.5Z'},
    'o': {width:51.3,path:'M8.9 74.1Q15.1 81 25.7 81Q36.3 81 42.5 74.1Q48.7 67.2 48.7 55Q48.7 42.8 42.5 35.9Q36.3 29 25.7 29Q15.1 29 8.9 35.9Q2.6 42.8 2.6 55Q2.6 67.2 8.9 74.1ZM25.8 45.7Q31.4 45.7 31.4 54.9Q31.4 64.1 25.8 64.1Q20.1 64.1 20.1 54.9Q20.1 45.7 25.8 45.7Z'},
    'u': {width:54.4,path:'M4 30.6V60.1Q4 71.3 8.6 76.2Q13.2 81 22.9 81Q29.9 81 36 75.6L36.1 75.5Q39.3 81 46 81Q49.4 81 51.4 76.6Q52.8 73.2 52.8 69.9Q52.8 63.4 49.4 63.4H46.8V30.6Q46.8 29.6 38.3 29.6Q29.8 29.6 29.8 30.6V62.7Q26.8 64.8 24.4 64.8Q21.2 64.8 21.2 59.8V30.6Q21.2 29.5 12.6 29.5Q4 29.5 4 30.6Z'},
    'r': {width:39.6,path:'M26.4 79.9V52Q26.4 46 30.2 46Q31.5 46 33.2 46.8Q34.8 47.5 35 47.5Q35.2 47.5 36.2 45.7Q37.2 43.9 38.2 39.9Q39.1 35.9 39.1 34.3Q39.1 32.8 38.8 32Q37.6 29 31.8 29Q28.1 29 24.6 31.4Q21 33.9 18.9 38Q18.9 34.5 15.9 31.8Q12.9 29 8.4 29Q2 29 2 39.8Q2 42.7 3 44.6Q3.9 46.6 5.5 46.6H8.2V79.8Q8.2 80.4 17.3 80.6Q26.4 80.6 26.4 79.9Z'},
    's': {width:45,path:'M6.6 62Q5.2 63 3.9 66.1Q2.5 69.2 2.5 72Q2.5 76.2 8.3 78.6Q14.1 81 21.2 81Q31.9 81 37.2 76Q42.5 71.1 42.5 63.1Q42.5 57 37.7 53.2Q35.4 51.4 33.5 50.4Q31.7 49.4 28.9 48.1Q26.1 46.9 25.1 46Q24 45.2 24 44Q24 42.1 26.7 42.1Q31.7 42.1 36 44.5Q36.8 44.2 39 40.6Q41.1 37 41.1 34.8Q41.1 32.2 35.9 30.6Q30.6 29 23.1 29Q15.5 29 10.1 32.9Q4.7 36.8 4.7 44.2Q4.7 55.8 17.2 60.9Q22.4 63.3 22.4 64.8Q22.4 66.9 19.4 66.9Q14.7 66.9 6.6 62Z'},
    'e': {width:48.6,path:'M42.3 77.3Q44.2 76.4 44.2 73.5Q44.2 70.5 41.8 66.2Q41 64.7 40.9 64.8Q40.9 64.8 40.9 64.8Q34.6 68 27.6 68Q24.4 68 22.8 66.8Q21.1 65.7 21.1 62.7H28Q46.6 62.7 46.6 46.5Q46.6 39.2 41.2 34.1Q35.7 29 25.7 29Q15.7 29 9.2 36.3Q2.6 43.6 2.6 55.5Q2.6 67.5 9.4 74.2Q16.2 81 26.1 81Q36 81 42.3 77.3ZM29.8 48.4Q29.8 51.8 26.5 51.8H21.1V48.7Q21.1 46.5 22.5 45.3Q23.8 44.2 25.7 44.2Q29.8 44.2 29.8 48.4Z'},
    'W': {width:95.3,path:'M2.1 11 12.4 77.5Q12.8 79.3 19.4 80L25.8 80.3Q29.2 80.3 32.6 80Q39.2 79.2 39.6 77.4L47 50L53.8 77.5Q54.4 80.3 66.8 80.3Q70.1 80.3 75.4 79.6Q80.7 78.9 81.1 77.4L93.2 11.1Q93.2 11 93.2 11Q93 9.7 83 9.7Q80.3 9.7 75.9 10.1Q71.5 10.5 71.3 11.6L65.5 54.1L55.1 11.2Q54.6 9.8 47.3 9.8Q40 9.8 39.5 11.3L28.9 53.9L24 11.8Q23.7 9.9 12.2 9.9Q2.2 9.9 2.1 10.9Q2.1 11 2.1 11Z'},
    'a': {width:51.7,path:'M10.8 43.7Q17.8 42.1 21.6 42.1Q24.7 42.1 25.6 42.9Q26.4 43.6 26.4 46.2V47.2H20.9Q1.4 47.2 1.4 63.5Q1.4 70.6 6.4 75.8Q11.4 81 18.7 81Q28.4 81 33 75.2Q33.8 76.9 35.3 78.1Q38.6 81 44 81Q47 81 48.8 77.6Q50.5 74.2 50.5 70.7Q50.5 67.2 49.5 65.2Q48.6 63.2 46.9 63.2H43.5V47.4Q43.5 38.3 39.4 33.6Q35.3 29 25.4 29Q15.4 29 9.7 31.5Q8 32.4 8 35.5Q8 38.7 10.8 43.7ZM18.8 62.1Q18.8 57.4 23.6 57.4H26.4V65.1Q24.9 66.6 23.1 66.6Q21.2 66.6 20 65.4Q18.8 64.3 18.8 62.1Z'},
    'v': {width:52.1,path:'M.6 30.3 13.5 78.8Q14.3 80.3 25.5 80.3Q36.7 80.3 37.4 79.3L51.5 30.4Q51.5 30.4 51.5 30.3Q51.4 29.6 42.1 29.6Q32.5 29.6 32.2 30.5L26.8 64L19.6 30Q19.6 29.5 10 29.5Q.7 29.5 .6 30.2Q.6 30.3 .6 30.3Z'},
    'm': {width:78.8,path:'M49.8 79.5V47.4Q52.6 45.2 54.4 45.2Q57.7 45.2 57.7 50.2V79.3Q57.7 80.2 66.2 80.2Q74.8 80.2 74.8 79.5V49.1Q74.8 29 58.3 29Q50.7 29 45.3 33.7Q40.7 29 33.2 29Q25.6 29 19.4 34.5Q18.7 32.8 15.3 30.9Q12 29 8.4 29Q4.8 29 3.2 33.4Q2 36.6 2 39.7Q2 46.6 5.3 46.6H7.8V79.3Q7.8 80.4 16.4 80.4Q24.9 80.4 24.9 79.4V47.4Q27.7 45.2 29.4 45.2Q32.7 45.2 32.7 50.2V79.3Q32.7 80.2 41.2 80.2Q49.8 80.2 49.8 79.5Z'},
    't': {width:36.8,path:'M27.5 79.4V44H34.6Q36.3 44 36.3 37Q36.3 30 34.6 30H26.1L26 27.2V20.8Q26 19.2 17.6 19.2Q9.1 19.2 9.1 21.2V30H3.8Q2.7 30 2.4 32.6Q2 35.2 2 37Q2 43.9 4 43.9H9.1V79.3Q9.1 80.2 19.1 80.6Q27.5 80.6 27.5 79.4Z'},
    'i': {width:27.3,path:'M22.8 79.4V30.3Q22.8 29.7 13.7 29.7Q4.5 29.7 4.5 30.4V79.5Q4.5 80.2 13.7 80.2Q22.8 80.2 22.8 79.4ZM22.8 24.4V9.7Q22.8 9.1 13.7 9.1Q4.5 9.1 4.5 10.1V24.5Q4.5 25.1 13.7 25.1Q22.8 25.1 22.8 24.4Z'},
    'x': {width:55.7,path:'M34.5 30.3 28 47.1 22.7 30.9Q22.3 30.3 18.8 29.9Q15.3 29.6 11.5 29.6Q7.6 29.6 4.6 30.1Q1.5 30.6 1.5 31.2Q1.5 31.3 13.3 56L2 79Q2 79.1 2 79.1Q2 79.6 5.9 80Q10.2 80.4 15.7 80.4Q21.2 80.4 21.4 79.7L27.6 62.3L33 79Q33.4 80.3 39.7 80.3Q42.2 80.3 48.2 79.9Q54.2 79.5 54.2 78.9L41.9 55.9L54.1 30.6Q54.1 30.6 54.1 30.5Q54 29.5 39.5 29.5Q34.9 29.5 34.5 30.3Z'}
  };
  const palettes = {
    coral: ['#ffb088','#f37d58','#d15a43','#854c49'],
    gold:  ['#ffe097','#e9ac50','#d28a35','#835b34'],
    mint:  ['#a5e5d1','#6eb9a6','#46978b','#3c635e'],
    iris:  ['#beadd8','#9281b4','#776498','#554764'],
    rose:  ['#edc1d5','#c18aab','#a16e95','#6a4a65'],
    dusk:  ['#a096c2','#7e719e','#695e89','#4e465d'],
    sage:  ['#a3c8bf','#7aa69b','#628e86','#415f5c']
  };
  const phases = {coral:0, gold:-1.5, mint:-3.7, iris:-6.4, rose:-8.5, dusk:-6.4, sage:-3.7};
  const signFaces = ['coral','gold','mint','iris','coral','rose'];
  const smallFaces = ['dusk','dusk','sage','sage'];
  let serial = 0;

  // Unlike closed outlines, the return rails have open terminals. Short crossbars
  // keep a single rail wherever another one would close a small counter at phone size.
  const speech = {
    outer: 'M13 12 25 25 M7 41H16Q23 41 23 48V84Q23 89 27 85L37 76',
    inner: 'M10 18 19 28 M7 47H14Q17 47 17 51V94Q17 100 22 96L37 83'
  };
  const silk = {
    outer: 'M32 11 13 39Q10 44 16 44L30 42 M40 29 13 63Q9 69 16 68L39 64 M10 91 39 81',
    inner: 'M35 18 22 35Q19 39 24 38L31 37 M43 36 23 58Q20 62 25 61L39 58 M11 97 39 87'
  };
  const hanRails = {
    '修': {
      outer: 'M8 48Q19 34 31 11 M19 47V104 M39 36V84 M47 33Q56 23 61 11 M61 20H99Q104 20 101 25Q86 45 49 58 M62 32Q79 47 107 54 M54 73Q72 67 85 56 M54 88Q79 79 94 65 M51 104Q85 95 106 76',
      inner: 'M15 48Q26 34 34 19 M25 44V103 M45 36V81 M62 26H90 M66 29Q81 41 107 48 M57 78Q76 71 89 60 M57 93Q82 85 97 71 M56 109Q87 101 109 83'
    },
    '读': {radical:speech,
      outer: 'M49 20H101 M75 9V34 M47 37H101Q107 37 104 43L98 53 M54 50 65 57 M49 60 60 67 M45 76H106 M81 53Q78 73 70 85Q63 96 47 105 M82 86Q93 97 106 104',
      inner: 'M49 26H67 M84 26H101 M81 9V31 M47 43H94 M47 82H65 M86 82H105 M50 111Q69 101 77 88 M87 83Q98 93 109 98'
    },
    '经': {radical:silk,
      outer: 'M52 15H98Q104 15 100 21Q83 42 52 55 M80 34Q93 43 107 51 M54 66H103 M76 68V95Q76 99 72 99H49 M82 73V94Q82 99 87 99H107',
      inner: 'M52 21H89Q74 40 50 48 M84 30Q96 38 108 44 M54 72H68 M89 72H103 M49 105H107'
    },
    '纬': {radical:silk,
      outer: 'M51 23H69Q77 23 77 15V10 M83 10V17Q83 23 91 23H108 M51 44H104 M50 64H98Q106 64 105 72L103 86Q102 95 93 91 M77 29V106',
      inner: 'M51 29H67 M93 29H107 M51 50H69 M90 50H104 M51 70H68 M90 70H96Q100 70 99 75L98 84 M83 30V38 M83 52V58 M83 75V106'
    },
    '课': {radical:speech,
      outer: 'M71 13H61Q53 13 53 21V41Q53 48 61 48H94Q102 48 102 40V21Q102 13 94 13H84 M55 30H98 M77 15V104 M45 64H69 M85 64H108 M71 73Q63 87 46 99 M84 74Q95 88 108 97',
      inner: 'M69 19H62Q59 19 59 23V39Q59 42 63 42H93Q96 42 96 39V23Q96 20 92 20H84 M82 51V104 M45 70H64 M91 70H108 M74 78Q66 94 49 105 M86 84Q96 96 107 103'
    },
    '程': {
      outer: 'M9 25Q27 21 45 13 M25 29V105 M7 43H45 M21 55Q16 70 6 83 M31 54 45 69 M78 14H64Q56 14 56 22V33Q56 41 64 41H95Q102 41 102 33V22Q102 14 94 14H88 M54 58H105 M78 60V96 M57 78H102 M50 100H108',
      inner: 'M11 31Q28 27 43 20 M31 28V105 M7 49H18 M36 49H45 M35 52 47 63 M76 20H65Q62 20 62 23V32Q62 35 65 35H93Q96 35 96 32V23Q96 20 92 20H88 M54 64H69 M86 64H104 M84 70V95 M50 106H108'
    },
    '织': {radical:silk,
      outer: 'M74 16H64Q52 16 52 28V49Q52 60 64 60H91Q103 60 103 49V27Q103 16 92 16H83 M67 75Q61 92 49 103 M86 75Q95 87 106 101',
      inner: 'M73 22H65Q58 22 58 29V48Q58 54 65 54H90Q97 54 97 48V28Q97 22 91 22H84 M72 80Q67 94 56 105 M93 74Q103 87 110 97'
    },
    '谱': {radical:speech,
      outer: 'M56 9 62 18 M96 9 89 18 M46 25H105 M65 31V53 M86 31V53 M50 35 57 47 M102 35 95 47 M44 55H107 M73 66H61Q53 66 53 74V95Q53 103 61 103H94Q102 103 102 95V74Q102 66 94 66H82 M59 84H96',
      inner: 'M46 31H57 M72 31H78 M94 31H105 M70 36V50 M81 36V50 M46 60H105 M72 72H63Q59 72 59 76V93Q59 97 63 97H93Q96 97 96 93V76Q96 72 92 72H82'
    }
  };

  function makeHanSign(word, secondary) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('mv-title-strip', 'mv-han-rails');
    if (secondary) svg.classList.add('mv-plaque-secondary');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const step = 121;
    svg.setAttribute('viewBox', `0 2 ${word.length * step - 6} 115`);
    const faces = secondary ? smallFaces : signFaces;
    const letters = [...word].map((char, index) => {
      const glyph = hanRails[char];
      const pigment = faces[index % faces.length];
      const outer = [glyph.radical?.outer, glyph.outer].filter(Boolean).join(' ');
      const inner = [glyph.radical?.inner, glyph.inner].filter(Boolean).join(' ');
      return `<g transform="translate(${index * step} 0)" class="mv-channel-letter" data-glyph="${char}" style="color:${palettes[pigment][1]};--mv-lamp-offset:${phases[pigment] - index*.08}s">
        <path class="mv-han-outer" d="${outer}"/>
        <path class="mv-han-inner mv-plaque-edge" d="${inner}"/>
      </g>`;
    });
    svg.innerHTML = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${letters.join('')}</g>`;
    return svg;
  }

  function makePlaque(word, {secondary = false} = {}) {
    if (word && [...word].every(char => hanRails[char])) return makeHanSign(word, secondary);
    const ns = 'http://www.w3.org/2000/svg';
    const strip = document.createElementNS(ns, 'svg');
    strip.setAttribute('aria-hidden','true');
    strip.setAttribute('focusable','false');
    strip.classList.add('mv-title-strip');
    if (secondary) strip.classList.add('mv-plaque-secondary');
    const id = 'mv-lit-faces-' + (++serial);
    const tracking = .85;
    const height = 83;
    const depth = secondary ? 1.25 : 2.9;
    const faceWidth = secondary ? .65 : 1.25;
    const edgeWidth = faceWidth + (secondary ? .58 : .97);
    const faces = secondary ? smallFaces : signFaces;
    let advance = 3, glyphIndex = 0;
    const glyphs = [];
    for (const char of word) {
      if (char === ' ') { advance += 18; continue; }
      const glyph = contours[char];
      if (!glyph) continue;
      const i = glyphIndex++;
      const key = id + '-' + i;
      const pigment = faces[(word === 'Weave' ? i + 2 : i) % faces.length];
      const colours = palettes[pigment];
      const face = key + '-face', side = key + '-side', shape = key + '-shape';
      const ref = '#' + shape;
      const [top, centre, bottom, metal] = colours;
      const y = secondary ? 0 : [0,.9,0,1.5][i%4];
      // Upper-right extrusion matches the plaza sign, including its deep counters.
      const wall = [1,.67,.34].map(fraction =>
        `<use href="${ref}" transform="translate(${depth*fraction} ${-depth*fraction})" fill="url(#${side})" stroke="url(#${side})" stroke-width="${edgeWidth}"/>`
      ).join('');
      // Two letters in a group carry the same translucent inlays as the plaza's I and E.
      const inlay = secondary || (i%4!==1 && i%4!==3) ? '' :
        `<use href="${ref}" fill="url(#${id}-${i%4===1?'chevron':'rule'})"/>`;
      glyphs.push(`<g class="mv-channel-letter" transform="translate(${advance} ${y})"
          style="--mv-lamp-offset:${phases[pigment] - i*.06}s">
        <defs>
          <path id="${shape}" d="${glyph.path}"/>
          <linearGradient class="mv-lens-face" id="${face}" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="${top}"/><stop offset=".63" stop-color="${centre}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>
          <linearGradient class="mv-lens-wall" id="${side}" x1="0" y1="0" x2=".86" y2="1"><stop stop-color="${centre}"/><stop offset=".36" stop-color="${metal}"/><stop offset="1" stop-color="${metal}"/></linearGradient>
        </defs>
        ${secondary ? '' : `<use href="${ref}" fill="none" stroke="#fff0cf" stroke-width="4.2" opacity=".7" filter="url(#${id}-spill)"/>`}
        ${wall}
        <use class="mv-lens-rim" href="${ref}" fill="url(#${face})" stroke="${metal}" stroke-width="${edgeWidth}"/>
        ${inlay}
        ${secondary ? '' : `<use href="${ref}" fill="url(#${id}-acrylic)"/>`}
        <use class="mv-plaque-edge" href="${ref}" fill="none" stroke="#fff5da" stroke-width="${faceWidth}"/>
      </g>`);
      advance += glyph.width + tracking;
    }
    strip.setAttribute('viewBox', `0 2 ${advance+depth+2} ${height}`);
    strip.innerHTML = `<defs>
      <radialGradient id="${id}-acrylic" cx="20%" cy="12%" r="115%">
        <stop stop-color="#fffbe5" stop-opacity=".42"/><stop offset=".37" stop-color="white" stop-opacity="0"/>
        <stop offset=".8" stop-color="#51364e" stop-opacity=".08"/><stop offset="1" stop-color="#fff2e0" stop-opacity=".18"/>
      </radialGradient>
      <filter id="${id}-spill" x="-10%" y="-12%" width="120%" height="124%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="1.25"/></filter>
      <pattern id="${id}-chevron" width="13" height="12.5" patternUnits="userSpaceOnUse" patternTransform="rotate(7)">
        <path d="M-3 6l5-2 4 3 5-2 5 3" fill="none" stroke="#fff1c9" opacity=".52" stroke-width=".82"/>
      </pattern>
      <pattern id="${id}-rule" width="7.6" height="7.6" patternUnits="userSpaceOnUse" patternTransform="rotate(22)">
        <path d="M1 0v7.6" stroke="#ffeadd" opacity=".63" stroke-width=".9"/>
      </pattern></defs><g stroke-linejoin="round" stroke-linecap="round">${glyphs.join('')}</g>`;
    return strip;
  }

  function setHeading(heading, english) {
    const lang = english ? 'en' : 'zh';
    if (heading.dataset.signLanguage === lang) return;
    heading.dataset.signLanguage = lang;
    const wording = document.createElement('span');
    wording.className = 'mv-title-wording';
    wording.textContent = english ? 'Course Weave' : '修读经纬';
    const art = document.createElement('span');
    art.className = 'mv-title-glass';
    art.setAttribute('aria-hidden','true');
    if (english) art.append(makePlaque('Course'), makePlaque('Weave'));
    else art.append(makePlaque(wording.textContent));
    heading.replaceChildren(wording, art);
  }

  function setMatrixHeading(heading, english) {
    const lang = english ? 'en' : 'zh';
    if (heading.dataset.signLanguage === lang) return;
    const label = document.createElement('span');
    label.className = 'mv-matrix-name';
    label.textContent = english ? 'Course matrix' : '课程织谱';
    const art = makePlaque(label.textContent, {secondary:true});
    art.classList.add('mv-matrix-lettering');
    heading.dataset.signLanguage = lang;
    heading.replaceChildren(label, art);
  }

  window.MinervaTitle = {setHeading, setMatrixHeading, makePlaque};
})();
