'use strict';
// core.js — math/color helpers, glyph atlas, WebGL bootstrap
const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const FOV = 38 * Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
const mix = (a, b, t) => a + (b - a) * t;
const smooth01 = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixc = (c1, c2, t) => [mix(c1[0], c2[0], t), mix(c1[1], c2[1], t), mix(c1[2], c2[2], t)];
const scalec = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const easeInOutCubic = (x) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeOutBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
function hash(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let seedState = 7;
function rand() { seedState = (seedState * 1664525 + 1013904223) >>> 0; return seedState / 4294967296; }
function interp(x, xs, ys) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return mix(ys[i - 1], ys[i], (x - xs[i - 1]) / (xs[i] - xs[i - 1]));
  return ys[ys.length - 1];
}
function frameFrom(axis, roll) {
  const y = norm(axis);
  const ref = Math.abs(y[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const x = norm(cross(ref, y)), z = cross(x, y);
  const c = Math.cos(roll), s = Math.sin(roll);
  return [add(mul(x, c), mul(z, s)), y, sub(mul(z, c), mul(x, s))];
}
const toWorld = (F, o, p) => [
  o[0] + F[0][0] * p[0] + F[1][0] * p[1] + F[2][0] * p[2],
  o[1] + F[0][1] * p[0] + F[1][1] * p[1] + F[2][1] * p[2],
  o[2] + F[0][2] * p[0] + F[1][2] * p[1] + F[2][2] * p[2],
];

// ======================= glyph atlas charset =======================
const CHARSET = " abcdefghijklmnopqrstuvwxyz0123456789()[].:=_-+*/<>,;'\"{}";
const CHARSET_INDEX = {};
for (let i = 0; i < CHARSET.length; i++) CHARSET_INDEX[CHARSET[i]] = i;

// ======================= WebGL setup =======================
const $ = (s) => document.querySelector(s);
const canvas = $('#gl');
const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance' })
  || canvas.getContext('experimental-webgl', { antialias: false, alpha: false, depth: true });
if (!gl) { $('#fatal').hidden = false; throw new Error('WebGL unavailable'); }

function compile(type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src); gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}
function makeProgram(vsSrc, fsSrc, attribs, uniforms) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  attribs.forEach((name, i) => gl.bindAttribLocation(prog, i, name));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const U = {}, A = {};
  for (const n of uniforms) U[n] = gl.getUniformLocation(prog, n);
  for (const n of attribs) A[n] = gl.getAttribLocation(prog, n);
  return { prog, U, A };
}
const maxPointSize = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1];

// atlas: each point renders one tiny code character
const ATLAS_COLS = 16, ATLAS_ROWS = 4, GLYPH_PX = 32;
let atlasTex = null;
(function makeAtlas() {
  const c = document.createElement('canvas');
  c.width = ATLAS_COLS * GLYPH_PX; c.height = ATLAS_ROWS * GLYPH_PX;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 25px Consolas, "Courier New", monospace';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let i = 0; i < CHARSET.length; i++) {
    ctx.fillText(CHARSET[i], (i % ATLAS_COLS) * GLYPH_PX + GLYPH_PX / 2, Math.floor(i / ATLAS_COLS) * GLYPH_PX + GLYPH_PX / 2 + 1);
  }
  atlasTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
})();
