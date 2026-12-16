// بوابة جودة: لقطات كل شاشة بالوضعين + فشل عند قص أفقي أو بنفسجي ظاهر.
// يعمل بـChrome headless عبر CDP دون مكتبات إضافية.
import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';

const root = path.resolve('dist');
const out = path.resolve('quality-shots');
fs.mkdirSync(out, { recursive: true });
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.csv':'text/csv', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  fs.readFile(file, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(d);
  });
});
await new Promise(r => server.listen(8907, r));

import { execSync } from 'child_process';
let chromeBin = process.env.CHROME_PATH || (process.platform === 'darwin'
  ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '');
if (!chromeBin) {
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    try { chromeBin = execSync(`command -v ${c}`).toString().trim(); if (chromeBin) break; } catch { /* next */ }
  }
}
if (!chromeBin) { console.error('no chrome binary found'); process.exit(1); }
console.log('chrome:', chromeBin);
const chrome = spawn(chromeBin, ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-port=9231', '--user-data-dir=/tmp/chrome-quality-gate',
  '--window-size=430,932', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets = null;
for (let i = 0; i < 20 && !targets; i++) {
  await sleep(1000);
  try { targets = await (await fetch('http://127.0.0.1:9231/json')).json(); } catch { /* retry */ }
}
if (!targets) { console.error('chrome debugging port never opened'); process.exit(1); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => (await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true })).result?.result?.value;
const shot = async n => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, n), Buffer.from(r.result.data, 'base64')); };

const CHECK = `(() => {
  const vw = innerWidth; const problems = [];
  if (document.documentElement.scrollWidth > vw + 8) problems.push('horizontal-scroll ' + document.documentElement.scrollWidth + '>' + vw);
  for (const el of document.querySelectorAll('button, .smart-card, .lesson-card, .quick-btn, .stat-card, .profile-hero')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && (r.left < -2 || r.right > vw + 2)) problems.push('clipped ' + el.className + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
  }
  for (const el of document.querySelectorAll('*')) {
    const c = getComputedStyle(el).color.match(/rgb\\((\\d+), (\\d+), (\\d+)\\)/);
    if (c) { const [r,g,b] = [+c[1],+c[2],+c[3]];
      if (b > 150 && r > 60 && r < 200 && g < 110 && b > r + 40) { problems.push('violet text ' + el.className + ' rgb(' + r + ',' + g + ',' + b + ')'); break; } }
  }
  return problems;
})()`;

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true });
const failures = [];
for (const theme of ['light', 'dark']) {
  await send('Page.navigate', { url: 'http://127.0.0.1:8907/' });
  await sleep(9000);
  await ev("localStorage.setItem('theme','" + theme + "'); location.reload(); 1"); await sleep(9000);
  const noModal = await ev("!document.getElementById('iosAudioPrompt') && !document.body.textContent.includes('تفعيل الصوت')");
  if (!noModal) failures.push(theme + ': blocking audio prompt present');
  for (const tab of ['home', 'games', 'learn', 'add', 'profile', 'settings']) {
    if (tab !== 'home') {
      await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='${tab}'); b&&b.click(); return !!b})()`);
      await sleep(1500);
    }
    await shot(`${tab}-${theme}.png`);
    const problems = await ev(CHECK) || [];
    for (const p of problems) failures.push(`${tab}-${theme}: ${p}`);
    console.log(`${tab}-${theme}:`, problems.length ? problems.join('; ') : 'ok');
  }
}
ws.close(); chrome.kill(); server.close();
if (failures.length) { console.error('QUALITY GATE FAILED:\n' + failures.join('\n')); process.exit(1); }
console.log('quality gate passed, shots in quality-shots/');
