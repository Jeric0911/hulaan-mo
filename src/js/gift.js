'use strict';
// gift.js — state machine, flat butterfly, rendering, input, boot
// ======================= gift state machine =======================
const BUILD_DUR = 2.35, FLIGHT_DUR = 0.95;
const HEART_START = BUILD_DUR * 0.86 + FLIGHT_DUR * 0.55;
const HEART_DUR = 0.50;
const HEART_READY = HEART_START + HEART_DUR + 0.04;
const HINT_AT = BUILD_DUR + FLIGHT_DUR - 0.28;
const LETTER_DELAY = 2.38;
const DISSOLVE_CUT = 1.05, DISSOLVE_SCATTER = 0.82;

S = {
  phase: 'sealed', buildT: 0, phaseT: 0, letterT: 0, dissolveT: 0, bouquetT: 0,
  t: 0, envOffY: 0, flap: 0, paperShift: 0, scatter: 0,
  heartPop: 0, heartBeat: 1, heartGone: 0, heartReady: false,
  buttonP: 0, btnHover: 0, btnHoverTarget: 0, buttonReady: false,
  hintShown: false, replayShown: false,
  bz: { dragYaw: 0, dragPitch: 0, userZoom: 1, drag: false, lastX: 0, lastY: 0 },
};
S.paperShift = L.paperHiddenShift;

function heartPopAt(t) {
  const k = clamp01((t - HEART_START) / HEART_DUR);
  return k <= 0 ? 0 : easeOutBack(k);
}
function heartBeatAt(t) {
  const bt = ((t % 1.15) + 1.15) % 1.15;
  return 1 + 0.062 * (Math.exp(-Math.pow((bt - 0.16) / 0.065, 2)) + 0.55 * Math.exp(-Math.pow((bt - 0.40) / 0.08, 2)));
}

function openLetter() {
  if (S.phase !== 'sealed' || !S.heartReady) return;
  S.phase = 'opening'; S.phaseT = 0;
  S.heartReady = false;
  heartHit.disabled = true; heartHit.classList.remove('ready');
  hintEl.classList.remove('in');
  paperScroll.scrollTop = 0;
}
function enterLetter() {
  S.phase = 'letter'; S.phaseT = 0; S.letterT = 0;
  S.envOffY = L.envLetterWY - L.envHomeWY; S.flap = 1; S.paperShift = 0; S.heartGone = 1;
  S.buttonP = 0; S.buttonReady = false;
  paperEl.classList.remove('is-dissolving');
  paperEl.classList.add('is-on');
  void paperEl.offsetWidth;
  paperEl.classList.add('is-letter');
  paperScroll.scrollTop = 0;
  revealEls.forEach((el) => el.classList.add('in'));
  updateScrollUI();
}
function startDissolve() {
  if (S.phase !== 'letter' || !S.buttonReady) return;
  S.phase = 'dissolve'; S.dissolveT = 0; S.phaseT = 0;
  S.buttonReady = false; flowerBtn.disabled = true; flowerBtn.classList.remove('ready');
  S.btnHoverTarget = 0; S.btnHover = 0;
  paperEl.classList.remove('is-letter', 'fade-bottom', 'at-bottom');
  paperEl.classList.add('is-dissolving');
  scrollCue.classList.remove('show'); scrollCue.tabIndex = -1;
}
function enterFlower() {
  S.phase = 'flower'; S.bouquetT = 0; S.phaseT = 0; S.replayShown = false;
  S.scatter = 0; S.buttonP = 0;
  paperEl.classList.remove('is-on', 'is-letter', 'is-dissolving', 'fade-bottom', 'at-bottom');
  scrollCue.classList.remove('show'); scrollCue.tabIndex = -1;
  replayBtn.classList.remove('show'); replayBtn.tabIndex = -1;
  if (document.activeElement === replayBtn) replayBtn.blur();
  hintEl.classList.remove('in');
  S.bz.dragYaw = 0; S.bz.dragPitch = 0; S.bz.userZoom = 1; S.bz.drag = false;
}
function resetGift() {
  S.phase = 'sealed'; S.buildT = 0; S.phaseT = 0; S.letterT = 0; S.dissolveT = 0; S.bouquetT = 0;
  S.envOffY = 0; S.flap = 0; S.paperShift = L.paperHiddenShift; S.scatter = 0;
  S.heartPop = 0; S.heartGone = 0; S.heartReady = false;
  S.buttonP = 0; S.btnHover = 0; S.btnHoverTarget = 0; S.buttonReady = false;
  S.hintShown = false; S.replayShown = false;
  S.bz.dragYaw = 0; S.bz.dragPitch = 0; S.bz.userZoom = 1; S.bz.drag = false;
  hintEl.classList.remove('in');
  heartHit.disabled = true; heartHit.classList.remove('ready');
  flowerBtn.disabled = true; flowerBtn.classList.remove('ready');
  paperEl.classList.remove('is-on', 'is-letter', 'is-dissolving', 'fade-bottom', 'at-bottom');
  paperEl.classList.toggle('is-scrollable', L.scrollable);
  paperScroll.scrollTop = 0;
  revealEls.forEach((el) => el.classList.remove('in'));
  scrollCue.classList.remove('show'); scrollCue.tabIndex = -1;
  replayBtn.classList.remove('show'); replayBtn.tabIndex = -1;
  if (document.activeElement === replayBtn) replayBtn.blur();
  updateScrollUI();
}

function updateState(dt) {
  S.t += dt;
  S.heartBeat = heartBeatAt(S.t);
  const ph = S.phase;
  if (ph === 'sealed') {
    S.buildT += dt; S.phaseT += dt;
    S.envOffY = 0; S.flap = 0; S.heartGone = 0; S.buttonP = 0; S.scatter = 0;
    S.paperShift = L.paperHiddenShift;
    S.heartPop = heartPopAt(S.buildT);
    if (!S.hintShown && S.buildT >= HINT_AT) { S.hintShown = true; hintEl.classList.add('in'); }
    if (!S.heartReady && S.buildT >= HEART_READY) {
      S.heartReady = true; heartHit.disabled = false; heartHit.classList.add('ready');
    }
  } else if (ph === 'opening') {
    S.phaseT += dt;
    S.heartGone = clamp01(S.phaseT / 0.78);
    S.flap = easeInOutCubic(clamp01((S.phaseT - 0.04) / 0.92));
    const ee = easeInOutCubic(clamp01(S.phaseT / 1.25));
    S.envOffY = (L.envLetterWY - L.envHomeWY) * ee;
    const pe = 0.5 - 0.5 * Math.cos(Math.PI * clamp01((S.phaseT - 0.55) / 1.75));
    S.paperShift = L.paperHiddenShift * (1 - pe);
    S.buttonP = 0; S.scatter = 0;
    if (S.phaseT >= LETTER_DELAY) enterLetter();
  } else if (ph === 'letter') {
    S.phaseT += dt; S.letterT += dt;
    S.envOffY = L.envLetterWY - L.envHomeWY; S.flap = 1; S.paperShift = 0; S.heartGone = 1; S.scatter = 0;
    const targetP = easeOutCubic(clamp01((S.letterT - 0.22) / 0.62));
    S.buttonP = BQ.ready ? Math.min(targetP, S.buttonP + dt / 0.55) : 0;
    if (!S.buttonReady && BQ.ready && S.buttonP > 0.55) {
      S.buttonReady = true; flowerBtn.disabled = false; flowerBtn.classList.add('ready');
    }
    S.btnHover += (S.btnHoverTarget - S.btnHover) * Math.min(1, dt * 10);
  } else if (ph === 'dissolve') {
    S.dissolveT += dt; S.phaseT += dt;
    S.scatter = clamp01(S.dissolveT / DISSOLVE_SCATTER);
    if (S.dissolveT >= DISSOLVE_CUT) enterFlower();
  } else if (ph === 'flower') {
    S.bouquetT += dt;
    if (!S.replayShown && S.bouquetT > 8.4) { S.replayShown = true; replayBtn.classList.add('show'); replayBtn.tabIndex = 0; }
  }
}

// ======================= flat-scene butterfly =======================
function flatPathJS(tb) {
  const k = clamp01(tb / BUILD_DUR), e = k * k * (3 - 2 * k);
  const ax = -0.36 * L.W, ay = L.envHomeWY - 0.14 * L.H;
  const bx = 0.30 * L.W, by = L.envHomeWY + 0.16 * L.H;
  let x = mix(ax, bx, e), y = mix(ay, by, e);
  x += 0.05 * L.W * Math.sin(e * 5.2 + 0.5);
  y += 0.07 * L.H * Math.sin(Math.PI * e);
  return [x, y];
}
function flatPerch() {
  // perched just above the top-right of the letter; clamped so it never leaves the viewport on short screens
  return [L.pw * 0.36, Math.min((L.H / 2 - L.paperTop) + 19, L.H / 2 - 50)];
}
function flatBaseScale() { return clamp(L.ew * 0.30, 90, 118); }
function flowerStartInfo() {
  // where the bouquet-build butterfly starts (flower scene, bouquetT = 0), projected into the flat scene
  const aspect = canvas.width / canvas.height;
  const view = flowerCamState(0, null, aspect);
  const f = (L.H / 2) / Math.tan(FOV / 2);           // CSS px focal length = flat camera distance
  const zEnd = 22, depthFlat = f - zEnd;
  const proj = (P) => {
    const v = sub(P, view.eye), depth = -dot(v, view.z);
    return { x: L.W / 2 + dot(v, view.x) / depth * f, y: L.H / 2 - dot(v, view.y) / depth * f, depth };
  };
  const a = proj(pathPos(0)), b = proj(pathPos(0.4));
  const dx = b.x - a.x, dy = -(b.y - a.y), dl = Math.hypot(dx, dy) || 1;
  const s = depthFlat / f;
  return {
    sx: a.x, sy: a.y, depth: a.depth, depthFlat, zEnd,
    tx: (a.x - L.W / 2) * s, ty: (L.H / 2 - a.y) * s,     // flat-scene coords (centered, y up)
    dx: dx / dl, dy: dy / dl,                              // screen heading of the bouquet build (flat coords)
  };
}
function flatDissolvePos(dt) {
  // one smooth swoop from the paper-top perch down to the bouquet's launch spot, wheeling in along the
  // same heading the 3D butterfly starts on; starts and ends at rest so click and handoff are seamless
  const info = flowerStartInfo();
  const P0 = flatPerch(), T = [info.tx, info.ty];
  // shorter approach curl on narrow phones keeps the whole wing comfortably inside the screen edge
  const dA = clamp(0.085 * Math.min(L.W, L.H), 26, 84) * clamp(L.W / 700, 0.62, 1);
  const A = [T[0] - info.dx * dA, T[1] - info.dy * dA];  // approach point along the build heading
  const C1 = [P0[0] + (A[0] - P0[0]) * 0.4 + 0.03 * L.W, P0[1] + (A[1] - P0[1]) * 0.4 + 0.16 * L.H];
  const q = clamp01(dt / DISSOLVE_CUT), e = easeInOutCubic(q), u = 1 - e;
  const x = u * u * u * P0[0] + 3 * u * u * e * C1[0] + 3 * u * e * e * A[0] + e * e * e * T[0];
  const y = u * u * u * P0[1] + 3 * u * u * e * C1[1] + 3 * u * e * e * A[1] + e * e * e * T[1];
  const bobK = 1 - e;
  return [
    x + Math.sin(S.t * 1.75) * 5.0 * Math.min(1, L.W / 380) * bobK,
    y + Math.cos(S.t * 2.3) * 3.4 * bobK,
  ];
}
function flatPosAt(tb, pt, phase) {
  const bobx = Math.sin(S.t * 1.75) * 5.0 * Math.min(1, L.W / 380);
  const boby = Math.cos(S.t * 2.3) * 3.4;
  const hc = [L.ew * 0.30, L.envHomeWY + L.eh * 0.5 + 27];
  if (phase === 'sealed') {
    if (tb <= BUILD_DUR) return flatPathJS(tb);
    const pe = flatPathJS(BUILD_DUR);
    const bl = smooth01(0, 1, clamp01((tb - BUILD_DUR) / 0.95));
    return [mix(pe[0], hc[0] + bobx * bl, bl), mix(pe[1], hc[1] + boby * bl, bl)];
  }
  const hl = flatPerch();
  const k = smooth01(0, 1, clamp01((pt - 0.25) / 1.5));
  return [mix(hc[0], hl[0], k) + bobx, mix(hc[1], hl[1], k) + boby];
}
function getFlatButterflyPose() {
  const phase = S.phase;
  const tb = S.buildT, dl = S.dissolveT;
  const pt = phase === 'opening' ? S.phaseT : phase === 'letter' ? LETTER_DELAY + S.letterT : 0;
  const at = (dtb, dpt, ddl) => phase === 'sealed' ? flatPosAt(dtb, 0, 'sealed')
    : phase === 'dissolve' ? flatDissolvePos(ddl) : flatPosAt(dtb, dpt, phase);
  const p0 = at(tb, pt, dl);
  const pA = at(tb + 0.035, pt + 0.035, dl + 0.035), pB = at(tb - 0.035, pt - 0.035, dl - 0.035);
  const vx = (pA[0] - pB[0]) / 0.07, vy = (pA[1] - pB[1]) / 0.07;
  const speed = Math.hypot(vx, vy);
  const building = phase === 'sealed' && S.buildT < BUILD_DUR;
  const q = phase === 'dissolve' ? clamp01(dl / DISSOLVE_CUT) : 0;
  let fx, fy, fz;
  if (building) {
    fx = vx; fy = vy + 12; fz = 15;
  } else {
    const w = clamp01(speed / 26) * 0.75;
    const face = phase === 'sealed' ? [-0.58, -0.44, 0.30] : [-0.82, -0.18, 0.28];
    const vs = phase === 'dissolve' && speed > 0.001 ? 1 / speed : 1; // swoop speeds are hundreds of px/s
    fx = face[0] * (1 - w) + vx * vs * w;
    fy = face[1] * (1 - w) + vy * vs * w + 0.08 * Math.sin(S.t * 1.1);
    fz = face[2] * (1 - w) + 0.25 * w + 0.10 * Math.sin(S.t * 0.9);
    if (phase === 'dissolve') {
      // keep the wings open mid-flight (lean toward the viewer), then wheel into the exact starting
      // orientation of the 3D bouquet butterfly
      const bl = smooth01(0.62, 1, q), target = butterflyPose(0, null).rot;
      fz += 0.42 * smooth01(0, 0.3, q) * (1 - bl);
      fx = mix(fx, target[0], bl); fy = mix(fy, target[1], bl); fz = mix(fz, target[2], bl);
    }
  }
  const fwd = norm([fx, fy, fz]);
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const rot = new Float32Array([fwd[0], fwd[1], fwd[2], up[0], up[1], up[2], right[0], right[1], right[2]]);
  let flap;
  if (building) flap = 0.78 * Math.sin(S.t * 16.5);
  else if (phase === 'dissolve') {
    const live = 0.60 * Math.sin(S.t * 8.2 + 0.4);
    const launch = 0.22 + 0.70 * Math.sin((dl - DISSOLVE_CUT) * 15); // lands on 0.22, in step with butterflyPose(0)
    const sw = smooth01(0.06, 0.42, q);
    flap = live * (1 - sw) + launch * sw;
  } else flap = 0.60 * Math.sin(S.t * 8.2 + 0.4);
  let scale = flatBaseScale(), cell = 2.35, z = 22 + 8 * Math.sin(S.t * 1.4);
  if (phase === 'dissolve') {
    // grow smoothly to the bouquet butterfly's exact on-screen size and position
    const info = flowerStartInfo();
    const kq = easeInOutCubic(q);
    const cell3 = P3 && PBF ? P3.cell * 1.08 * info.depthFlat / info.depth : cell;
    scale = mix(scale, info.depthFlat / info.depth, kq);
    cell = mix(cell, cell3, kq);
    z = mix(z, info.zEnd, q);
  }
  return { pos: [p0[0], p0[1], z], rot, flap, scale, cell };
}

// ======================= drawing =======================
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(L.W * dpr)), h = Math.max(1, Math.round(L.H * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
function drawFlatScene() {
  gl.useProgram(PFLAT.prog); bindFlat();
  gl.disable(gl.DEPTH_TEST);
  const U = PFLAT.U;
  gl.uniform2f(U.uRes, L.W, L.H);
  gl.uniform1f(U.uDpr, canvas.width / L.W);
  gl.uniform1f(U.uTime, S.t);
  gl.uniform1f(U.uBuildT, S.buildT);
  gl.uniform1f(U.uBuildDur, BUILD_DUR);
  gl.uniform1f(U.uFlightDur, FLIGHT_DUR);
  gl.uniform1f(U.uEnvHomeY, L.envHomeWY);
  gl.uniform1f(U.uEnvOffY, S.envOffY);
  gl.uniform1f(U.uEh, L.eh); gl.uniform1f(U.uEw, L.ew); gl.uniform1f(U.uCx, 0);
  gl.uniform2f(U.uOff, 0, S.envOffY);
  gl.uniform1f(U.uFlap, S.flap);
  gl.uniform1f(U.uPaperShift, S.paperShift);
  gl.uniform2f(U.uHeartC, 0, L.heartWY);
  gl.uniform1f(U.uHeartPop, S.heartPop);
  gl.uniform1f(U.uHeartBeat, S.heartBeat);
  gl.uniform1f(U.uHeartGone, S.heartGone);
  gl.uniform2f(U.uBtnHome, 0, L.H / 2 - L.iconCY);
  gl.uniform1f(U.uBtnP, S.buttonP);
  gl.uniform1f(U.uBtnScale, (0.88 + 0.12 * easeOutCubic(clamp01(S.buttonP))) * (1 + 0.028 * Math.sin(S.t * 1.8)) * (1 + 0.10 * S.btnHover));
  gl.uniform1f(U.uScatter, S.scatter);
  gl.uniform1i(U.uAtlas, 0); gl.uniform2f(U.uAtlasGrid, ATLAS_COLS, ATLAS_ROWS);
  const sealed = S.phase === 'sealed';
  const open = !sealed;
  const group = (name, mode) => {
    const g = F.groups[name];
    if (!g || !g.count) return;
    gl.uniform1f(U.uMode, mode);
    gl.uniform1f(U.uGlyphPx, F.size[name]);
    gl.drawArrays(gl.POINTS, g.first, g.count);
  };
  if (open && S.flap >= 0.5) group('flap', MODE.FLAP);
  group('body', sealed ? MODE.BUILD : MODE.STATIC);
  if (open) group('paper', MODE.PAPER);
  if (open) group('pocket', MODE.STATIC);
  if (!(open && S.flap >= 0.5)) group('flap', sealed ? MODE.BUILD : MODE.FLAP);
  if (sealed && S.heartPop > 0.001) group('heart', MODE.HEART);
  if ((S.phase === 'letter' || S.phase === 'dissolve') && S.buttonP > 0.001) group('button', MODE.BUTTON);
}
function drawFlatButterfly() {
  const pose = getFlatButterflyPose();
  const aspect = canvas.width / canvas.height;
  const dist = (L.H * 0.5) / Math.tan(FOV / 2);
  gl.useProgram(P3D.prog); bindBF();
  gl.disable(gl.DEPTH_TEST);
  const U = P3D.U;
  gl.uniformMatrix4fv(U.uProj, false, perspective(FOV, aspect, Math.max(5, dist * 0.08), dist * 4));
  gl.uniformMatrix4fv(U.uView, false, lookAt([0, 0, dist], [0, 0, 0], [0, 1, 0]));
  gl.uniformMatrix3fv(U.uSpin, false, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]));
  gl.uniformMatrix3fv(U.uFlyRot, false, pose.rot);
  gl.uniform3fv(U.uFlyPos, pose.pos);
  gl.uniform1f(U.uFlyScale, pose.scale);
  gl.uniform3fv(U.uLight, norm([-0.35, 0.75, 0.6]));
  gl.uniform1f(U.uFlap, pose.flap);
  gl.uniform1f(U.uTime, S.t);
  gl.uniform1f(U.uBuild, BQ_BUILD); gl.uniform1f(U.uFlight, BQ_FLIGHT);
  gl.uniform1f(U.uCell, pose.cell);
  gl.uniform1f(U.uPxPerUnit, canvas.height / (2 * Math.tan(FOV / 2)));
  gl.uniform1f(U.uMaxPt, maxPointSize);
  gl.drawArrays(gl.POINTS, PBF.bflyStart, PBF.bflyCount);
}
function drawBouquet() {
  const t = S.bouquetT;
  const aspect = canvas.width / canvas.height;
  const bz = S.bz;
  const view = flowerCamState(t, bz, aspect);
  const { eye, target } = view;
  const spin = BQ_SPIN * t + bz.dragYaw, cs = Math.cos(spin), ss = Math.sin(spin);
  const fly = butterflyPose(t, view);
  gl.useProgram(P3D.prog); bind3D();
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  const U = P3D.U;
  gl.uniformMatrix4fv(U.uProj, false, perspective(FOV, aspect, 0.05, 40));
  gl.uniformMatrix4fv(U.uView, false, lookAt(eye, target, [0, 1, 0]));
  gl.uniformMatrix3fv(U.uSpin, false, new Float32Array([cs, 0, -ss, 0, 1, 0, ss, 0, cs]));
  gl.uniformMatrix3fv(U.uFlyRot, false, fly.rot);
  gl.uniform3fv(U.uFlyPos, fly.pos);
  gl.uniform1f(U.uFlyScale, 1);
  gl.uniform3fv(U.uLight, norm([-0.35, 0.75, 0.6]));
  gl.uniform1f(U.uFlap, fly.flap);
  gl.uniform1f(U.uTime, t);
  gl.uniform1f(U.uBuild, BQ_BUILD); gl.uniform1f(U.uFlight, BQ_FLIGHT);
  gl.uniform1f(U.uCell, P3.cell * 1.08);
  gl.uniform1f(U.uPxPerUnit, canvas.height / (2 * Math.tan(FOV / 2)));
  gl.uniform1f(U.uMaxPt, maxPointSize);
  gl.drawArrays(gl.POINTS, 0, P3.bflyStart);
  if (P3.bflyCount > 0) {
    // butterfly drawn last and always in front, so it stays visible through the close-up camera passes too
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.POINTS, P3.bflyStart, P3.bflyCount);
  }
}
function draw() {
  resizeCanvas();
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  if (S.phase === 'flower') { drawBouquet(); return; }
  drawFlatScene();
  drawFlatButterfly();
}

// ======================= events + boot =======================
let resizePending = false;
function onResize() {
  if (resizePending) return;
  resizePending = true;
  requestAnimationFrame(() => {
    resizePending = false;
    computeLayout();
    buildFlatPoints();
    updateState(0);
  });
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);

heartHit.addEventListener('click', openLetter);
flowerBtn.addEventListener('click', startDissolve);
replayBtn.addEventListener('click', resetGift);
scrollCue.addEventListener('click', () => {
  try { paperScroll.scrollBy({ top: paperScroll.clientHeight * 0.72, behavior: 'smooth' }); }
  catch (e) { paperScroll.scrollTop += paperScroll.clientHeight * 0.72; }
});
paperScroll.addEventListener('scroll', updateScrollUI, { passive: true });
flowerBtn.addEventListener('pointerenter', () => { if (S.buttonReady) S.btnHoverTarget = 1; });
flowerBtn.addEventListener('pointerleave', () => { S.btnHoverTarget = 0; });
flowerBtn.addEventListener('pointerdown', () => { S.btnHoverTarget = 1; });
flowerBtn.addEventListener('pointerup', () => { S.btnHoverTarget = 0; });
flowerBtn.addEventListener('focus', () => { S.btnHoverTarget = 1; });
flowerBtn.addEventListener('blur', () => { S.btnHoverTarget = 0; });

canvas.addEventListener('pointerdown', (e) => {
  if (S.phase !== 'flower') return;
  S.bz.drag = true; S.bz.lastX = e.clientX; S.bz.lastY = e.clientY;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
});
canvas.addEventListener('pointermove', (e) => {
  if (!S.bz.drag || S.phase !== 'flower') return;
  S.bz.dragYaw += (e.clientX - S.bz.lastX) * 0.006;
  S.bz.dragPitch = clamp(S.bz.dragPitch + (e.clientY - S.bz.lastY) * 0.004, -0.5, 0.9);
  S.bz.lastX = e.clientX; S.bz.lastY = e.clientY;
});
const endDrag = () => { S.bz.drag = false; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('lostpointercapture', endDrag);
window.addEventListener('blur', endDrag);
window.addEventListener('wheel', (e) => {
  if (S.phase !== 'flower') return;
  S.bz.userZoom = clamp(S.bz.userZoom * Math.exp(e.deltaY * 0.001), 0.55, 2.6);
  e.preventDefault();
}, { passive: false });
window.addEventListener('keydown', (e) => {
  if ((e.key === 'r' || e.key === 'R') && S.phase === 'flower') resetGift();
  if ((e.key === 'Enter' || e.key === ' ') && S.phase === 'sealed' && S.heartReady && document.activeElement === document.body) openLetter();
});

// debug/test handle
window.GIFT = {
  get state() {
    return {
      phase: S.phase, buildT: S.buildT, phaseT: S.phaseT, letterT: S.letterT, dissolveT: S.dissolveT, bouquetT: S.bouquetT,
      scrollable: L.scrollable, heartReady: S.heartReady, buttonReady: S.buttonReady, buttonP: S.buttonP, heartPop: S.heartPop,
      flap: S.flap, paperShift: S.paperShift, envOffY: S.envOffY, envOffYTarget: L.envLetterWY - L.envHomeWY,
      paperTop: L.paperTop, ph: L.ph, pw: L.pw, ew: L.ew, eh: L.eh, W: L.W, H: L.H, scrollableH: L.naturalPh,
      flatPoints: F.n, bouquetPoints: BQ.ready && P3 ? P3.n : 0, bflyPoints: PBF ? PBF.n : 0, bouquetReady: BQ.ready,
      scrollTop: paperScroll.scrollTop, scrollH: paperScroll.scrollHeight, clientH: paperScroll.clientHeight,
      cue: scrollCue.classList.contains('show'), paperClass: paperEl.className,
      hintIn: hintEl.classList.contains('in'), replayIn: replayBtn.classList.contains('show'),
      heartBtnReady: heartHit.classList.contains('ready'), flowerBtnReady: flowerBtn.classList.contains('ready'),
      btnHover: S.btnHover, dpr: canvas.width / L.W, canvasW: canvas.width, canvasH: canvas.height,
    };
  },
  open: () => heartHit.click(),
  relayout: () => { computeLayout(); buildFlatPoints(); updateState(0); },
  finishBouquet: finishBouquetNow,
  reset: resetGift,
  config: CONFIG,
};

// boot
computeLayout();
buildFlatPoints();
initButterflyFlat();
startBouquetJob();
S.paperShift = L.paperHiddenShift;

let lastFrameMs = 0, waitFrame = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const now = ms / 1000;
  let dt = lastFrameMs ? Math.min(0.25, now - lastFrameMs) : 0.016;
  lastFrameMs = now;
  if (!(dt > 0)) dt = 0.016;
  updateState(dt);
  // If the letter is waiting on the background bouquet job, paint less often so the job gets the CPU.
  if (S.phase === 'letter' && !BQ.ready && (waitFrame++ & 3) !== 0) return;
  draw();
}
requestAnimationFrame(frame);

