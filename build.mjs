// Bundles src/ (HTML + CSS + JS) into a single self-contained offline index.html.
// Usage: node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const JS_FILES = ['config.js', 'core.js', 'bouquet.js', 'flat.js', 'gift.js'];

const css = readFileSync(join(src, 'styles.css'), 'utf8').trim();
const js = JS_FILES.map((f) => readFileSync(join(src, 'js', f), 'utf8').trim()).join('\n\n');
new Script(js, { filename: 'app.js' }); // fail fast on JS syntax errors

let html = readFileSync(join(src, 'template.html'), 'utf8');
if (!html.includes('<link rel="stylesheet" href="styles.css">')) throw new Error('styles.css link not found in src/template.html');
html = html.replace(/[ \t]*<link rel="stylesheet" href="styles\.css">\n?/, () => `<style>\n${css}\n</style>\n`);

const scriptsRe = /(?:[ \t]*<script[^>]*src="js\/[^"]+"[^>]*><\/script>\n?)+/;
if (!scriptsRe.test(html)) throw new Error('js script tags not found in src/template.html');
html = html.replace(scriptsRe, () => `<script id="app">\n${js}\n</script>\n`);
if (/src="(?:js\/|styles\.css)/.test(html)) throw new Error('external reference left in built html');

const out = join(root, 'index.html');
writeFileSync(out, html);
console.log(`built index.html (${html.length} bytes, ${js.split('\n').length} js lines)`);
