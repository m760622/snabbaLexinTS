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

const clickTab = async tab => {
  const ok = await ev(`(()=>{const b=document.querySelector('.app-dock-item[data-tab="${tab}"]'); b&&b.click(); return !!b})()`);
  if (!ok) throw new Error('tab not found: ' + tab);
  await sleep(1400);
};
const setSearch = async q => {
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,${JSON.stringify(q)}); inp.dispatchEvent(new Event('input',{bubbles:true})); return !!inp})()`);
  await sleep(2600);
};

// لقطات 3.4.4: عربية أساسية، خمسة تبويبات، بطاقات سطر واحد و12/12،
// لآيفون وآيباد باللغتين، تجهيزاً في store/ فقط دون رفع أو إرسال.
for (const [device, w, h, dsf] of [['iphone69', 440, 956, 3], ['ipad13', 1032, 1376, 2]]) {
 for (const lang of ['ar', 'sv']) {
  const folder = `store/screenshots/${device}-${lang}`;
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dsf, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:8908/' });
  await sleep(9000);
  await ev(`localStorage.setItem('theme','light'); localStorage.setItem('appLanguage','${lang}'); location.reload(); 1`);
  await sleep(9000);
  const state = await ev(`({theme: document.documentElement.getAttribute('data-theme'), tabs: document.querySelectorAll('.app-dock-item').length, audioPrompt: !!document.getElementById('iosAudioPrompt') || document.body.textContent.includes('تفعيل الصوت')})`);
  console.log(folder, JSON.stringify(state));
  if (state.theme !== 'light') throw new Error('not light theme');
  if (state.tabs !== 5) throw new Error('expected five tabs, found ' + state.tabs);
  if (state.audioPrompt) throw new Error('blocking audio prompt present');
  await shot(`${folder}/01-home.png`);
  await setSearch('hus');
  const compact = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const counter=[...document.querySelectorAll('span[role="status"]')].find(e=>e.textContent.includes('نتيجة'));return {rows:rows.length,height:rows[0]?Math.round(rows[0].getBoundingClientRect().height):null,counter:counter?counter.textContent.trim():null};})()`);
  console.log(folder, 'compact search:', JSON.stringify(compact));
  const fieldsCount = await ev(`document.querySelector('[data-testid="search-fields-count"]')?.textContent.trim()`);
  console.log(folder, 'fields:', fieldsCount);
  if (fieldsCount !== '12/12') throw new Error('expected 12/12 fields, found ' + fieldsCount);
  if (!compact.rows || compact.height > 60 || !/\d+ نتيجة/.test(compact.counter || '')) throw new Error('compact search hus failed ' + JSON.stringify(compact));
  await shot(`${folder}/02-search-compact.png`);
  await ev(`(()=>{const c=document.querySelector('.smart-card'); c&&c.click(); return !!c})()`);
  await sleep(2000);
  const det = await ev(`(()=>({details:!!document.querySelector('.details-page-container'),sections:document.querySelectorAll('[data-testid^="details-section-"]').length}))()`);
  console.log(folder, 'details:', JSON.stringify(det));
  if (!det.details) throw new Error('details did not open');
  await ev(`(()=>{document.querySelectorAll('button').forEach(b=>{if(b.textContent.trim()==='×')b.click();});return 1})()`);
  await sleep(1200);
  await shot(`${folder}/03-details.png`);
  await clickTab('situations');
  await shot(`${folder}/04-situations.png`);
  await ev(`localStorage.setItem('theme','dark'); location.reload(); 1`);
  await sleep(7000);
  await clickTab('settings');
  const darkState = await ev(`document.documentElement.getAttribute('data-theme')`);
  console.log(folder, 'dark settings:', darkState);
  if (darkState !== 'dark') throw new Error('not dark theme');
  await shot(`${folder}/05-settings.png`);
 }
}
ws.close(); chrome.kill(); server.close();
console.log('store screenshots done');
