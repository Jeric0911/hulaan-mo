// Headless Chrome spec runner for the gift.
// usage (from the christmas-gift folder): node tests/runner.mjs tests/specs/<name>.json
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const baseY = spec.baseY || resolve('C:/Users/Admin/christmas-gift/tests/shots');
mkdirSync(baseY, { recursive: true });
const port = 9600 + Math.floor(Math.random() * 300);
const profile = `${baseY}\\prof-${Date.now()}-${Math.floor(Math.random()*1000)}`;
const extra = (process.env.CHROME_FLAGS || '--headless=new --disable-gpu --no-sandbox --enable-unsafe-swiftshader').split(/\s+/);
const chrome = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  ...extra, '--hide-scrollbars', '--remote-allow-origins=*',
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
let targets = null;
for (let i = 0; i < 160; i++) {
  try { const r = await fetch(`http://127.0.0.1:${port}/json/list`); targets = await r.json(); if (targets?.some((t) => t.type === 'page')) break; } catch {}
  await sleep(250);
}
if (!targets) { console.error('no chrome'); try { chrome.kill(); } catch {} process.exit(1); }
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res) => ws.addEventListener('open', res, { once: true }));
let id = 0; const pending = new Map();
const logs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(JSON.stringify(m.error))) : res(m.result); }
  else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; const msg = `EXCEPTION: ${d.text} ${d.exception?.description?.slice(0, 600) || ''} line ${d.lineNumber}`; logs.push(msg); console.log(msg); }
  else if (m.method === 'Runtime.consoleAPICalled') { const msg = `CONSOLE ${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`; if (m.params.type !== 'log' || /gift|error|warn/i.test(msg)) console.log(msg); logs.push(msg); }
});
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable'); await send('Runtime.enable');
const setViewport = async (w, h, dpr, mobile) => {
  await send('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: +dpr, mobile: !!mobile });
  try { await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile, maxTouchPoints: 1 }); } catch {}
};
const ev = async (js) => {
  const r = await send('Runtime.evaluate', { expression: js, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) { console.log('EVAL ERR:', (r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails)).slice(0, 700)); return undefined; }
  return r.result?.value;
};
for (const st of spec.steps) {
  if (st.type === 'wait') await sleep(st.ms);
  else if (st.type === 'eval') { const v = await ev(st.js); console.log('EVAL', st.label || '', v !== undefined ? JSON.stringify(v) : ''); }
  else if (st.type === 'shot') {
    const r = await send('Page.captureScreenshot', { format: 'png', ...(st.clip ? { clip: { ...st.clip, scale: 1 } } : {}) });
    const file = resolve(baseY, st.file); writeFileSync(file, Buffer.from(r.data, 'base64')); console.log('SHOT', file);
  }
  else if (st.type === 'viewport') { await setViewport(st.w, st.h, st.dpr ?? 1, st.mobile ?? false); }
  else if (st.type === 'nav') { await setViewport(st.w, st.h, st.dpr ?? 1, st.mobile ?? false); await send('Page.navigate', { url: st.url }); }
  else if (st.type === 'wheel') { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: st.x, y: st.y, deltaX: 0, deltaY: st.deltaY }); }
  else if (st.type === 'drag') {
    const { x1, y1, x2, y2 } = st;
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x1, y: y1, button: 'left', clickCount: 1 });
    const n = st.steps || 8;
    for (let k = 1; k <= n; k++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x1 + (x2 - x1) * k / n, y: y1 + (y2 - y1) * k / n, button: 'left', buttons: 1 }); await sleep(16); }
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x2, y: y2, button: 'left', clickCount: 1 });
  }
  else if (st.type === 'tap') {
    const x = st.x, y = st.y;
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await sleep(40);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  else if (st.type === 'click') {
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: st.x, y: st.y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: st.x, y: st.y, button: 'left', clickCount: 1 });
  }
  else if (st.type === 'touchDrag') {
    const n = st.steps || 8;
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: st.x1, y: st.y1 }] });
    for (let k = 1; k <= n; k++) {
      await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: st.x1 + (st.x2 - st.x1) * k / n, y: st.y1 + (st.y2 - st.y1) * k / n }] });
      await sleep(16);
    }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
  else if (st.type === 'clickSel' || st.type === 'tapSel') {
    const sel = JSON.stringify(st.sel);
    const r = await ev(`(()=>{const e=document.querySelector(${sel});const b=e.getBoundingClientRect();const c=getComputedStyle(e);return {x:b.left+b.width/2,y:b.top+b.height/2,w:b.width,h:b.height,pe:c.pointerEvents,op:c.opacity,dis:e.disabled};})()`);
    console.log('TARGET', st.sel, JSON.stringify(r));
    if (r && st.type === 'clickSel') {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
      await sleep(50);
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
    } else if (r) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] });
      await sleep(60);
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
  }
}
ws.close(); try { chrome.kill(); } catch {}
await sleep(300);
try { rmSync(profile, { recursive: true, force: true }); } catch {}
process.exit(0);
