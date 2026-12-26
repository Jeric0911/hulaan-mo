'use strict';
// flat.js — 2D glyph envelope, letter paper, flower icon: shaders, layout, geometry
// ======================= flat glyph-point scene =======================
const FV = `
precision highp float;
attribute vec2 aPos; attribute vec4 aCol; attribute vec4 aParam;
uniform vec2 uRes, uOff, uHeartC, uBtnHome;
uniform float uDpr, uTime, uGlyphPx, uMode, uBuildT, uBuildDur, uFlightDur;
uniform float uEnvHomeY, uEnvOffY, uEh, uEw, uCx, uFlap, uPaperShift;
uniform float uHeartPop, uHeartBeat, uHeartGone, uBtnP, uBtnScale, uScatter;
varying vec3 vColor; varying float vGlyph, vDisc, vQuiet;
float h1(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
vec2 h2(float n) { return vec2(h1(n), h1(n + 17.13)); }
vec2 flatPath(float tb) {
  float k = clamp(tb / uBuildDur, 0.0, 1.0);
  float e = k * k * (3.0 - 2.0 * k);
  vec2 a = vec2(-0.36 * uRes.x, uEnvHomeY - 0.14 * uRes.y);
  vec2 b = vec2( 0.30 * uRes.x, uEnvHomeY + 0.16 * uRes.y);
  vec2 p = mix(a, b, e);
  p.x += 0.05 * uRes.x * sin(e * 5.2 + 0.5);
  p.y += 0.07 * uRes.y * sin(3.14159265 * e);
  return p;
}
void main() {
  float order = aParam.x, seed = aParam.y, seed2 = aParam.z;
  vec2 p = aPos;
  vec3 col = aCol.rgb;
  float glyph = aCol.a * 255.0;
  float sizeMul = 1.0, disc = 0.0;
  bool dead = false;

  if (uMode < 0.5) {                       // static (body / pocket)
    p += uOff;
  } else if (uMode < 1.5) {                // sprinkled in by the butterfly
    p += uOff;
    // start a touch early so the last tile has landed before the heart becomes clickable
    float t0 = order * uBuildDur * 0.9;
    if (uBuildT < t0) {
      dead = true;
    } else {
      float pr = clamp((uBuildT - t0) / uFlightDur, 0.0, 1.0);
      if (pr < 1.0) {
        vec2 hs = h2(seed * 71.0 + 3.7) - 0.5;
        vec2 start = flatPath(t0) + hs * vec2(110.0, 82.0) * min(1.0, uRes.x / 420.0 + 0.4);
        float e = 1.0 - pow(1.0 - pr, 3.0);
        vec2 arc = (h2(seed2 * 53.0 + 1.1) - 0.5) * vec2(46.0, 32.0) * pr * (1.0 - pr)
                 + vec2(0.0, -24.0) * pr * (1.0 - pr);
        p = mix(start, p, e) + arc;
        disc = 1.0;
        col = mix(vec3(1.0, 0.94, 0.84), vec3(1.0), seed);
        sizeMul = 0.58;
      }
    }
  } else if (uMode < 2.5) {                // paper sheet + pocket-V clip
    p.y -= uPaperShift;
    float lx = abs(p.x - uCx);
    float envWorldY = uEnvHomeY + uEnvOffY;
    float envTop = envWorldY + uEh * 0.5;
    float edge = envTop - (0.18 * uEh + 0.44 * uEh * (1.0 - clamp(lx / (uEw * 0.5), 0.0, 1.0)));
    if (uScatter < 0.001 && p.y < edge) dead = true;
  } else if (uMode < 3.5) {                // top flap folding around its hinge
    float th = uFlap * 3.14159265;
    float c = cos(th), s = sin(th);
    float hingeClosed = uEnvHomeY + uEh * 0.5;
    float v = max(0.0, hingeClosed - aPos.y);
    p = vec2(uCx + (aPos.x - uCx) * (1.0 - 0.055 * s * (v / uEh)), hingeClosed + uOff.y - v * c);
    if (uScatter < 0.001) col *= 1.0 - 0.42 * smoothstep(0.0, 0.55, uFlap);
  } else if (uMode < 4.5) {                // heart seal (local coords around its centre)
    if (uHeartPop <= 0.002) {
      dead = true;
    } else {
      p = uHeartC + uOff + aPos * (uHeartPop * uHeartBeat);
      float g = uHeartGone;
      if (g > 0.0) {
        float ang = (seed * 0.72 + 0.28) * 6.2831853;
        vec2 dir = normalize(vec2(cos(ang) - 0.35, sin(ang) + 0.45));
        float e = g * g;
        p += dir * (34.0 + 96.0 * seed2) * e;
        col *= pow(max(0.0, 1.0 - g), 1.35);
        sizeMul *= mix(1.0, 0.55, g);
        if (g >= 0.998) dead = true;
      }
    }
  } else {                                 // flower button icon
    if (uBtnP <= 0.002) {
      dead = true;
    } else {
      p = uBtnHome + aPos * uBtnScale;
      float f = smoothstep(0.0, 1.0, uBtnP);
      col *= f;
      sizeMul *= 0.74 + 0.26 * f;
    }
  }

  if (uScatter > 0.0) {                    // whole flat scene dissolves on flower click
    float e = uScatter * uScatter;
    float ang = (seed * 0.62 + 0.19) * 6.2831853;
    vec2 dir = normalize(vec2(cos(ang), sin(ang) * 0.85 + 0.42));
    p += dir * (0.09 * uRes.x + 46.0) * (0.35 + 0.65 * seed2) * e;
    p.y += (18.0 + 64.0 * h1(seed2 * 91.0)) * e;
    col *= pow(max(0.0, 1.0 - uScatter), 1.25);
    sizeMul *= mix(1.0, 0.62, uScatter);
  }

  vColor = dead ? vec3(0.0) : col;
  vGlyph = glyph;
  vDisc = disc;
  vQuiet = aParam.w;
  gl_Position = dead ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(p.x / (0.5 * uRes.x), p.y / (0.5 * uRes.y), 0.0, 1.0);
  gl_PointSize = dead ? 0.0 : max(1.0, uGlyphPx * sizeMul * (0.94 + 0.12 * seed2) * uDpr);
}`;
const FF = `
precision mediump float;
uniform sampler2D uAtlas; uniform vec2 uAtlasGrid;
varying vec3 vColor; varying float vGlyph, vDisc, vQuiet;
void main() {
  vec2 pc = gl_PointCoord;
  if (vDisc > 0.5) { if (dot(pc - 0.5, pc - 0.5) > 0.25) discard; gl_FragColor = vec4(vColor, 1.0); return; }
  float gi = floor(vGlyph + 0.5);
  vec2 cellUV = vec2(mod(gi, uAtlasGrid.x), floor(gi / uAtlasGrid.x));
  float g = texture2D(uAtlas, (cellUV + pc) / uAtlasGrid).r;
  vec2 d = abs(pc - 0.5);
  // vQuiet = 1: calm writing-paper tiles (almost no grid line, only a faint embossed glyph)
  float border = smoothstep(0.36, 0.5, max(d.x, d.y));
  vec3 base = vColor * mix(0.92 - 0.32 * border, 0.985 - 0.03 * border, vQuiet);
  vec3 addG = mix(vec3(0.22 + 0.34 * vColor) * (1.0 - 0.6 * border), vec3(0.165, 0.150, 0.125), vQuiet);
  gl_FragColor = vec4(base + g * addG, 1.0);
}`;
const PFLAT = makeProgram(FV, FF,
  ['aPos', 'aParam', 'aCol'],
  ['uRes', 'uDpr', 'uTime', 'uGlyphPx', 'uMode', 'uOff', 'uBuildT', 'uBuildDur', 'uFlightDur',
   'uEnvHomeY', 'uEnvOffY', 'uEh', 'uEw', 'uCx', 'uFlap', 'uPaperShift', 'uHeartC', 'uHeartPop',
   'uHeartBeat', 'uHeartGone', 'uBtnHome', 'uBtnP', 'uBtnScale', 'uScatter', 'uAtlas', 'uAtlasGrid']);
gl.useProgram(PFLAT.prog);
gl.uniform1i(PFLAT.U.uAtlas, 0);
gl.uniform2f(PFLAT.U.uAtlasGrid, ATLAS_COLS, ATLAS_ROWS);
gl.useProgram(P3D.prog);
gl.uniform1i(P3D.U.uAtlas, 0);
gl.uniform2f(P3D.U.uAtlasGrid, ATLAS_COLS, ATLAS_ROWS);

// ======================= DOM + config =======================
const hintEl = $('#hint'), heartHit = $('#heartHit'), paperEl = $('#paper'), paperScroll = $('#paperScroll'),
  paperContent = $('#paperContent'), greetingEl = $('#greeting'), bodyEl = $('#body'), closingEl = $('#closing'),
  yourNameEl = $('#yourName'), scrollCue = $('#scrollCue'), flowerBtn = $('#flowerBtn'), replayBtn = $('#replayBtn');
let revealEls = [];

function applyConfig() {
  const clean = (v) => (typeof v === 'string' ? v.trim() : '');
  // every field is optional: missing/empty fields are hidden instead of rendered blank
  const greeting = clean(CONFIG.greeting);
  greetingEl.textContent = greeting;
  greetingEl.hidden = !greeting;

  bodyEl.innerHTML = '';
  const paras = Array.isArray(CONFIG.paragraphs) ? CONFIG.paragraphs : [CONFIG.paragraphs];
  paras.forEach((text) => {
    const raw = text == null ? '' : String(text);
    if (!raw.trim()) return;
    const p = document.createElement('p');
    p.className = 'rv';
    p.textContent = raw;
    bodyEl.appendChild(p);
  });

  const closingLine = clean(CONFIG.closingLine);
  const yourName = clean(CONFIG.yourName);
  closingEl.textContent = closingLine;
  yourNameEl.textContent = yourName;
  closingEl.hidden = !closingLine;
  yourNameEl.hidden = !yourName;
  const signEl = yourNameEl.parentElement;
  const hasSign = !!(closingLine || yourName);
  signEl.hidden = !hasSign;
  signEl.classList.toggle('rv', hasSign);

  // reveal order: greeting (if present), paragraphs, sign block (if present)
  revealEls = [
    ...(greeting ? [greetingEl] : []),
    ...bodyEl.children,
    ...(hasSign ? [signEl] : []),
  ];
  revealEls.forEach((el, i) => { el.style.transitionDelay = (i * 0.14) + 's'; });
}
applyConfig();

function sanitizeGlyphText(s) {
  let out = '';
  for (const raw of String(s).toLowerCase()) {
    const ch = CHARSET_INDEX[raw] !== undefined ? raw : ' ';
    out += ch;
  }
  return out.length ? out : ' ';
}
const PAPER_WORDS = sanitizeGlyphText([CONFIG.greeting, ...(CONFIG.paragraphs || []), CONFIG.closingLine, CONFIG.yourName]
  .filter((s) => typeof s === 'string' && s.trim()).join(' '));
const ENV_WORDS = sanitizeGlyphText("envelope.for.you sealed.with.love open.me.letter.to.you paper.words ");

// ======================= layout =======================
const L = {};
const MODE = { STATIC: 0, BUILD: 1, PAPER: 2, FLAP: 3, HEART: 4, BUTTON: 5 };

function setHitRect(el, cx, cy, w, h) {
  el.style.left = cx + 'px'; el.style.top = cy + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px';
}
function computeLayout() {
  const W = Math.max(280, window.innerWidth || 360);
  const H = Math.max(320, window.innerHeight || 640);
  const css = getComputedStyle(document.documentElement);
  const safeT = parseFloat(css.getPropertyValue('--sat')) || 0;
  const safeB = parseFloat(css.getPropertyValue('--sab')) || 0;
  const cx = W * 0.5;
  const ew = Math.min(W * 0.86, H * 0.78, 540);
  const eh = ew * 0.62;
  const envR = Math.round(clamp(ew * 0.05, 12, 24)); // rounded envelope corners
  const halfW = ew / 2, halfH = eh / 2;
  // paper stays the same width as before even though the envelope is a little smaller
  const pw = Math.min(W * 0.80, 420, ew * 0.925);
  const ext = 10, mEdge = 6;
  const dip = 0.44 * eh * (pw / ew);
  const padX = Math.round(clamp(pw * 0.095, 20, 40));
  const padTop = Math.round(clamp(pw * 0.078, 19, 32));
  const tuckPad = Math.round(dip + ext + mEdge);
  const hk = clamp(ew * 0.052, 16, 24);

  // measure text block at this width
  paperEl.style.width = pw + 'px';
  paperEl.style.setProperty('--px', padX + 'px');
  paperEl.style.setProperty('--pt', padTop + 'px');
  paperEl.style.setProperty('--pb', tuckPad + 'px');
  paperEl.style.height = 'auto';
  const naturalPh = paperContent.offsetHeight;

  // flower button peg: keeps clear of the home indicator on phones, sits a bit lower on short screens
  const padB = safeB + clamp(H * 0.018, 10, 16);
  const iconH = Math.round(clamp(ew * 0.16, 44, 58));
  const iconCY = H - padB - iconH / 2;
  const iconTop = iconCY - iconH / 2;
  const bottomLimit = iconTop - clamp(H * 0.015, 8, 14);
  const topPad = safeT + Math.max(12, H * 0.026);
  const sceneExtra = 0.38 * eh - ext; // distance from paper bottom to envelope bottom
  const maxPh = Math.max(84, bottomLimit - topPad - sceneExtra);
  const ph = Math.min(naturalPh, maxPh);
  const scrollable = naturalPh > ph + 1.5;
  const sceneH = ph + sceneExtra;
  const sceneTop = topPad + Math.max(0, (bottomLimit - topPad - sceneH) / 2);
  const paperTop = sceneTop;
  const paperBottomY = paperTop + ph;
  const envLetterCY = paperBottomY - 0.12 * eh - ext;
  const edgeCenterY = envLetterCY + 0.12 * eh;
  const edgeSideY = edgeCenterY - dip;
  const edgeSideRel = edgeSideY - paperTop;
  const edgeCenterRel = edgeCenterY - paperTop;

  let envHomeCY = Math.min(H * 0.47, H - safeB - 96 - halfH);
  envHomeCY = Math.max(envHomeCY, topPad + halfH + 6);
  const envHomeWY = H / 2 - envHomeCY;
  const envLetterWY = H / 2 - envLetterCY;
  const hintTop = Math.min(H - safeB - 24, envHomeCY + halfH + clamp(H * 0.035, 20, 34));
  const heartCY = envHomeCY + 0.10 * eh - 0.06 * hk;
  const heartWY = envHomeWY - 0.10 * eh + 0.06 * hk;

  Object.assign(L, {
    W, H, cx, safeT, safeB, ew, eh, envR, halfW, halfH, pw, ph, naturalPh, scrollable, paperLeft: cx - pw / 2, paperTop, paperBottomY,
    envHomeCY, envLetterCY, envHomeWY, envLetterWY, topPad, bottomLimit, iconH, iconCY, flowerCY: iconCY,
    heartCY, heartWY, hintTop, dip, ext, tuckPad, edgeCenterY, edgeSideY, edgeSideRel, edgeCenterRel, padX, padTop, hk, sceneTop,
  });
  L.paperHiddenShift = ph + 46;

  const clip = `polygon(0px 0px, 100% 0px, 100% ${edgeSideRel.toFixed(2)}px, 50% ${edgeCenterRel.toFixed(2)}px, 0px ${edgeSideRel.toFixed(2)}px)`;
  paperEl.style.left = (cx - pw / 2) + 'px';
  paperEl.style.top = paperTop + 'px';
  paperEl.style.width = pw + 'px';
  paperEl.style.height = ph + 'px';
  paperEl.style.clipPath = clip;
  paperEl.style.webkitClipPath = clip;
  paperEl.classList.toggle('is-scrollable', scrollable);
  paperScroll.tabIndex = scrollable ? 0 : -1;

  hintEl.style.left = cx + 'px';
  hintEl.style.top = hintTop + 'px';
  const hitH = Math.round(clamp(ew * 0.20, 64, 86));
  setHitRect(heartHit, cx, heartCY, hitH, hitH);
  flowerBtn.style.left = cx + 'px';
  flowerBtn.style.top = iconCY + 'px';
  flowerBtn.style.width = Math.round(iconH * 1.35) + 'px';
  flowerBtn.style.height = Math.round(iconH * 1.4) + 'px';
  scrollCue.style.left = cx + 'px';
  scrollCue.style.top = (edgeCenterY - 30) + 'px';
  updateScrollUI();
}

let S = null;
function updateScrollUI() {
  if (!S || !L.scrollable || S.phase !== 'letter') {
    paperEl.classList.remove('at-bottom', 'fade-bottom');
    scrollCue.classList.remove('show');
    scrollCue.tabIndex = -1;
    return;
  }
  const atBottom = paperScroll.scrollTop + paperScroll.clientHeight >= paperScroll.scrollHeight - 4;
  paperEl.classList.toggle('at-bottom', atBottom);
  paperEl.classList.toggle('fade-bottom', !atBottom);
  scrollCue.classList.toggle('show', !atBottom);
  scrollCue.tabIndex = atBottom ? -1 : 0;
}

// ======================= build flat glyph-point geometry =======================
const F = { x: [], y: [], c: [], p: [], groups: {}, size: {}, n: 0 };
const bufF = { pos: gl.createBuffer(), col: gl.createBuffer(), par: gl.createBuffer() };

function gAt(text, i) {
  const n = text.length;
  const idx = ((i % n) + n) % n;
  return CHARSET_INDEX[text[idx]] !== undefined ? CHARSET_INDEX[text[idx]] : 0;
}
function jit(c, v) { return [c[0] * v, c[1] * v, c[2] * v]; }

function buildFlatPoints() {
  const R = rng(20241225);
  F.x.length = 0; F.y.length = 0; F.c.length = 0; F.p.length = 0;
  F.groups = {}; F.size = {}; F.n = 0;
  let cur = null;
  const begin = (name) => { cur = { name, first: F.x.length }; };
  const end = () => { F.groups[cur.name] = { first: cur.first, count: F.x.length - cur.first }; cur = null; };
  const add = (x, y, c, glyph, order, seed, seed2, quiet) => {
    F.x.push(x); F.y.push(y);
    F.c.push(clamp(Math.round(c[0]), 0, 255), clamp(Math.round(c[1]), 0, 255), clamp(Math.round(c[2]), 0, 255), glyph);
    F.p.push(order, seed, seed2, quiet || 0);
  };

  const envFill = ENV_WORDS.replace(/ /g, '');
  const rw = () => CHARSET_INDEX[envFill[(R() * envFill.length) | 0]];
  const { W, H, ew, eh, halfW, halfH, pw, ph, envHomeWY, envR } = L;
  const ce = clamp(ew / 92, 4.2, 5.6);
  const orderAt = (ly, bias) => clamp01(0.80 * clamp01((ly + halfH) / eh) + 0.20 * R() + (bias || 0));
  const envLine = (x1, y1, x2, y2, spacing, col, text, seedLo, seedHi, offset) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(2, Math.round(len / spacing));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const lx = mix(x1, x2, t), ly = mix(y1, y2, t);
      add(lx, envHomeWY - ly, jit(col, 0.975 + 0.045 * R()), gAt(text, k + (offset || 0)), orderAt(ly), R(), seedLo + (seedHi - seedLo) * R());
    }
  };
  // rounded corners: tile mask + arc and trimmed-corner helpers for the outlines
  const inRR = (lx, ly) => {
    const dx = Math.max(0, Math.abs(lx) - (halfW - envR));
    const dy = Math.max(0, Math.abs(ly) - (halfH - envR));
    return dx * dx + dy * dy <= envR * envR;
  };
  const envArc = (acx, acy, a0, a1, spacing, col, text, seedLo, seedHi, offset) => {
    const n = Math.max(2, Math.round(Math.abs(a1 - a0) * envR / spacing));
    for (let k = 0; k < n; k++) {
      const a = mix(a0, a1, (k + 0.5) / n);
      const lx = acx + Math.cos(a) * envR, ly = acy + Math.sin(a) * envR;
      add(lx, envHomeWY - ly, jit(col, 0.975 + 0.045 * R()), gAt(text, k + (offset || 0)), orderAt(ly), R(), seedLo + (seedHi - seedLo) * R());
    }
  };
  // where a line from an envelope corner (sx, sy) toward (tx, ty) meets the rounded corner arc
  const cornerPoint = (sx, sy, tx, ty) => {
    const C = [sx * halfW, sy * halfH], O = [sx * (halfW - envR), sy * (halfH - envR)];
    const vx = tx - C[0], vy = ty - C[1], ox = C[0] - O[0], oy = C[1] - O[1];
    const a = vx * vx + vy * vy, b = 2 * (ox * vx + oy * vy), c = ox * ox + oy * oy - envR * envR;
    const t = (-b - Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
    return [C[0] + vx * t, C[1] + vy * t];
  };
  const cornerAngle = (acx, acy, p) => {
    const a = Math.atan2(p[1] - acy, p[0] - acx);
    return a < 0 ? a + Math.PI * 2 : a;
  };
  const R0 = envR, cxL = -halfW + R0, cxR = halfW - R0, cyT = -halfH + R0, cyB = halfH - R0;

  // ----- body (back of envelope: four flat-shaded fold regions) -----
  begin('body');
  const nCols = Math.max(2, Math.round(ew / ce)), nRows = Math.max(2, Math.round(eh / ce));
  const sx = ew / nCols, sy = eh / nRows;
  const flapTipY = -halfH + 0.60 * eh; // = 0.10 * eh
  for (let j = 0; j < nRows; j++) for (let i = 0; i < nCols; i++) {
    const lx = -halfW + (i + 0.5) * sx, ly = -halfH + (j + 0.5) * sy;
    if (!inRR(lx, ly)) continue;                                              // rounded corners
    const ax = Math.abs(lx) / halfW;
    let base;
    if (ly <= -halfH + 0.60 * eh * (1 - ax)) base = [228, 214, 190];        // under the flap
    else if (ly > 0.10 * eh + 0.40 * eh * ax) base = [241, 229, 207];        // bottom fold
    else base = lx < 0 ? [234, 221, 199] : [227, 213, 189];                  // side folds
    add(lx, envHomeWY - ly, jit(base, 0.97 + 0.06 * R()), rw(), orderAt(ly), R(), 0.24 + 0.48 * R());
  }
  // bottom-corner seams up to the flap tip (trimmed to the rounded corners)
  const seamBL = cornerPoint(-1, 1, 0, flapTipY), seamBR = cornerPoint(1, 1, 0, flapTipY);
  envLine(seamBL[0], seamBL[1], 0, flapTipY, ce * 0.80, [252, 244, 228], 'seal()', 0.72, 0.90, 0);
  envLine(seamBR[0], seamBR[1], 0, flapTipY, ce * 0.80, [252, 244, 228], 'seal()', 0.72, 0.90, 3);
  // outer outline (rounded rectangle)
  envLine(-halfW + R0, -halfH, halfW - R0, -halfH, ce * 0.78, [255, 250, 238], 'open.letter()', 0.82, 0.98, 0);
  envArc(cxR, cyT, 1.5 * Math.PI, 2 * Math.PI, ce * 0.76, [255, 250, 238], 'open.letter()', 0.82, 0.98, 5);
  envLine(halfW, cyT, halfW, cyB, ce * 0.78, [255, 250, 238], 'open.letter()', 0.82, 0.98, 5);
  envArc(cxR, cyB, 0, 0.5 * Math.PI, ce * 0.76, [255, 250, 238], 'open.letter()', 0.82, 0.98, 9);
  envLine(halfW - R0, halfH, -halfW + R0, halfH, ce * 0.78, [255, 250, 238], 'open.letter()', 0.82, 0.98, 9);
  envArc(cxL, cyB, 0.5 * Math.PI, Math.PI, ce * 0.76, [255, 250, 238], 'open.letter()', 0.82, 0.98, 13);
  envLine(-halfW, cyB, -halfW, cyT, ce * 0.78, [255, 250, 238], 'open.letter()', 0.82, 0.98, 13);
  envArc(cxL, cyT, Math.PI, 1.5 * Math.PI, ce * 0.76, [255, 250, 238], 'open.letter()', 0.82, 0.98, 0);
  F.size.body = ce * 0.92;
  end();

  // ----- top flap (triangle, folds up around the top edge) -----
  begin('flap');
  const nRowsF = Math.max(2, Math.round(0.60 * eh / ce)), syF = 0.60 * eh / nRowsF;
  const qTL = cornerPoint(-1, -1, 0, flapTipY), qTR = cornerPoint(1, -1, 0, flapTipY);
  const angTL = cornerAngle(cxL, cyT, qTL), angTR = cornerAngle(cxR, cyT, qTR);
  for (let j = 0; j < nRowsF; j++) for (let i = 0; i < nCols; i++) {
    const lx = -halfW + (i + 0.5) * sx, ly = -halfH + (j + 0.5) * syF;
    if (!inRR(lx, ly)) continue;                                              // rounded top corners
    const ax = Math.abs(lx) / halfW;
    if (ly > -halfH + 0.60 * eh * (1 - ax) - 0.26 * ce) continue;
    const base = mixc([255, 246, 229], [244, 231, 209], clamp01((ly + halfH) / (0.60 * eh)));
    add(lx, envHomeWY - ly, jit(base, 0.98 + 0.04 * R()), rw(), orderAt(ly), R(), 0.24 + 0.48 * R());
  }
  // outline follows the rounded top corners, then runs down to the flap tip
  const colFl = [255, 251, 240], txtFl = 'sealed.with.love()';
  envLine(-halfW + R0, -halfH, halfW - R0, -halfH, ce * 0.78, colFl, txtFl, 0.84, 0.98, 0);
  envArc(cxR, cyT, 1.5 * Math.PI, angTR, ce * 0.76, colFl, txtFl, 0.84, 0.98, 4);
  envLine(qTR[0], qTR[1], 0, flapTipY, ce * 0.78, colFl, txtFl, 0.84, 0.98, 4);
  envLine(qTL[0], qTL[1], 0, flapTipY, ce * 0.78, colFl, txtFl, 0.84, 0.98, 8);
  envArc(cxL, cyT, angTL, 1.5 * Math.PI, ce * 0.76, colFl, txtFl, 0.84, 0.98, 8);
  F.size.flap = ce * 0.92;
  end();

  // ----- paper sheet (spells the letter itself) -----
  begin('paper');
  const cpT = clamp(pw / 74, 4.0, 5.0);
  const pCols = Math.max(4, Math.round(pw / cpT)), pRows = Math.max(4, Math.round(ph / cpT));
  const psx = pw / pCols, psy = ph / pRows;
  let wi = 0;
  for (let i = 0; i < pRows; i++) for (let j = 0; j < pCols; j++) {
    const sxPx = L.paperLeft + (j + 0.5) * psx, syPx = L.paperTop + (i + 0.5) * psy;
    const wx = sxPx - W / 2, wy = H / 2 - syPx;
    const edge = i === 0 || i === pRows - 1 || j === 0 || j === pCols - 1;
    // warm kraft brown paper: lighter rim, slightly deeper interior
    const base = edge ? [203, 166, 122] : [187, 148, 106];
    const glyph = gAt(PAPER_WORDS, wi++);
    // quiet = 1: calm paper tile (the DOM serif text lies on top and must stay easy to read)
    add(wx, wy, jit(base, edge ? 1.0 : 0.992 + 0.014 * R()), glyph, 0, R(), edge ? 0.86 + 0.10 * R() : 0.30 + 0.40 * R(), 1);
  }
  F.size.paper = Math.min(psx, psy) * 1.04;
  end();

  // ----- front pocket (V opening that the paper tucks into) -----
  begin('pocket');
  const sideY = -halfH + 0.18 * eh, vcY = -halfH + 0.62 * eh;
  const cBL = cornerPoint(-1, 1, 0, vcY), cBR = cornerPoint(1, 1, 0, vcY);
  const segDist = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay;
    const t = clamp01(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  for (let j = 0; j < nRows; j++) for (let i = 0; i < nCols; i++) {
    const lx = -halfW + (i + 0.5) * sx, ly = -halfH + (j + 0.5) * sy;
    if (!inRR(lx, ly)) continue;                                              // rounded bottom corners
    const ax = Math.abs(lx) / halfW;
    const edgeY = sideY + 0.44 * eh * (1 - ax);
    if (ly <= edgeY + 0.34 * ce) continue;
    if (ly >= halfH - 0.30 * ce || ax >= 0.988) continue;
    let base = lx < 0 ? [246, 235, 216] : [241, 229, 209];
    const d1 = segDist(lx, ly, 0, vcY, cBL[0], cBL[1]), d2 = segDist(lx, ly, 0, vcY, cBR[0], cBR[1]);
    const crease = Math.min(d1, d2) < 0.85 * ce;
    if (crease) base = [252, 243, 227];
    add(lx, envHomeWY - ly, jit(base, 0.972 + 0.05 * R()), rw(), 0, R(), crease ? 0.7 : 0.26 + 0.4 * R());
  }
  envLine(-halfW, sideY, 0, vcY, ce * 0.74, [255, 250, 238], 'paper.words()', 0.84, 0.98, 0);
  envLine(0, vcY, halfW, sideY, ce * 0.74, [255, 250, 238], 'paper.words()', 0.84, 0.98, 4);
  // pocket outline: sides + rounded bottom corners
  const colPk = [253, 247, 234];
  envLine(-halfW, sideY, -halfW, cyB, ce * 0.80, colPk, 'fold()', 0.80, 0.94, 0);
  envArc(cxL, cyB, 0.5 * Math.PI, Math.PI, ce * 0.78, colPk, 'fold()', 0.80, 0.94, 2);
  envLine(-halfW + R0, halfH, halfW - R0, halfH, ce * 0.80, colPk, 'fold()', 0.80, 0.94, 2);
  envArc(cxR, cyB, 0, 0.5 * Math.PI, ce * 0.78, colPk, 'fold()', 0.80, 0.94, 5);
  envLine(halfW, cyB, halfW, sideY, ce * 0.80, colPk, 'fold()', 0.80, 0.94, 5);
  F.size.pocket = ce * 0.92;
  end();

  // ----- heart seal (local offsets around the heart centre) -----
  begin('heart');
  const hk = L.hk, csH = clamp(hk * 0.138, 2.3, 2.8);
  const heartText = "<3<3 love <3<3";
  let hi = 0;
  for (let yy = -1.18 * hk; yy <= 1.2 * hk; yy += csH) for (let xx = -1.26 * hk; xx <= 1.26 * hk; xx += csH) {
    const X = xx / hk, Y = yy / hk;
    const f = Math.pow(X * X + Y * Y - 1, 3) - X * X * Y * Y * Y;
    if (f > 0.015) continue;
    const h = clamp01(0.50 + 0.60 * (-0.60 * X + 0.52 * Y));
    let c = mixc([146, 14, 28], [212, 30, 44], clamp01(h * 1.25 - 0.05));
    const hl = Math.exp(-Math.pow((X + 0.46) / 0.34, 2) - Math.pow((Y - 0.40) / 0.26, 2));
    c = mixc(c, [248, 104, 94], clamp01(hl * 0.95));
    c = mixc(c, [255, 176, 156], clamp01((hl - 0.52) * 0.9));
    add(xx, yy, jit(c, 0.97 + 0.06 * R()), gAt(heartText, hi++), 0, R(), 0.42 + 0.48 * R());
  }
  F.size.heart = csH * 1.06;
  end();

  // ----- flower button icon (petals, stem, leaves, centre) -----
  begin('button');
  const IH = L.iconH, rB = IH * 0.30, cB = IH * 0.20;
  const csB = clamp(IH * 0.052, 2.35, 2.8);
  let bi = 0;
  for (let dy = -rB * 1.14; dy <= rB * 1.14; dy += csB) for (let dx = -rB * 1.14; dx <= rB * 1.14; dx += csB) {
    const r = Math.hypot(dx, dy);
    if (r > rB * 1.15) continue;
    const th = Math.atan2(dy, dx);
    const k = Math.round(th / (Math.PI / 4)), phi = k * Math.PI / 4;
    const al = r * Math.cos(th - phi), ac = r * Math.sin(th - phi);
    if (al < 0.24 * rB) continue;
    const e = Math.pow(al / (0.97 * rB), 2) + Math.pow(ac / (0.30 * rB), 2);
    if (e > 1) continue;
    const base = mixc([244, 237, 222], [255, 252, 243], clamp01(al / rB));
    add(dx, cB + dy, jit(base, 0.97 + 0.05 * R()), gAt('bloom()', bi++), 0, R(), 0.30 + 0.42 * R());
  }
  // stem
  for (const ox of [-0.46 * csB, 0.46 * csB]) {
    for (let y = cB - rB * 0.30; y >= -IH * 0.5 + 0.4 * csB; y -= csB * 0.88) {
      const g = 0.92 + 0.16 * R();
      add(ox, y, [116 * g, 152 * g, 112 * g], gAt('grow()', (y * 3) | 0), 0, R(), 0.40 + 0.16 * R());
    }
  }
  // two leaves
  for (const side of [-1, 1]) {
    const ang = side > 0 ? 0.42 : Math.PI - 0.42;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const lcx = side * rB * 0.62, lcy = cB - rB * 0.95, la = rB * 0.54, lb = rB * 0.21;
    const ext = la + csB;
    for (let dy = -ext; dy <= ext; dy += csB) for (let dx = -ext; dx <= ext; dx += csB) {
      const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
      const e = Math.pow(u / la, 2) + Math.pow(v / lb, 2);
      if (e > 1) continue;
      const g = 0.94 + 0.14 * R();
      const base = mixc([108, 146, 108], [158, 188, 138], clamp01(u / la * 0.6 + 0.45));
      add(lcx + dx, lcy + dy, [base[0] * g, base[1] * g, base[2] * g], gAt('leaf()', (dx * 5 + dy * 3) | 0), 0, R(), 0.42 + 0.16 * R());
    }
  }
  // centre disc
  const rC = rB * 0.37;
  for (let dy = -rC; dy <= rC; dy += csB * 0.86) for (let dx = -rC; dx <= rC; dx += csB * 0.86) {
    if (Math.hypot(dx, dy) > rC) continue;
    const h = clamp01(0.50 - 0.72 * (dx / rC) + 0.55 * (dy / rC));
    const base = mixc([192, 36, 46], [252, 126, 98], clamp01(h * 1.15 - 0.06));
    add(dx, cB + dy, jit(base, 0.97 + 0.05 * R()), gAt('love', bi++), 0, R(), 0.44 + 0.12 * R());
  }
  F.size.button = csB * 1.06;
  end();

  F.n = F.x.length;
  const pos = new Float32Array(F.n * 2);
  for (let i = 0; i < F.n; i++) { pos[i * 2] = F.x[i]; pos[i * 2 + 1] = F.y[i]; }
  gl.bindBuffer(gl.ARRAY_BUFFER, bufF.pos); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufF.col); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(F.c), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufF.par); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(F.p), gl.DYNAMIC_DRAW);
}
function bindFlat() {
  gl.bindBuffer(gl.ARRAY_BUFFER, bufF.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufF.par); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufF.col); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.disableVertexAttribArray(3);
}

