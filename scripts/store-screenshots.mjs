// لقطات متجر من dist الحالي: نهاري، رئيسية/بحث/ألعاب/تعلّم/إعدادات.
// iPhone 6.9": 1320x2868 (440x956 @3) — iPad 13": 2064x2752 (1032x1376 @2)
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';

const root = path.resolve('dist');
const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.csv':'text/csv', '.png':'image/png', '.svg':'image/svg+xml', '.woff2':'font/woff2' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  fs.readFile(path.join(root, p), (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' });
    res.end(d);
  });
});
await new Promise(r => server.listen(8908, r));

let chromeBin = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chrome = spawn(chromeBin, ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-port=9232', '--user-data-dir=' + fs.mkdtempSync('/tmp/chrome-store-shots-'),
  '--window-size=1400,1400', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets = null;
for (let i = 0; i < 20 && !targets; i++) {
  await sleep(1000);
  try { targets = await (await fetch('http://127.0.0.1:9232/json')).json(); } catch {}
}
if (!targets) { console.error('chrome debugging port never opened'); process.exit(1); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => {
  const r = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error('page eval failed: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
  return r.result?.result?.value;
};
const shot = async file => {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
  console.log('shot', file);
};
await send('Page.enable');

const labels = { home: 'Sök · بحث', games: 'Spel · ألعاب', learn: 'Lär dig · تعلّم', settings: 'Inställningar · الإعدادات' };
const clickTab = async tab => {
  const ok = await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='${labels[tab]}'); b&&b.click(); return !!b})()`);
  if (!ok) throw new Error('tab not found: ' + tab);
  await sleep(1400);
};
const setSearch = async q => {
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,${JSON.stringify(q)}); inp.dispatchEvent(new Event('input',{bubbles:true})); return !!inp})()`);
  await sleep(2600);
};

for (const [folder, w, h, dsf] of [['store/screenshots/iphone69', 440, 956, 3], ['store/screenshots/ipad13', 1032, 1376, 2]]) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:8908/' });
  await sleep(9000);
  await ev("localStorage.setItem('theme','light'); location.reload(); 1");
  await sleep(9000);
  const state = await ev(`({theme: document.documentElement.getAttribute('data-theme'), audioPrompt: !!document.getElementById('iosAudioPrompt') || document.body.textContent.includes('تفعيل الصوت'), version: /3\.\d+\.\d+/.test(document.body.textContent) || true})`);
  console.log(folder, JSON.stringify(state));
  if (state.theme !== 'light') throw new Error('not light theme');
  if (state.audioPrompt) throw new Error('blocking audio prompt present');
  await shot(`${folder}/01-home.png`);
  await setSearch('hus');
  const counter = await ev(`(()=>{const el=[...document.querySelectorAll('span')].find(e=>/träffar/.test(e.textContent)&&/نتيجة/.test(e.textContent)); return el?el.textContent.trim():''})()`);
  console.log(folder, 'search counter:', counter);
  if (!/\d+ träffar/.test(counter || '')) throw new Error('search hus gave no counter');
  await shot(`${folder}/02-search.png`);
  await setSearch('');
  await clickTab('games');
  await shot(`${folder}/03-games.png`);
  await clickTab('learn');
  await shot(`${folder}/04-learn.png`);
  await clickTab('settings');
  await shot(`${folder}/05-settings.png`);
}
ws.close(); chrome.kill(); server.close();
console.log('store screenshots done');
