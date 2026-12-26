'use strict';
// bouquet.js — 3D stargazer bouquet: builders, timeline, camera, butterfly, shaders, background job
// ======================= 3D bouquet (from the flower code) =======================
const DOME_CENTER = [0, 0.50, 0];
let PAPER_DARK = [168, 92, 120], PAPER_LIGHT = [242, 192, 208], PAPER_EDGE = [255, 236, 242];
const PAPER_NECK_Y = -0.62, PAPER_RIM_Y = 0.30;
const PAPER_STOPS = [0, 0.12, 0.40, 0.75, 1.0], PAPER_RADII = [0.17, 0.36, 0.76, 1.08, 1.26];
let RIBBON_LIGHT = [252, 242, 226], RIBBON_DARK = [205, 178, 160];
const ROSE_CORAL = [[196, 36, 48], [255, 142, 120]], ROSE_PEACH = [[214, 112, 56], [255, 220, 172]];
const ROSE_LAVENDER = [[108, 58, 156], [222, 188, 248]], ROSE_PINK = [[198, 44, 112], [255, 184, 218]];
const ROSE_CREAM = [[204, 150, 36], [255, 242, 192]];
const ROSE_PALETTES = [ROSE_CORAL, ROSE_PEACH, ROSE_LAVENDER, ROSE_PINK, ROSE_CREAM];
const LILY_PINK = {
  deep: [214, 18, 112], mid: [248, 92, 164], pale: [255, 206, 230], white: [255, 250, 252],
  spot: [132, 0, 62], base: [222, 232, 160], anther: [236, 112, 22], filament: [244, 238, 204],
};
const LILY_BLUSH = {
  deep: [240, 120, 170], mid: [252, 196, 220], pale: [255, 246, 250], white: [255, 255, 255],
  spot: [200, 60, 120], base: [226, 236, 170], anther: [228, 120, 30], filament: [246, 242, 214],
};
const LILY_VARIANTS = [LILY_PINK, LILY_PINK, LILY_BLUSH];
const SEED = 7;
const BQ_BUILD = 4.8, BQ_FLIGHT = 1.4, BQ_SPIN = 0.22;

class Points {
  constructor(cap) {
    this.n = 0; this.cap = cap;
    this.pos = new Float32Array(cap * 3); this.nrm = new Float32Array(cap * 3);
    this.col = new Uint8Array(cap * 4); this.meta = new Float32Array(cap * 2);
  }
  grow() {
    const cap = this.cap * 2;
    const g = (old, k, T) => { const a = new T(cap * k); a.set(old); return a; };
    this.pos = g(this.pos, 3, Float32Array); this.nrm = g(this.nrm, 3, Float32Array);
    this.col = g(this.col, 4, Uint8Array); this.meta = g(this.meta, 2, Float32Array);
    this.cap = cap;
  }
  add(p, n, c, glyph, order, kind) {
    if (this.n >= this.cap) this.grow();
    const i = this.n++;
    this.pos[i * 3] = p[0]; this.pos[i * 3 + 1] = p[1]; this.pos[i * 3 + 2] = p[2];
    this.nrm[i * 3] = n[0]; this.nrm[i * 3 + 1] = n[1]; this.nrm[i * 3 + 2] = n[2];
    this.col[i * 4] = clamp(c[0], 0, 255); this.col[i * 4 + 1] = clamp(c[1], 0, 255);
    this.col[i * 4 + 2] = clamp(c[2], 0, 255); this.col[i * 4 + 3] = glyph;
    this.meta[i * 2] = order; this.meta[i * 2 + 1] = kind;
  }
}
const buildOrder = (p) => clamp((p[1] + 1.45) / 3.0, 0, 1) * 0.84 + hash(p[0], p[1], p[2]) * 0.16;

function* sheet(P, f, nS, nUof, colorAt, text, kind, sRange, uRange, keep) {
  const [s0, s1] = sRange || [0, 1], [u0, u1] = uRange || [-1, 1];
  const ds = (s1 - s0) * 1e-3, du = (u1 - u0) * 1e-3;
  let lastN = [0, 1, 0];
  for (let i = 0; i < nS; i++) {
    const s = nS > 1 ? s0 + (s1 - s0) * i / (nS - 1) : (s0 + s1) / 2;
    const nU = Math.max(1, nUof(s) | 0);
    const sgS = s + ds <= s1 ? 1 : -1;
    for (let j = 0; j < nU; j++) {
      const u = nU > 1 ? u0 + (u1 - u0) * j / (nU - 1) : (u0 + u1) / 2;
      const sgU = u + du <= u1 ? 1 : -1;
      const p = f(s, u);
      if (keep && !keep(p)) continue;
      const ps = f(s + sgS * ds, u), pu = f(s, u + sgU * du);
      let n = cross(mul(sub(ps, p), sgS), mul(sub(pu, p), sgU));
      const len = Math.hypot(n[0], n[1], n[2]);
      n = len > 1e-12 ? [n[0] / len, n[1] / len, n[2] / len] : lastN;
      lastN = n;
      const glyph = CHARSET.indexOf(text[(j + i * 3) % text.length]);
      P.add(p, n, colorAt(s, u, p, i, j), glyph < 0 ? 0 : glyph, kind ? 0 : buildOrder(p), kind);
    }
    yield; // let the page breathe (the bouquet is built in the background)
  }
}
function insidePaper(p) {
  const q = (p[1] - PAPER_NECK_Y) / (PAPER_RIM_Y - PAPER_NECK_Y);
  if (q >= 1) return true;
  if (q < 0) return false;
  return Math.hypot(p[0], p[2]) < interp(q, PAPER_STOPS, PAPER_RADII) * 0.96;
}
function* buildPaper(P, cell) {
  const layers = [
    { corners: 5, turn: 0.00, gap: 0.00, top: PAPER_RIM_Y, peak: 0.34, tone: 0.00 },
    { corners: 6, turn: 0.37, gap: -0.07, top: PAPER_RIM_Y + 0.12, peak: 0.24, tone: 0.07 },
    { corners: 7, turn: 0.71, gap: -0.14, top: PAPER_RIM_Y + 0.06, peak: 0.18, tone: -0.06 },
  ];
  const stops = PAPER_STOPS, radii = PAPER_RADII, neckY = PAPER_NECK_Y;
  for (let li = 0; li < layers.length; li++) {
    const Lr = layers[li];
    const radiusAt = (q, a) => {
      const fold = Math.sin(a * Lr.corners * 3 + 1.4 * li) + 0.5 * Math.sin(a * Lr.corners * 5 + 2.0);
      let r = interp(q, stops, radii) + Lr.gap * smooth01(0.2, 0.8, q);
      r *= 1 + 0.045 * fold * smooth01(0.02, 0.35, q);
      return r;
    };
    const wedgeAt = (a) => Math.abs((((a / TAU * Lr.corners + Lr.turn) % 1) + 1) % 1 * 2 - 1);
    const f = (q, a) => {
      const wedge = wedgeAt(a);
      const r = radiusAt(q, a) * (1 - 0.06 * wedge * q * q);
      const y = neckY + q * (Lr.top - neckY + Lr.peak * Math.pow(wedge, 1.6));
      return [r * Math.cos(a), y, r * Math.sin(a)];
    };
    const colorAt = (q, a) => {
      const fold = Math.sin(a * Lr.corners * 3 + 1.4 * li);
      const tone = 0.62 + 0.08 * fold + 0.26 * smooth01(0.3, 1.0, q)
        - 0.30 * Math.exp(-Math.pow((q - 0.10) / 0.07, 2)) + Lr.tone + 0.10 * (wedgeAt(a) - 0.5);
      let c = mixc(PAPER_DARK, PAPER_LIGHT, clamp(tone, 0, 1));
      return mixc(c, PAPER_EDGE, 0.75 * smooth01(0.965, 0.99, q));
    };
    const slant = Math.hypot(Lr.top - neckY + Lr.peak * 0.5, radii[4] - radii[0]);
    yield* sheet(P, f, Math.ceil(slant / cell), (q) => Math.ceil(TAU * radiusAt(q, 0.3) / cell), colorAt, 'paper.wrap()', 0, [0, 1], [0, TAU]);
  }
}
function* buildSkirt(P, cell) {
  const f = (q, a) => {
    const r = (0.15 + 0.52 * Math.sin(q * 2.5)) * (1 + 0.10 * Math.sin(a * 7 + 1.0) * q + 0.05 * Math.sin(a * 3));
    const y = -0.70 - 0.60 * q - 0.05 * Math.sin(a * 7 + 1.0) * q;
    return [r * Math.cos(a), y, r * Math.sin(a)];
  };
  const colorAt = (q, a) => {
    const tone = 0.6 + 0.22 * Math.sin(q * 3.0) + 0.08 * Math.sin(a * 7 + 1.0);
    return mixc(mixc(PAPER_DARK, PAPER_LIGHT, clamp(tone, 0, 1)), [250, 160, 186], 0.3);
  };
  yield* sheet(P, f, Math.ceil(0.9 / cell), (q) => Math.ceil(TAU * (0.15 + 0.52 * Math.sin(q * 2.5)) / cell), colorAt, 'paper.wrap()', 0, [0, 1], [0, TAU]);
}
function* buildRibbon(P, cell) {
  const knot = [0, -0.66, 0.19];
  const cream = (t) => mixc(RIBBON_DARK, RIBBON_LIGHT, clamp(t, 0, 1));
  yield* sheet(P, (q, a) => [0.195 * Math.cos(a), -0.75 + 0.17 * q, 0.195 * Math.sin(a)],
    Math.ceil(0.17 / cell), () => Math.ceil(TAU * 0.195 / cell),
    (q, a) => cream(0.6 + 0.3 * Math.sin(a * 2 + 1)), '[ribbon]', 0, [0, 1], [0, TAU]);
  const ex = [1, 0, 0], ezp = norm([0, -0.30, 0.95]), nPlane = norm(cross(ezp, ex));
  for (const side of [-1, 1]) {
    const loop = (t, v) => {
      const T = t * TAU, open = (1 - Math.cos(T)) / 2;
      const w = 0.17 * (0.7 + 0.3 * Math.sin(T / 2) ** 2);
      let p = add(knot, add(mul(ex, side * 0.27 * (1 - Math.cos(T))), mul(ezp, 0.13 * Math.sin(T))));
      p = add(p, mul(nPlane, 0.10 * open + v * w / 2));
      return p;
    };
    yield* sheet(P, loop, Math.ceil(1.2 / cell), () => Math.ceil(0.17 / cell),
      (t, v) => cream(0.75 + 0.2 * Math.cos(t * TAU) - 0.15 * Math.abs(v)), '[ribbon]', 0, [0, 1], [-1, 1]);
    const tail = (t, v) => {
      const dir = norm([side * 0.25 + 0.15 * Math.sin(t * 5), -1, -0.25 * t]);
      const across = norm(cross(dir, [0, 0, 1]));
      const base = add(knot, [side * (0.06 + 0.14 * t) + 0.03 * Math.sin(t * 4), -0.06 - 0.52 * t, 0.02 - 0.10 * t * t]);
      return add(base, mul(across, v * 0.058 * (1 - 0.35 * Math.pow(t, 6))));
    };
    yield* sheet(P, tail, Math.ceil(0.55 / cell), () => Math.ceil(0.12 / cell),
      (t, v) => cream(0.7 - 0.25 * t + 0.1 * Math.sin(t * 9)), '[ribbon]', 0, [0, 1], [-1, 1]);
  }
  yield* sheet(P, (s, u) => { const a = Math.PI * s, b = TAU * u; return add(knot, [0.07 * Math.sin(a) * Math.cos(b), 0.055 * Math.cos(a), 0.05 * Math.sin(a) * Math.sin(b)]); },
    Math.ceil(0.2 / cell), () => Math.ceil(0.4 / cell), (s, u) => cream(0.5 + 0.3 * Math.cos(u * TAU)), '[ribbon]', 0, [0, 1], [0, 1]);
}
function makeCurve(phi0, phi1, pw, L) {
  const N = 64, r = [0], h = [0], ph = [phi0];
  let R = 0, Hh = 0;
  for (let i = 1; i <= N; i++) {
    const sm = phi0 + (phi1 - phi0) * Math.pow((i - 0.5) / N, pw);
    R += Math.sin(sm) / N; Hh += Math.cos(sm) / N;
    r.push(R * L); h.push(Hh * L); ph.push(phi0 + (phi1 - phi0) * Math.pow(i / N, pw));
  }
  return (s) => {
    const x = clamp(s, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)), f = x - i;
    return [mix(r[i], r[i + 1], f), mix(h[i], h[i + 1], f), mix(ph[i], ph[i + 1], f)];
  };
}
function* buildLily(P, cell, origin, axis, roll, LILY) {
  const F = frameFrom(axis, roll);
  const L = 0.60, Wmax = 0.125;
  const curves = [makeCurve(0.42, 2.15, 1.35, L), makeCurve(0.36, 1.95, 1.35, L * 0.94)];
  for (let j = 0; j < 6; j++) {
    const whorl = j % 2, theta = j * TAU / 6, curve = curves[whorl];
    const width = (s) => Wmax * (1 - 0.08 * whorl) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(s, 0, 1), 0.8))), 0.7);
    const f = (s, u) => {
      const [r, h, phi] = curve(s), w = width(s);
      const cup = 0.45 * w * (1 - u * u) * (1 - 0.5 * s);
      const ruffle = 0.018 * Math.sin(s * 28 + j * 2.0) * u * u * smooth01(0.3, 1, s);
      const off = cup + ruffle;
      const rr = r - Math.cos(phi) * off, hh = h + Math.sin(phi) * off;
      const ct = Math.cos(theta), st = Math.sin(theta);
      return toWorld(F, origin, [rr * ct - u * w * st, hh, rr * st + u * w * ct]);
    };
    const colorAt = (s, u) => {
      const au = Math.abs(u);
      let c = mixc(LILY.deep, LILY.mid, smooth01(0.15, 0.75, s));
      c = mixc(c, LILY.pale, 0.9 * smooth01(0.45, 0.95, au));
      c = mixc(c, LILY.white, 0.5 * smooth01(0.8, 1.0, s));
      c = mixc(c, LILY.base, 1 - smooth01(0.05, 0.2, s));
      const spot = hash(Math.floor(s * 30) + j * 7, Math.floor(u * 8), j) < 0.11 && s > 0.1 && s < 0.62 && au < 0.65;
      if (spot) c = mixc(c, LILY.spot, 0.85);
      if (hash(Math.floor(s * 60), Math.floor(u * 20), j + 3) < 0.02) c = mixc(c, [255, 255, 255], 0.7);
      return c;
    };
    yield* sheet(P, f, Math.ceil(L / cell), (s) => Math.ceil(2 * width(s) / cell) + 1, colorAt, 'lily().bloom()', 0, [0, 1], [-1, 1], insidePaper);
  }
  for (let k = 0; k < 6; k++) {
    const az = k * TAU / 6 + TAU / 12, ca = Math.cos(az), sa = Math.sin(az);
    const along = (t) => [(0.03 + 0.30 * t) * ca, 0.05 + 0.27 * t - 0.09 * t * t, (0.03 + 0.30 * t) * sa];
    const side = [-sa, 0, ca];
    yield* sheet(P, (t, v) => toWorld(F, origin, add(along(t), mul(side, v * 0.009))), Math.ceil(0.38 / cell), () => 2,
      () => mixc(LILY.filament, LILY.base, 0.3), 'lily().bloom()', 0, [0, 1], [-1, 1], insidePaper);
    const tip = along(1), up = [0, 1, 0];
    yield* sheet(P, (s, u) => {
      const a = Math.PI * s, b = TAU * u;
      const local = add(tip, add(mul(side, 0.045 * Math.cos(a)), add(mul(up, 0.014 * Math.sin(a) * Math.cos(b)), mul([ca, 0, sa], 0.014 * Math.sin(a) * Math.sin(b)))));
      return toWorld(F, origin, local);
    }, Math.ceil(0.1 / cell) + 2, () => Math.ceil(0.09 / cell) + 2,
      (s) => mixc(LILY.anther, [120, 40, 10], 0.5 * smooth01(0.7, 1, Math.abs(Math.cos(Math.PI * s)))), 'lily().bloom()', 0, [0, 1], [0, 1], insidePaper);
  }
  const pist = (t) => [0.02 * Math.sin(t * 2.5), 0.05 + 0.37 * t, 0.015 * t];
  yield* sheet(P, (t, v) => toWorld(F, origin, add(pist(t), [v * 0.011, 0, 0])), Math.ceil(0.4 / cell), () => 2,
    () => mixc(LILY.base, LILY.filament, 0.5), 'lily().bloom()', 0, [0, 1], [-1, 1], insidePaper);
  const ptip = pist(1);
  yield* sheet(P, (s, u) => { const a = Math.PI * s, b = TAU * u; return toWorld(F, origin, add(ptip, [0.026 * Math.sin(a) * Math.cos(b), 0.02 * Math.cos(a), 0.026 * Math.sin(a) * Math.sin(b)])); },
    Math.ceil(0.07 / cell) + 2, () => Math.ceil(0.16 / cell) + 2, () => [170, 90, 110], 'lily().bloom()', 0, [0, 1], [0, 1], insidePaper);
}
function* buildRose(P, cell, origin, axis, roll, palette, size) {
  const F = frameFrom(axis, roll);
  const [dark, light] = palette, petals = 17;
  for (let k = 0; k < petals; k++) {
    const q = k / (petals - 1);
    const reach = size * (0.95 + 0.22 * q), span = 1.35 - 0.50 * q;
    const lean = (3 + 62 * Math.pow(q, 1.15)) * Math.PI / 180;
    const nS = Math.max(6, Math.ceil(0.75 * reach / cell));
    const nU = Math.max(6, Math.ceil(2 * span * size * (0.25 + 0.75 * q) / cell));
    const f = (s, u) => {
      const curl = 0.55 * q * smooth01(0.62, 1.0, s);
      const edge = 1.0 - 0.20 * Math.pow(Math.abs(u), 2.6);
      let radius = 0.035 + 0.11 * q + reach * s * edge * Math.sin(lean) * (0.80 + 0.11 * curl);
      radius += 0.03 * u * (1 - 0.4 * q);
      const height = reach * s * edge * Math.cos(lean) * (1.0 - 0.12 * q) - 0.09 * curl - 0.06 * (1 - q);
      const angle = GOLDEN * k + u * span;
      return toWorld(F, origin, [radius * Math.cos(angle), height, radius * Math.sin(angle)]);
    };
    const colorAt = (s, u, p) => {
      const tone = smooth01(0.62, 1.0, s) * (0.85 + 0.15 * q) + 0.08 * Math.sin(k * 2.1);
      const d = sub(p, origin), along = dot(d, F[1]);
      const rN = Math.hypot(d[0] - F[1][0] * along, d[1] - F[1][1] * along, d[2] - F[1][2] * along) / size;
      return scalec(mixc(dark, light, clamp(tone, 0, 1)), 1.0 - 0.28 * smooth01(0.70, 1.22, rN));
    };
    yield* sheet(P, f, nS, () => nU, colorAt, 'rose().bloom()', 0, [0.25, 1], [-1, 1], insidePaper);
  }
}
function* buildLeaf(P, cell, origin, dir, len, wid) {
  const F = frameFrom(dir, 0);
  const up = norm(sub([0, 1, 0], mul(F[1], F[1][1])));
  const width = (s) => wid * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(s, 0, 1), 0.75))), 0.8);
  const f = (s, u) => {
    const w = width(s);
    const lift = 0.35 * w * Math.abs(u) - 0.30 * s * s * len;
    const side = norm(cross(F[1], up));
    return add(origin, add(mul(F[1], s * len), add(mul(side, u * w), mul(up, lift))));
  };
  const colorAt = (s, u) => {
    let c = mixc([36, 104, 52], [124, 190, 84], clamp(0.25 + 0.5 * s + 0.2 * Math.abs(u), 0, 1));
    if (Math.abs(u) < 0.07) c = scalec(c, 1.25);
    return c;
  };
  yield* sheet(P, f, Math.ceil(len / cell), (s) => Math.ceil(2 * width(s) / cell) + 1, colorAt, 'leaf()', 0, [0, 1], [-1, 1], insidePaper);
}
function* buildButterfly(P, cell) {
  const fore = [[0.02, 0.03], [0.10, 0.04], [0.18, 0.13], [0.22, 0.25], [0.20, 0.37], [0.13, 0.43], [0.03, 0.41], [-0.04, 0.32], [-0.06, 0.18], [-0.03, 0.06]];
  const hind = [[-0.03, 0.03], [-0.04, 0.11], [-0.07, 0.21], [-0.13, 0.28], [-0.20, 0.26], [-0.24, 0.18], [-0.21, 0.09], [-0.15, 0.03], [-0.08, 0.02]];
  const spots = [[0.16, 0.31], [0.11, 0.39], [0.03, 0.38], [-0.12, 0.24]];
  const inPoly = (x, z, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  };
  const distPoly = (x, z, poly) => {
    let best = 1e9;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [ax, az] = poly[j], [bx, bz] = poly[i];
      const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      best = Math.min(best, Math.hypot(x - (ax + t * (bx - ax)), z - (az + t * (bz - az))));
    }
    return best;
  };
  const text = 'fly()';
  for (const side of [1, -1]) {
    const kind = side > 0 ? 3 : 2;
    for (const poly of [fore, hind]) {
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      const nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
        const x = x0 + i * cell, z = z0 + j * cell;
        if (!inPoly(x, z, poly)) continue;
        const d = distPoly(x, z, poly);
        let c = mixc([22, 72, 198], [92, 178, 255], 0.85 * smooth01(0.40, 0.04, z) + 0.15 * hash(i, j, side));
        c = mixc(c, [10, 14, 36], smooth01(0.045, 0.012, d));
        for (const [sx, sz] of spots) if (Math.hypot(x - sx, z - sz) < 0.02) c = [236, 240, 255];
        P.add([x, 0.02 * z * z, side * z], [0, 1, 0], c, CHARSET.indexOf(text[(i + j * 3) % text.length]), 0, kind);
      }
      yield;
    }
  }
  const body = (s, u) => { const a = Math.PI * s, b = TAU * u; return [0.12 * Math.cos(a), 0.024 * Math.sin(a) * Math.cos(b), 0.024 * Math.sin(a) * Math.sin(b)]; };
  yield* sheet(P, body, Math.ceil(0.38 / cell), () => Math.ceil(0.15 / cell) + 2,
    (s) => mixc([52, 36, 30], [110, 82, 60], 0.5 + 0.5 * Math.sin(s * 40)), text, 1, [0, 1], [0, 1]);
  yield* sheet(P, (s, u) => { const a = Math.PI * s, b = TAU * u; return [0.13 + 0.03 * Math.cos(a), 0.03 * Math.sin(a) * Math.cos(b), 0.03 * Math.sin(a) * Math.sin(b)]; },
    Math.ceil(0.1 / cell), () => Math.ceil(0.19 / cell), () => [40, 28, 24], text, 1, [0, 1], [0, 1]);
  for (const side of [1, -1]) {
    yield* sheet(P, (t, v) => [0.14 + 0.13 * t, 0.01 + 0.07 * t + v * 0.004, side * (0.01 + 0.07 * t)], Math.ceil(0.16 / cell), () => 1,
      () => [60, 44, 36], text, 1, [0, 1], [-1, 1]);
  }
}
// generator: the bouquet is built in small background slices so the envelope appears instantly
function* buildBouquet(P, cell) {
  seedState = SEED;
  yield* buildPaper(P, cell);
  yield* buildSkirt(P, cell);
  yield* buildRibbon(P, cell);
  yield* sheet(P, (s, u) => { const a = Math.PI * s, b = TAU * u; return add(DOME_CENTER, [0.80 * Math.sin(a) * Math.cos(b), 0.80 * Math.cos(a), 0.80 * Math.sin(a) * Math.sin(b)]); },
    Math.ceil(1.5 / cell), (s) => Math.ceil(TAU * 0.80 * Math.sin(Math.PI * s) / cell) + 1,
    (s, u) => mixc([20, 56, 30], [58, 108, 48], hash(Math.floor(s * 40), Math.floor(u * 60), 1) * 0.6 + 0.2 * s), 'leaf()', 0, [0, 0.62], [0, 1], insidePaper);
  const flowers = [{ dir: norm([0.05, 1, 0.08]), kind: 'lily' }];
  const ring = (count, elevation, start, firstKind) => {
    for (let i = 0; i < count; i++) {
      const az = start + i * TAU / count + (rand() - 0.5) * 0.15, el = elevation + (rand() - 0.5) * 0.12;
      flowers.push({ dir: [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)], kind: (i % 2 === 0) === firstKind ? 'lily' : 'rose' });
    }
  };
  ring(6, 0.95, 0.3, true);
  ring(10, 0.36, 0.9, false);
  for (let i = 0; i < flowers.length; i++) {
    const fl = flowers[i];
    if (fl.kind === 'lily') {
      const axis = norm(add(fl.dir, mul([rand() - 0.5, rand() - 0.5, rand() - 0.5], 0.25)));
      yield* buildLily(P, cell, add(DOME_CENTER, mul(fl.dir, 1.0)), axis, rand() * TAU, LILY_VARIANTS[i % LILY_VARIANTS.length]);
    } else {
      yield* buildRose(P, cell, add(DOME_CENTER, mul(fl.dir, 0.90)), fl.dir, rand() * TAU, ROSE_PALETTES[i % ROSE_PALETTES.length], 0.38);
    }
  }
  for (let i = 0; i < 13; i++) {
    const az = i * TAU / 13 + rand() * 0.3, el = 0.10 + rand() * 0.12;
    const dir = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
    const tilt = norm(add(dir, [0, 0.55 + rand() * 0.3, 0]));
    yield* buildLeaf(P, cell, add(DOME_CENTER, mul(dir, 0.92)), tilt, 0.45 + rand() * 0.15, 0.08 + rand() * 0.03);
  }
  P.bflyStart = P.n;
  yield* buildButterfly(P, cell);
  P.bflyCount = P.n - P.bflyStart;
}

// ---- bouquet timeline (reference) ----
function pathPos(t) {
  const k = clamp01(t / BQ_BUILD), e = k * k * (3 - 2 * k);
  const p = [mix(-0.85, 0.94, e), mix(-1.05, 1.55, e), mix(0.6, 0.6, e)];
  p[1] += 0.9 * Math.sin(Math.PI * e);
  p[0] += 0.25 * Math.sin(e * 12) * (1 - e);
  return p;
}
// wide-shot hover point (top-right of the bouquet); during the close-up camera passes the butterfly keeps
// this same screen spot and apparent size so it never leaves the frame
const HOVER_WORLD = [0.94, 1.55, 0.6];
function flowerCamState(t, bz, aspect) {
  const cam = cameraAt(t);
  const dist = cam.dist * (bz ? bz.userZoom : 1) * Math.max(1, 0.63 / aspect);
  const elev = cam.elev + (bz ? bz.dragPitch : 0);
  const eye = add(cam.target, [0, dist * Math.sin(elev), dist * Math.cos(elev)]);
  const z = norm(sub(eye, cam.target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return { cam, dist, elev, eye, target: cam.target, x, y, z, aspect };
}
let _hoverAnchor = null;
function hoverAnchor(view) {
  if (!_hoverAnchor || Math.abs(_hoverAnchor.aspect - view.aspect) > 1e-6) {
    const wide = flowerCamState(0, null, view.aspect);
    const v = sub(HOVER_WORLD, wide.eye);
    const depth = -dot(v, wide.z);
    _hoverAnchor = { aspect: view.aspect, depth, fx: dot(v, wide.x) / depth, fy: dot(v, wide.y) / depth };
  }
  const c = _hoverAnchor, hd = c.depth;
  return add(add(add(view.eye, mul(view.z, -hd)), mul(view.x, c.fx * hd)), mul(view.y, c.fy * hd));
}
function butterflyPose(t, view) {
  const hover = smooth01(BQ_BUILD * 0.9, BQ_BUILD * 1.15, t);
  let pos = hover > 0 && view ? mixc(pathPos(t), hoverAnchor(view), hover) : pathPos(t);
  pos = add(pos, mul([0.10 * Math.sin(0.8 * t), 0.07 * Math.sin(1.7 * t), 0.04 * Math.sin(1.1 * t)], hover));
  // travel heading: lean slightly toward the camera so the wings never collapse to an edge-on line
  let fwd = norm(sub(pathPos(Math.min(t + 0.05, BQ_BUILD)), pathPos(Math.max(t - 0.05, 0))));
  fwd[2] += 0.42; fwd = norm(fwd);
  fwd[1] += 0.25; fwd = norm(fwd);
  if (hover > 0) {
    // camera-space 3/4 hover pose: keeps the same readable wing angle through close-ups and drags
    const ax = view ? view.x : [1, 0, 0], ay = view ? view.y : [0, 0.9872, -0.1593], az = view ? view.z : [0, 0.1593, 0.9872];
    const hd = norm(add(add(mul(ax, -0.80), mul(ay, 0.30)), mul(az, 0.52)));
    fwd = norm(mixc(fwd, hd, hover));
  }
  const right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
  // hovering keeps a little lift in the wings so the butterfly stays readable between flaps
  const flap = mix(0.22 + 0.70 * Math.sin(t * 15), 0.50 + 0.25 * Math.sin(t * 7.5), hover);
  return { pos, rot: new Float32Array([fwd[0], fwd[1], fwd[2], up[0], up[1], up[2], right[0], right[1], right[2]]), flap };
}
// wide shots are aimed at the middle of the bouquet so it sits balanced on any screen
const CAMERA_KEYS = [
  [0.0, 7.6, 0, -0.06, 0, 0.16],
  [6.0, 7.6, 0, -0.06, 0, 0.16],
  [8.2, 2.1, 0, 0.95, 0.55, 0.38],
  [12.2, 1.8, 0.05, 0.98, 0.55, 0.34],
  [14.2, 7.6, 0, -0.06, 0, 0.16],
];
function cameraAt(t) {
  let tl = t;
  if (t >= 14.2) { const phase = (t - 14.2) % 24; tl = phase < 14 ? 14.2 : 6 + (phase - 14); }
  let a = CAMERA_KEYS[0], b = CAMERA_KEYS[CAMERA_KEYS.length - 1];
  for (let i = 0; i < CAMERA_KEYS.length - 1; i++) if (tl >= CAMERA_KEYS[i][0] && tl <= CAMERA_KEYS[i + 1][0]) { a = CAMERA_KEYS[i]; b = CAMERA_KEYS[i + 1]; break; }
  const k = a === b ? 0 : smooth01(a[0], b[0], tl);
  return { dist: mix(a[1], b[1], k), target: [mix(a[2], b[2], k), mix(a[3], b[3], k), mix(a[4], b[4], k)], elev: mix(a[5], b[5], k) };
}
function perspective(fov, aspect, near, far) {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function lookAt(eye, target, up) {
  const z = norm(sub(eye, target)), x = norm(cross(up, z)), y = cross(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]);
}

// ---- 3D shaders (reference, plus uFlyScale for the small flat-scene butterfly) ----
const VERT3 = `
precision highp float;
attribute vec3 aPos; attribute vec3 aNrm; attribute vec4 aCol; attribute vec2 aMeta;
uniform mat4 uProj, uView; uniform mat3 uSpin, uFlyRot; uniform vec3 uFlyPos, uLight;
uniform float uFlap, uTime, uBuild, uFlight, uCell, uPxPerUnit, uMaxPt, uFlyScale;
varying vec3 vColor; varying float vGlyph, vFlight;
float hash1(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
vec3 hash3(vec3 p) { return vec3(hash1(p), hash1(p + 17.3), hash1(p + 41.9)); }
vec3 pathPos(float t) {
  float k = clamp(t / uBuild, 0.0, 1.0), e = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(vec3(-0.85, -1.05, 0.6), vec3(0.94, 1.55, 0.6), e);
  p.y += 0.9 * sin(3.14159265 * e);
  p.x += 0.25 * sin(e * 12.0) * (1.0 - e);
  return p;
}
void main() {
  float kind = aMeta.y, fly = 0.0;
  vec3 pos, nrm;
  if (kind < 0.5) {
    pos = uSpin * aPos; nrm = uSpin * aNrm;
    float t0 = aMeta.x * uBuild;
    if (uTime < t0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vColor = vec3(0.0); vGlyph = 0.0; vFlight = 1.0; return; }
    float p = clamp((uTime - t0) / uFlight, 0.0, 1.0);
    if (p < 1.0) {
      vec3 h = hash3(aPos * 37.0);
      vec3 start = pathPos(t0) + (h - 0.5) * vec3(0.5, 0.35, 0.5);
      float e = 1.0 - pow(1.0 - p, 3.0);
      vec3 arc = (h - 0.5) * 1.6 * p * (1.0 - p) + vec3(0.0, -0.7, 0.0) * p * (1.0 - p);
      pos = mix(start, pos, e) + arc;
      fly = 1.0 - p;
    }
  } else {
    vec3 p = aPos, n = aNrm;
    if (kind > 1.5) {
      float a = (kind > 2.5 ? -1.0 : 1.0) * uFlap, c = cos(a), s = sin(a);
      p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
      n = vec3(n.x, c * n.y - s * n.z, s * n.y + c * n.z);
    }
    pos = uFlyRot * (p * uFlyScale) + uFlyPos; nrm = uFlyRot * n;
  }
  vec4 vp = uView * vec4(pos, 1.0);
  gl_Position = uProj * vp;
  float depth = max(0.02, -vp.z);
  float px = uCell * uPxPerUnit / depth;
  float shade = 0.52 + 0.48 * abs(dot(normalize(nrm), uLight));
  vec3 col = aCol.rgb * shade;
  float sp = smoothstep(0.25, 0.9, fly);
  vec3 spark = mix(vec3(0.22), vec3(1.0, 0.96, 0.88), step(0.55, hash1(aPos * 11.0)));
  col = mix(col, spark, sp);
  gl_PointSize = min(uMaxPt, mix(px, max(2.2, px * 0.5), sp));
  vColor = col; vGlyph = aCol.a * 255.0; vFlight = sp;
}`;
const FRAG_ATLAS_3D = `
precision mediump float;
uniform sampler2D uAtlas; uniform vec2 uAtlasGrid;
varying vec3 vColor; varying float vGlyph, vFlight;
void main() {
  vec2 pc = gl_PointCoord;
  if (vFlight > 0.5) { if (dot(pc - 0.5, pc - 0.5) > 0.25) discard; gl_FragColor = vec4(vColor, 1.0); return; }
  float gi = floor(vGlyph + 0.5);
  vec2 cellUV = vec2(mod(gi, uAtlasGrid.x), floor(gi / uAtlasGrid.x));
  float g = texture2D(uAtlas, (cellUV + pc) / uAtlasGrid).r;
  vec2 d = abs(pc - 0.5);
  float border = smoothstep(0.40, 0.5, max(d.x, d.y));
  vec3 base = vColor * (0.92 - 0.30 * border);
  vec3 col = base + g * (0.22 + 0.30 * vColor) * (1.0 - 0.6 * border);
  gl_FragColor = vec4(col, 1.0);
}`;
const P3D = makeProgram(VERT3, FRAG_ATLAS_3D,
  ['aPos', 'aNrm', 'aCol', 'aMeta'],
  ['uProj', 'uView', 'uSpin', 'uFlyRot', 'uFlyPos', 'uFlyScale', 'uLight', 'uFlap', 'uTime', 'uBuild', 'uFlight', 'uCell', 'uPxPerUnit', 'uMaxPt', 'uAtlas', 'uAtlasGrid']);

const newBuf3 = () => ({ pos: gl.createBuffer(), nrm: gl.createBuffer(), col: gl.createBuffer(), meta: gl.createBuffer() });
const buf3 = newBuf3();   // full bouquet
const bufBF = newBuf3();  // flat-scene butterfly (kept separate so the background bouquet upload never overwrites it)
function bindPointSet(b) {
  gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.nrm); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.col); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.meta); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 0, 0);
}
function bind3D() { bindPointSet(buf3); }
function bindBF() { bindPointSet(bufBF); }
function uploadPoints3D(P, b) {
  b = b || buf3;
  gl.bindBuffer(gl.ARRAY_BUFFER, b.pos); gl.bufferData(gl.ARRAY_BUFFER, P.pos.subarray(0, P.n * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.nrm); gl.bufferData(gl.ARRAY_BUFFER, P.nrm.subarray(0, P.n * 3), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.col); gl.bufferData(gl.ARRAY_BUFFER, P.col.subarray(0, P.n * 4), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.meta); gl.bufferData(gl.ARRAY_BUFFER, P.meta.subarray(0, P.n * 2), gl.STATIC_DRAW);
}
let PBF = null; // butterfly only, drawn on the flat stages
let P3 = null;  // full bouquet + butterfly, built in background slices
const BQ = { dens: 0.86, cell: 0, iter: null, P: null, ready: false, timer: null, startedAt: 0 };
let _softwareGL = null;
function isSoftwareGL() {
  if (_softwareGL !== null) return _softwareGL;
  _softwareGL = false;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    _softwareGL = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r);
  } catch (e) {}
  return _softwareGL;
}
function chooseBqDensity() {
  if (isSoftwareGL()) return 0.54; // software WebGL: keep the finale smooth instead of a slideshow
  const coarse = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || Math.min(window.innerWidth, window.innerHeight) < 640;
  return coarse ? 0.78 : 0.88;
}
function initButterflyFlat() {
  const dens = chooseBqDensity();
  const cell = 0.011 / dens;
  seedState = SEED;
  const P = new Points(8000);
  const it = buildButterfly(P, cell);
  let r; do { r = it.next(); } while (!r.done);
  P.bflyStart = 0; P.bflyCount = P.n; P.cell = cell;
  PBF = P;
  uploadPoints3D(P, bufBF);
}
function finishBouquetNow() {
  if (BQ.ready) { return; }
  if (BQ.timer) { clearTimeout(BQ.timer); BQ.timer = null; }
  let r; do { r = BQ.iter.next(); } while (!r.done);
  BQ.ready = true; BQ.iter = null;
  uploadPoints3D(BQ.P);
  P3 = BQ.P;
  console.log('[gift] bouquet', P3.n, 'points,', P3.bflyCount, 'butterfly, build', Math.round(performance.now() - BQ.startedAt), 'ms');
}
function startBouquetJob() {
  const dens = chooseBqDensity();
  const cell = 0.011 / dens;
  const P = new Points(Math.ceil(560000 * dens * dens));
  P.cell = cell; P.bflyStart = 0; P.bflyCount = 0;
  BQ.dens = dens; BQ.P = P; BQ.iter = buildBouquet(P, cell); BQ.ready = false; BQ.startedAt = performance.now();
  const slice = () => {
    if (BQ.ready) return;
    const t0 = performance.now();
    let done = false;
    while (performance.now() - t0 < 10) {
      const r = BQ.iter.next();
      if (r.done) { done = true; break; }
    }
    if (done) {
      BQ.ready = true;
      BQ.iter = null;
      uploadPoints3D(P);
      P3 = P;
      console.log('[gift] bouquet', P.n, 'points,', P.bflyCount, 'butterfly, background build', Math.round(performance.now() - BQ.startedAt), 'ms');
    } else {
      BQ.timer = setTimeout(slice, 0);
    }
  };
  BQ.timer = setTimeout(slice, 40);
}

