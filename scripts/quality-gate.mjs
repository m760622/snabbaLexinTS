// بوابة جودة: لقطات كل شاشة بالوضعين + فشل عند قص أفقي أو بنفسجي ظاهر.
// يعمل بـChrome headless عبر CDP دون مكتبات إضافية.
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';

const root = path.resolve('dist');
// 3.6.2 بوابة المتغير فقط: --changed يفحص الوضع النهاري وحده ويتخطى
// آيباد ولقطات المتجر ما لم تتغير ملفات المتجر، فيوفر وقتاً ورموزاً
// في الحلقة الذاتية. البوابة الكاملة بلا علم تبقى بوابة النشر.
const CHANGED362 = process.argv.includes('--changed');
let changedFiles362 = [];
if (CHANGED362) { try { changedFiles362 = execSync('git diff --name-only HEAD; git ls-files --others --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean); } catch {} console.log('changed-only gate, files:', changedFiles362.join(', ') || '(none)'); }
// 3.5.0: فحص نسخة واحد يقرأ النسخة من src/version.ts فلا يتخلف فحص عند الرفع
const EXPECTED_VERSION = 'v' + (fs.readFileSync(path.resolve('src/version.ts'), 'utf8').match(/SHELL_VERSION = '([^']+)'/) || [])[1];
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

// حارس لقطات المتجر (3.4.7): مقاسات وقصّ حواف وتباين قبل أي إرسال قادم
try { if (CHANGED362 && !changedFiles362.some(f => f.startsWith('store/'))) console.log('store screenshot guard skipped (changed-only, no store files)'); else console.log(execSync('python3 scripts/check-store-screenshots.py', { encoding: 'utf8' }).trim()); }
catch (e) { console.error('store screenshot guard failed:\n' + (e.stdout || '') + (e.stderr || '')); process.exit(1); }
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
  '--remote-debugging-port=9231', '--user-data-dir=' + fs.mkdtempSync('/tmp/chrome-quality-gate-'),
  '--window-size=1300,1300', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets = null;
for (let i = 0; i < 80 && !targets; i++) {
  await sleep(250);
  try { targets = await (await fetch('http://127.0.0.1:9231/json')).json(); } catch { /* retry */ }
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
const shot = async n => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(out, n), Buffer.from(r.result.data, 'base64')); };

const CHECK = `(() => {
  const vw = innerWidth; const problems = [];
  if (document.documentElement.scrollWidth > vw + 8) {
    const wide = [...document.querySelectorAll('*')].map(e => { const r = e.getBoundingClientRect(); return { c: String(e.className).slice(0, 40), l: Math.round(r.left), r: Math.round(r.right) }; }).filter(x => x.r > vw + 2 || x.l < -2).slice(0, 6);
    problems.push('horizontal-scroll ' + document.documentElement.scrollWidth + '>' + vw + ' ' + JSON.stringify(wide));
  }
  for (const el of document.querySelectorAll('button, .smart-card, .lesson-card, .quick-btn, .stat-card, .profile-hero, h1, h2, .game-title, .title-neon-search')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && (r.left < -2 || r.right > vw + 2)) problems.push('clipped ' + el.className + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
  }
  // فيض أفقي داخل حاوية التمرير نفسها (overflow-x:hidden يخفيه عن المستند)
  for (const sc of document.querySelectorAll('.app-scroll, .settings-scroll-area')) {
    if (sc.scrollWidth > sc.clientWidth + 2) problems.push('scroll-overflow-x ' + sc.className + ' ' + sc.scrollWidth + '>' + sc.clientWidth);
  }
  // قصّ محتوى بطاقة النتيجة (3.2.5، لقطة Kandidat): النص العربي وسطر
  // التعريف والأزرار والنقطة يجب أن تبتعد عن حواف البطاقة، وحشوة
  // smart-inner الفعلية لا تقل عن 12px أفقياً.
  for (const card of document.querySelectorAll('.smart-card')) {
    const cr = card.getBoundingClientRect();
    if (!cr.width || !cr.height) continue;
    const inner = card.querySelector('.smart-inner');
    if (inner) {
      const cs = getComputedStyle(inner);
      if (parseFloat(cs.paddingLeft) < 12 || parseFloat(cs.paddingRight) < 12)
        problems.push('smart-inner-padding ' + cs.paddingLeft + '/' + cs.paddingRight);
    }
    for (const sel of ['.status-dot', '.smart-actions', '.swedish-text', '.forms-text', '.arabic-text', '.definition-text']) {
      const e = card.querySelector(sel);
      if (!e) continue;
      const r = e.getBoundingClientRect();
      if (r.width && (r.left < cr.left + 8 || r.right > cr.right - 8))
        problems.push('card-content-clipped ' + sel + ' ' + Math.round(r.left) + '..' + Math.round(r.right) + ' in ' + Math.round(cr.left) + '..' + Math.round(cr.right));
    }
    break; // أول بطاقة ظاهرة تكفي، البقية بنفس القواعد
  }
  // عناوين مقصوصة بنقاط/تجاوز داخلي
  for (const el of document.querySelectorAll('h1, h2, .game-title, .title-neon-search')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'hidden')
      problems.push('title-truncated ' + el.textContent.trim().slice(0, 30) + ' ' + el.scrollWidth + '>' + el.clientWidth);
  }
  // تداخل زر الرجوع مع عنوان الترويسة
  const back = document.querySelector('.game-page-body .back-btn, .quran-header .back-btn, .asma-header .back-btn, .ordsprak-header .back-btn, .cognates-header .back-btn');
  const title = document.querySelector('.game-page-body header h1, .game-page-body header h2, .game-page-body .game-title, .quran-header h2, .ordsprak-header h2, .cognates-header h2, .asma-title-wrapper');
  if (back && title) {
    const a = back.getBoundingClientRect(), b = title.getBoundingClientRect();
    if (a.width && b.width && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2)
      problems.push('back-overlaps-title');
  }
  if (back) {
    const a = back.getBoundingClientRect();
    if (a.width && (a.top < -2 || a.bottom > innerHeight + 2)) problems.push('back-out-of-viewport top=' + Math.round(a.top));
  }
  // Memory: الإحصاء والفلاتر لا تتداخل
  const stats = document.querySelector('.game-page-body .stats-bar');
  const controls = document.querySelector('.game-page-body .controls-area');
  if (stats && controls) {
    const a = stats.getBoundingClientRect(), b = controls.getBoundingClientRect();
    if (a.bottom > b.top + 2 && b.bottom > a.top + 2) problems.push('memory-stats-overlap-controls');
    const items = [...stats.querySelectorAll('.stat-item')].map(e => e.getBoundingClientRect());
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++)
      if (items[i].left < items[j].right - 2 && items[j].left < items[i].right - 2) problems.push('memory-stat-items-overlap');
  }
  // سمة الحاوية: نهاري فاتح وداكن داكن فعلاً
  const theme = document.documentElement.getAttribute('data-theme');
  const box = document.querySelector('.game-page-body, .quran-view-container, .asma-view-container, .ordsprak-view-container, .cognates-view-container');
  if (box) {
    const m = getComputedStyle(box).backgroundColor.match(/rgba?\\((\\d+), (\\d+), (\\d+)/);
    if (m) {
      const lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
      if (theme === 'light' && lum < 0.55) problems.push('dark-slab-in-light lum=' + lum.toFixed(2));
      if (theme === 'dark' && lum > 0.45) problems.push('light-slab-in-dark lum=' + lum.toFixed(2));
    }
  }
  // بنفسجي: نص وخلفية وتدرج وحواف (لا النص فقط)
  const isViolet = (r, g, b) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return false;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
    const sat = mx ? d / mx : 0, val = mx / 255;
    return (h >= 245 && h <= 325 && sat > 0.25 && val > 0.15) ||
           (b > 150 && r > 60 && r < 210 && g < 120 && b > r + 40);
  };
  let violet = null;
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el);
    const sources = [cs.color, cs.backgroundColor, cs.backgroundImage, cs.borderTopColor, cs.borderLeftColor, cs.borderRightColor, cs.borderBottomColor];
    for (const src of sources) {
      if (!src) continue;
      for (const m of src.matchAll(/rgba?\\((\\d+), (\\d+), (\\d+)(?:, ([\\d.]+))?\\)/g)) {
        if (m[4] !== undefined && +m[4] === 0) continue;
        if (isViolet(+m[1], +m[2], +m[3])) { violet = el.className + ' ' + src.slice(0, 80); break; }
      }
      if (violet) break;
    }
    if (violet) break;
  }
  if (violet) problems.push('violet ' + violet);
  // إمكانية وصول: كل زر ظاهر له اسم مقروء (aria-label أو title أو نص)
  const unnamed = [];
  for (const b of document.querySelectorAll('button')) {
    const r = b.getBoundingClientRect(); const cs = getComputedStyle(b);
    if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') continue;
    const name = (b.getAttribute('aria-label') || b.getAttribute('title') || '').trim()
      || (b.textContent || '').replace(/[^\\p{L}\\p{N}]/gu, '').trim();
    if (!name) unnamed.push(String(b.className).slice(0, 40) + ':' + (b.textContent || '').trim().slice(0, 12));
  }
  if (unnamed.length) problems.push('unnamed-buttons ' + unnamed.length + ' [' + unnamed.slice(0, 6).join(', ') + ']');
  return problems;
})()`;

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true });
const failures = [];
const clickTab = async tab => {
  // أربعة تبويبات سفلية، والألعاب داخل تعلّم والحساب والإضافة داخل الإعدادات
  const entry = { games: ['learn', 'learn-games-entry'], profile: ['settings', 'settings-profile-entry'], add: ['settings', 'settings-add-entry'] }[tab];
  if (entry) {
    await clickTab(entry[0]);
    const ok = await ev(`(()=>{const b=document.querySelector('[data-testid="${entry[1]}"]'); b&&b.click(); return !!b})()`);
    await settle(4000);
    return ok;
  }
  const label = { home: 'بحث', search: 'بحث', learn: 'تعلّم', favorites: 'مفضلتي', settings: 'إعدادات' }[tab];
  const ok = await ev(`(()=>{const b=[...document.querySelectorAll('.app-dock-item')].find(x=>x.getAttribute('aria-label')==='${label}'); b&&b.click(); return !!b})()`);
  await settle(4000);
  return ok;
};

// انتظار شرطي (تسريع البوابة): بدل نوم ثابت طويل ننتظر تحقق الشرط فعلياً
// أو استقرار DOM، بمهلة قصوى لا تقل عن النوم القديم فلا يضعف أي فحص.
const waitFor = async (expr, timeout = 20000, poll = 150) => {
  const t0 = Date.now();
  for (;;) {
    try { if (await ev(expr)) return true; } catch { /* صفحة تُعاد تحميلها */ }
    if (Date.now() - t0 >= timeout) return false;
    await sleep(poll);
  }
};
// جاهزية التطبيق بعد تنقّل/إعادة تحميل: شريط سفلي كامل وحقل بحث وبطاقة رئيسية
const waitReady = async (timeout = 20000) => {
  const ok = await waitFor(`document.readyState==='complete' && document.querySelectorAll('.app-dock-item').length===5 && !!document.getElementById('searchInput') && !!document.querySelector('[data-testid="home-favorites-entry"]') && !document.querySelector('.shimmer')`, timeout);
  await sleep(250); // استقرار رسم أخير قبل القياس/اللقطة
  return ok;
};
// استقرار المحتوى بعد نقر/بحث: توقيع DOM ثابت لدورتين متتاليتين
const settle = async (maxMs = 6000, minMs = 350) => {
  await sleep(minMs);
  const sig = `(()=>{const sc=document.querySelector('.app-scroll,.settings-scroll-area');const act=document.querySelector('.app-dock-item[aria-current="page"],.app-dock-item.active');return [document.body.innerHTML.length, sc?sc.scrollHeight:0, act?act.getAttribute('data-tab'):'', document.querySelectorAll('[data-testid="result-row-compact"],.smart-card,[data-testid="search-suggestion"]').length, document.querySelectorAll('.shimmer').length, window.__snabbaSearchCount||0].join('|')})()`;
  const t0 = Date.now(); let prev = null, stable = 0;
  for (;;) {
    let cur = null;
    try { cur = await ev(sig); } catch { /* إعادة تحميل */ }
    if (cur !== null && cur === prev && cur.split('|')[4] === '0') { if (++stable >= 2) return true; }
    else stable = 0;
    prev = cur;
    if (Date.now() - t0 >= maxMs) return false;
    await sleep(150);
  }
};
const checkShot = async name => {
  await shot(`${name}.png`);
  const problems = await ev(CHECK) || [];
  for (const p of problems) failures.push(`${name}: ${p}`);
  console.log(`${name}:`, problems.length ? problems.join('; ') : 'ok');
};

// تمرير للنهاية (3.1.8): آخر محتوى في كل شاشة يجب أن يصل فوق الشريط
// السفلي. درس محمد على هاتفه: بوابة بلا تمرير فعلي مرّرت قصاً حقيقياً.
const SCROLL_END = `(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const dock = document.querySelector('.app-dock');
  if (!dock) return ['scroll-end: dock not found'];
  const dockTop = dock.getBoundingClientRect().top;
  const scrollers = [...document.querySelectorAll('*')].filter(el => {
    const cs = getComputedStyle(el);
    return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 4 && el.clientHeight > 120;
  });
  if (!scrollers.length) return [];
  const problems = [];
  for (const sc of scrollers) {
    sc.scrollTop = sc.scrollHeight;
  }
  await sleep(450);
  for (const sc of scrollers) {
    const scr = sc.getBoundingClientRect();
    // حافة الحاوية نفسها يجب ألا تنزل خلف الشريط (حجز dock-height)
    if (scr.bottom > dockTop + 2 && scr.top < dockTop)
      problems.push('scroll-area-behind-dock bottom=' + Math.round(scr.bottom) + ' dockTop=' + Math.round(dockTop) + ' ' + String(sc.className).slice(0, 40));
    // آخر عنصر محتوى ظاهر داخل الحاوية بعد التمرير للنهاية فوق الشريط
    let maxBottom = 0; let who = '';
    for (const el of sc.querySelectorAll('*')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.height > 500) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || cs.position === 'fixed') continue;
      if (r.top < dockTop && r.bottom <= scr.bottom + 2 && r.bottom > maxBottom) { maxBottom = r.bottom; who = String(el.className).slice(0, 40); }
    }
    if (maxBottom > dockTop + 2)
      problems.push('scroll-end-clipped bottom=' + Math.round(maxBottom) + ' dockTop=' + Math.round(dockTop) + ' ' + who);
    sc.scrollTop = 0;
  }
  return problems;
})()`;
const checkScrollEnd = async name => {
  const problems = await ev(SCROLL_END) || [];
  for (const p of problems) failures.push(`${name}: ${p}`);
  console.log(`${name} scroll-end:`, problems.length ? problems.join('; ') : 'ok');
};

// سحب لمسي فعلي (3.1.9): درس محمد «عندما اريد التمرير يضغط على الصف
// ولا يمرر» — قاعدة * {touch-action:none} في unblock_me.css تسرّبت
// للحزمة كلها. السحب يبدأ فوق بطاقة رئيسية وصف إعدادات وبطاقة نتيجة
// بحث، ويجب أن يتحرك التمرير وألا يُفعَّل العنصر.
const touchDrag = async (x, y1, y2) => {
  y2 = Math.max(60, y2); // إصبع حقيقي لا يخرج عن الشاشة؛ الخروج كان يلغي السحب
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y1, id: 1 }] });
  for (let i = 1; i <= 24; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y1 + (y2 - y1) * i / 24, id: 1 }] });
    await sleep(30);
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(700);
};
const centerOf = sel => ev(`(()=>{const e=document.querySelector('${sel}');if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
const checkTouchScroll = async theme => {
  await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await sleep(600);
  // بطاقة رئيسية: مفضلتي
  let pt = await centerOf('[data-testid="home-favorites-entry"]');
  if (pt) {
    await touchDrag(pt.x, pt.y, pt.y - 260);
    const r = await ev(`(()=>{const sc=document.querySelector('.app-scroll');return {top:sc?sc.scrollTop:0,overflow:sc?sc.scrollHeight-sc.clientHeight:0,opened:!!document.querySelector('[data-testid="favorites-list-count"]')};})()`);
    if (r.opened) failures.push(theme + ': touch-drag on home card activated it');
    if (r.overflow > 4 && r.top < 4) failures.push(theme + ': touch-drag on home card did not scroll (top=' + r.top + ')');
    console.log(theme + ' touch home:', JSON.stringify(r));
  } else failures.push(theme + ': touch home card not found');
  // صف إعدادات
  await clickTab('settings');
  pt = await centerOf('button[aria-expanded="false"]');
  if (pt) {
    const before = await ev(`[...document.querySelectorAll('button[aria-expanded="true"]')].map(b=>b.getAttribute('aria-label')).join('|')`);
    await touchDrag(pt.x, pt.y, pt.y - 300);
    const r = await ev(`(()=>{const sc=document.querySelector('.settings-scroll-area');return {top:sc?sc.scrollTop:0,expanded:[...document.querySelectorAll('button[aria-expanded="true"]')].map(b=>b.getAttribute('aria-label')).join('|')};})()`);
    if (r.expanded !== before) failures.push(theme + ': touch-drag on settings row toggled it');
    if (r.top < 4) failures.push(theme + ': touch-drag on settings row did not scroll (top=' + r.top + ')');
    console.log(theme + ' touch settings:', JSON.stringify(r));
  } else failures.push(theme + ': touch settings row not found');
  // بطاقة نتيجة بحث
  await clickTab('home');
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'hus'); inp.dispatchEvent(new Event('input',{bubbles:true})); const sc=document.querySelector('.app-scroll'); if(sc) sc.scrollTop=0; return !!inp})()`);
  await sleep(4000);
  pt = await ev(`(()=>{const c=[...document.querySelectorAll('.smart-card')].find(e=>{const r=e.getBoundingClientRect();return r.top>450&&r.bottom<innerHeight-120;}); if(!c) return null; const r=c.getBoundingClientRect(); return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);
  if (pt) {
    await touchDrag(pt.x, pt.y, pt.y - 160);
    await touchDrag(pt.x, pt.y, pt.y - 300);
    const r = await ev(`(()=>{const sc=document.querySelector('.app-scroll');return {top:sc?sc.scrollTop:0,sh:sc?sc.scrollHeight:0,ch:sc?sc.clientHeight:0,rows:document.querySelectorAll('.smart-card').length,header:document.querySelector('.app-header')?.className,details:!!document.querySelector('.details-page-container')};})()`);
    if (r.details) failures.push(theme + ': touch-drag on search card opened details');
    if (r.top < 4 && !String(r.header||'').includes('scrolled')) failures.push(theme + ': touch-drag on search card did not scroll (top=' + r.top + ')');
    console.log(theme + ' touch search:', JSON.stringify(r));
  } else failures.push(theme + ': touch search card not found');
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,''); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await sleep(600);
  await clickTab('home');
  await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true });
  await sleep(600);
};

// لمس UnblockMe (3.2.0): سحب الكتلة داخل اللوحة يعمل، والسحب خارجها
// يمرّر الشاشة — حصر touch-action:none باللوحة لا يكسر اللعبة ولا التمرير.
const touchDragXY = async (x1, y1, x2, y2) => {
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1, id: 1 }] });
  for (let i = 1; i <= 12; i++) {
    await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 12, y: y1 + (y2 - y1) * i / 12, id: 1 }] });
    await sleep(40);
  }
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(700);
};
const checkUnblockTouch = async theme => {
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); // بلا تغيير مقاسات: تغييرها يشوّه منفذ الشاشات التالية
  await clickTab('games');
  const opened = await ev(`(()=>{const c=[...document.querySelectorAll('.games-view-card')].find(e=>e.textContent.includes('Lås Upp')); if(!c) return false; c.scrollIntoView(); c.click(); return true})()`);
  await sleep(1100);
  if (!opened) { failures.push(theme + ': unblock card not found'); return; }
  await ev(`(()=>{const b=[...document.querySelectorAll('button')].find(e=>e.textContent.includes('Klassisk')); b&&b.click(); return !!b})()`);
  await sleep(1100);
  const before = await ev(`(()=>{const b=[...document.querySelectorAll('#board .block')].find(e=>e.style.transform.includes('236px, 236px')); if(!b) return null; const r=b.getBoundingClientRect(); return {x:r.left+r.width/2-visualViewport.offsetLeft,y:r.top+r.height/2-visualViewport.offsetTop,left:r.left,boardTA:getComputedStyle(document.querySelector('#board')).touchAction,bodyTA:getComputedStyle(document.querySelector('.game-page-body')).touchAction};})()`);
  if (!before) { failures.push(theme + ': unblock target block not found'); return; }
  if (before.boardTA !== 'none') failures.push(theme + ': unblock board touch-action=' + before.boardTA);
  if (before.bodyTA === 'none') failures.push(theme + ': unblock page touch-action none outside board');
  await touchDragXY(before.x, before.y, before.x - 70, before.y);
  const after = await ev(`(()=>{const b=[...document.querySelectorAll('#board .block')].find(e=>e.style.transform.includes('177px, 236px'))||document.querySelector('#board .block.target'); const r=b.getBoundingClientRect(); return {left:r.left};})()`);
  if (!(after.left < before.left - 20)) failures.push(theme + ': unblock block did not move by touch (' + Math.round(before.left) + '->' + Math.round(after.left) + ')');
  console.log(theme + ' touch unblock block:', JSON.stringify({ before: Math.round(before.left), after: Math.round(after.left), boardTA: before.boardTA, bodyTA: before.bodyTA }));
  // سحب خارج اللوحة (على الترويسة) يمرّر حاوية الشاشة إن فاضت
  const hdr = await centerOf('.game-page-body header');
  const sc0 = await ev(`(()=>{const sc=document.querySelector('.app-scroll'); return sc?{top:sc.scrollTop,overflow:sc.scrollHeight-sc.clientHeight}:null})()`);
  if (hdr && sc0 && sc0.overflow > 4) {
    await touchDragXY(hdr.x, hdr.y, hdr.x, hdr.y - 220);
    const sc1 = await ev(`(()=>{const sc=document.querySelector('.app-scroll'); return sc?sc.scrollTop:0})()`);
    if (sc1 < 4) failures.push(theme + ': drag outside unblock board did not scroll (top=' + sc1 + ')');
    console.log(theme + ' touch unblock outside:', JSON.stringify({ overflow: sc0.overflow, top: sc1 }));
  } else {
    console.log(theme + ' touch unblock outside: no overflow, body touch-action=' + before.bodyTA);
  }
  await clickTab('search'); await clickTab('home');
};
for (const theme of (CHANGED362 ? ['light'] : ['light', 'dark'])) {
  await send('Page.navigate', { url: 'http://127.0.0.1:8907/' });
  await waitReady(20000);
  await ev("localStorage.setItem('theme','" + theme + "');localStorage.setItem('favorites',JSON.stringify(['Lexin011818','Lexin024441','Lexin001297','Lexin003836'])); location.reload(); 1"); await waitReady(20000);
  const noModal = await ev("!document.getElementById('iosAudioPrompt') && !document.body.textContent.includes('تفعيل الصوت')");
  if (!noModal) failures.push(theme + ': blocking audio prompt present');
  const homeRow359 = await ev(`(async()=>{const sc=document.querySelector('.app-scroll');if(sc)sc.scrollTop=0;window.scrollTo(0,0);await new Promise(r=>setTimeout(r,500));const grid=document.querySelector('[data-testid="home-share-grid"]');const btn=document.querySelector('[data-testid="home-google-ai-open"]');const badge=document.querySelector('[data-testid="home-google-ai-new"]');const dock=document.querySelector('.app-dock');if(!grid||!btn||!badge||!dock)return{grid:!!grid};const gr=grid.getBoundingClientRect(),br=btn.getBoundingClientRect(),ba=badge.getBoundingClientRect(),dr=dock.getBoundingClientRect();const btns=[...grid.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect();return{t:b.textContent.trim().slice(0,14),bottom:Math.round(r.bottom),h:Math.round(r.height)};});return{grid:true,rowBottom:Math.round(gr.bottom),dockTop:Math.round(dr.top),gap:Math.round(dr.top-gr.bottom),btns,badgeInside:ba.top>=br.top&&ba.bottom<=br.bottom&&ba.left>=br.left&&ba.right<=br.right,btnH:Math.round(br.height)};})()`);
  console.log(theme + ' homeRow359:', JSON.stringify(homeRow359));
  if (!homeRow359 || !homeRow359.grid || homeRow359.gap < 0 || !homeRow359.badgeInside) failures.push(theme + ': homeRow359 bad ' + JSON.stringify(homeRow359));
  await checkShot(`homeRow359-${theme}`);
  await checkTouchScroll(theme);
  for (const tab of ['home', 'games', 'learn', 'add', 'profile', 'settings']) {
    if (tab !== 'home') await clickTab(tab);
    await checkShot(`${tab}-${theme}`);
    await checkScrollEnd(`${tab}-${theme}`);
  }
  // مفضلتي وأخطائي: تمرير للنهاية أيضاً
  await clickTab('home');
  for (const tid of ['home-favorites-entry', 'home-mistakes-entry']) {
    const opened = await ev(`(()=>{const b=document.querySelector('[data-testid="${tid}"]'); b&&b.click(); return !!b})()`);
    await settle(5000);
    if (!opened) { failures.push(`${tid}-${theme}: entry not found`); continue; }
    await checkShot(`${tid}-${theme}`);
    await checkScrollEnd(`${tid}-${theme}`);
    await clickTab('home');
  }
  // بحث عربي: عدّاد واضح وأزرار مسماة
  await clickTab('home');
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'بيت'); inp.dispatchEvent(new Event('input',{bubbles:true})); return !!inp})()`);
  await settle(7000);
  const counter = await ev(`(()=>{const el=[...document.querySelectorAll('span')].find(e=>e.textContent.includes('نتيجة')&&e.textContent.length<20); return el?el.textContent.trim():''})()`);
  if (!/\d+\s*نتيجة/.test(counter || '')) failures.push(theme + ': unclear result counter "' + counter + '"');
  await checkShot(`search-bayt-${theme}`);
  await checkScrollEnd(`search-bayt-${theme}`);
  // بحث Kandidat (3.2.5): بطاقاته كانت مقصوصة الطرفين في لقطة محمد
  await ev(`(async()=>{document.querySelector('.app-dock-item[data-tab="search"]').click();for(let i=0;i<30&&!document.getElementById('searchInput');i++)await new Promise(r=>setTimeout(r,300));const inp=document.getElementById('searchInput');if(!inp)return 0;const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Kandidat');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const kand = await ev(`(()=>{const c=document.querySelector('.smart-card'); if(!c) return null; const cr=c.getBoundingClientRect(); const ar=c.querySelector('.arabic-text')||c.querySelector('.compact-arabic'); const df=c.querySelector('.definition-text'); const R=e=>e?{l:Math.round(e.getBoundingClientRect().left),r:Math.round(e.getBoundingClientRect().right)}:null; return {vw:innerWidth,docSW:document.documentElement.scrollWidth,card:R(c),arabic:R(ar),def:R(df),pad:c.querySelector('.smart-inner')?getComputedStyle(c.querySelector('.smart-inner')).padding:getComputedStyle(c).padding};})()`);
  console.log(theme + ' kandidat:', JSON.stringify(kand));
  if (!kand || kand.docSW > kand.vw + 2) failures.push(theme + ': kandidat horizontal overflow ' + JSON.stringify(kand));
  await checkShot(`search-kandidat-${theme}`);
  // بحث عربي موسع (3.2.1): استلهام تجد Inspiration، وخطأ حرف يقترح هل تقصد؟
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'استلهام'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(7000);
  const insp = await ev(`document.body.textContent.includes('Inspiration')`);
  if (!insp) failures.push(theme + ': search استلهام found no Inspiration');
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'استلهان'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(7000);
  const sugg = await ev(`[...document.querySelectorAll('[data-testid="search-suggestion"]')].map(b=>b.textContent.trim())`);
  if (!sugg || !sugg.includes('استلهام')) failures.push(theme + ': no هل تقصد suggestion for استلهان: ' + JSON.stringify(sugg));
  console.log(theme + ' arabic search:', JSON.stringify({ insp, sugg }));
  await checkShot(`search-arabic-suggestion-${theme}`);
  // بحث سويدي بخطأ (3.2.2): Menade du؟ يقترح Inspiration، وجذر عربي: مستلهم يجدها
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'inspiraiton'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(7000);
  const suggSv = await ev(`[...document.querySelectorAll('[data-testid="search-suggestion"]')].map(b=>b.textContent.trim())`);
  if (!suggSv || !suggSv.includes('Inspiration')) failures.push(theme + ': no Menade du suggestion for inspiraiton: ' + JSON.stringify(suggSv));
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'مستلهم'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(7000);
  const rootHit = await ev(`document.body.textContent.includes('Inspiration')`);
  if (!rootHit) failures.push(theme + ': root search مستلهم found no Inspiration');
  console.log(theme + ' swedish/root search:', JSON.stringify({ suggSv, rootHit }));
  await checkShot(`search-swedish-suggestion-${theme}`);
  // صوت عربي (3.2.3): اصتلهام تقترح استلهام، وصفحة الكلمة تعرض نفس الجذر
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'اصتلهام'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(7000);
  const suggPhon = await ev(`[...document.querySelectorAll('[data-testid="search-suggestion"]')].map(b=>b.textContent.trim())`);
  if (!suggPhon || !suggPhon.includes('استلهام')) failures.push(theme + ': no phonetic suggestion for phonetic typo: ' + JSON.stringify(suggPhon));
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'إلهام'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(7000);
  const openedWord = await ev(`(()=>{const el=[...document.querySelectorAll('.results-grid *')].find(e=>e.children.length===0&&e.textContent.trim().endsWith('Inspiration')); if(!el) return false; const row=el.closest('[data-testid^="result-row"]'); if(row){row.click(); return true;} let n=el; for(let i=0;i<5&&n;i++){n.click&&n.click(); n=n.parentElement;} return true})()`);
  await sleep(2000);
  const rootChips = await ev(`[...document.querySelectorAll('[data-testid="same-root-word"]')].map(b=>b.textContent.trim())`);
  if (!openedWord || !rootChips || rootChips.length===0) failures.push(theme + ': same-root section missing: ' + JSON.stringify(rootChips));
  const rootTitle = await ev(`document.body.textContent.includes('ل-ه-م')`);
  if (!rootTitle) failures.push(theme + ': root letters title missing');
  console.log(theme + ' phonetic/root-page:', JSON.stringify({ suggPhon, rootChips: (rootChips||[]).length, rootTitle }));
  await checkShot(`word-same-root-${theme}`);
  // طيّ å/ä/ö (3.2.4): forsta بلا حروف سويدية تقترح förstå
  await ev(`location.reload(); 1`); await waitReady(20000);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'oversattning'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(7000);
  const suggFold = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];return {first:rows[0]?rows[0].textContent.trim().slice(0,80):null,sugg:[...document.querySelectorAll('[data-testid="search-suggestion"]')].map(b=>b.textContent.trim()),noResults:!!document.querySelector('[data-testid="search-no-results"]')};})()`);
  if (!suggFold || suggFold.noResults || !suggFold.first || !suggFold.first.includes('Översättning')) failures.push(theme + ': folded-direct-345 oversattning did not find Översättning directly: ' + JSON.stringify(suggFold));
  console.log(theme + ' folded-direct-345:', JSON.stringify(suggFold));
  await checkShot(`search-swedish-fold-${theme}`);
  // ميزات 3.2.6: راجع اليوم، ميكروفون، قوائم مواقف، جملة مثال وجدول تصريف
  await ev(`location.reload(); 1`); await waitReady(20000);
  const feat = await ev(`(()=>({review:!!document.querySelector('[data-testid="review-today"]'),count:(document.querySelector('[data-testid="review-today-count"]')||{}).textContent,mic:!!document.querySelector('[data-testid="voice-search"]'),sit:document.querySelectorAll('[data-testid^="situation-"]').length}))()`);
  console.log(theme + ' features326 home:', JSON.stringify(feat));
  if (!feat || !feat.review || !feat.mic || feat.sit !== 0) failures.push(theme + ': 3.2.7 home features missing ' + JSON.stringify(feat));
  // 3.3.2: قياس الفراغ أسفل الشريط السفلي فعلياً (لقطة محمد: فراغ كبير)
  const dockGap = await ev(`(()=>{const d=document.querySelector('.app-dock');if(!d)return null;const r=d.getBoundingClientRect();return {gap:Math.round(window.innerHeight-r.bottom),dockH:Math.round(r.height),innerH:window.innerHeight};})()`);
  console.log(theme + ' dock-gap:', JSON.stringify(dockGap));
  if (!dockGap || dockGap.gap > 24 || dockGap.gap < 0) failures.push(theme + ': dock gap below bar too big ' + JSON.stringify(dockGap));
  // 3.4.4 الشريط العريض والنص الإرشادي كاملاً بعرض 393
  await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
  await ev(`(()=>{const inp=document.getElementById('searchInput');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await ev(`location.reload(); 1`); await waitReady(20000);
  await ev(`(()=>{const inp=document.getElementById('searchInput');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await sleep(1500);
  const wideDock = await ev(`(()=>{const d=document.querySelector('.app-dock');const r=d.getBoundingClientRect();const tabs=[...document.querySelectorAll('.app-dock-item')].map(b=>Math.round(b.getBoundingClientRect().width));const inp=document.getElementById('searchInput');const cs=getComputedStyle(inp);const ctx=document.createElement('canvas').getContext('2d');ctx.font='0.9rem '+cs.fontFamily;const phW=Math.ceil(ctx.measureText(inp.placeholder).width);const avail=inp.getBoundingClientRect().width-56-parseFloat(cs.paddingRight);return {left:Math.round(r.left),right:Math.round(r.right),vw:innerWidth,gap:Math.round(innerHeight-r.bottom),tabs,phW,avail:Math.round(avail)};})()`);
  console.log(theme + ' wide-dock-344:', JSON.stringify(wideDock));
  if (!wideDock || wideDock.left > 1 || wideDock.right < wideDock.vw - 1 || wideDock.gap > 1 || wideDock.tabs.length !== 5 || Math.max(...wideDock.tabs) - Math.min(...wideDock.tabs) > 2 || wideDock.phW > wideDock.avail) failures.push(theme + ': wide dock or placeholder bad ' + JSON.stringify(wideDock));
  await checkShot(`wide-dock-344-${theme}`);
  // إصلاحات لقطة محمد 20 ديسمبر: عنوان RTL بلا فراغ، رقائق بلا قصّ،
  // بحث RTL، بطاقة مضغوطة، شريط بأسماء — بعرض هاتفه الفعلي 393
  await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
  await ev(`(()=>{localStorage.setItem('searchHistory', JSON.stringify(['Kandidatur','Tolererar','Överser','Optimist'])); location.reload(); return 1})()`);
  await waitReady(20000);
  // recents show on search focus with empty field (2832d77)
  await ev(`(()=>{const inp=document.getElementById('searchInput'); if(inp){inp.focus();inp.dispatchEvent(new FocusEvent('focusin',{bubbles:true}));} return !!inp})()`);
  await sleep(700);
  const designHome = await ev(`(()=>{const vw=innerWidth;const h=document.querySelector('.home-greeting h1');const hr=h?h.getBoundingClientRect():null;const lh=h?parseFloat(getComputedStyle(h).lineHeight):0;const k=document.querySelector('.ds-kicker');const chips=[...document.querySelectorAll('.voice-lang-row button')].map(b=>{const r=b.getBoundingClientRect();return {t:b.textContent.trim(),l:Math.round(r.left),r:Math.round(r.right)};});const row=document.querySelector('.voice-lang-row');const labels=[...document.querySelectorAll('.dock-label')].map(e=>e.textContent.trim());const addBtn=document.querySelector('.app-dock-item[data-tab="add"]');const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>{const x=lum(a),y=lum(b);return +(((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05))).toFixed(2)};const dockEl=document.querySelector('.app-dock');const dockBg=dockEl?getComputedStyle(dockEl).backgroundColor:null;const dockContrasts=[...document.querySelectorAll('.app-dock-item')].map(b=>{const bg=getComputedStyle(b).backgroundColor;const parse=c=>String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);const comp=(fg,bgc)=>{const f=parse(fg),b=parse(bgc);if(f.length<4||f[3]>=1)return fg;const a2=f[3];return 'rgb('+[0,1,2].map(i=>Math.round(f[i]*a2+(b[i]||0)*(1-a2))).join(',')+')'};const eff=(bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')?comp(bg,dockBg):dockBg;const lab=b.querySelector('.dock-label');const ico=b.querySelector('.dock-icon');return {tab:b.getAttribute('data-tab'),label:lab?lab.textContent.trim():null,bg:eff,labelColor:lab?getComputedStyle(lab).color:null,labelContrast:lab?ratio(getComputedStyle(lab).color,eff):null,iconContrast:ico?ratio(getComputedStyle(ico).color,eff):null};});const addIcon=addBtn?addBtn.querySelector('.dock-icon'):null;const addLabel=addBtn?addBtn.querySelector('.dock-label'):null;const study=document.querySelector('[data-testid="home-study-card"]');const lesson=document.querySelector('[data-testid="home-lesson-card"]');const hh=document.querySelector('[data-testid="history-header"]');const hc=document.querySelector('[data-testid="recent-searches"]');const firstChip=hc?hc.querySelector('[data-testid="history-chip"]'):null;const inp=document.getElementById('searchInput');const rf=document.querySelector('[data-testid="voice-read-first"]');return {dockContrasts,vw,hLines:hr&&lh?+(hr.height/lh).toFixed(2):null,hRight:hr?Math.round(hr.right):null,hWidth:hr?Math.round(hr.width):null,kicker:k?k.textContent.trim():null,chips,rowH:row?Math.round(row.getBoundingClientRect().height):null,labels,addBg:addBtn?getComputedStyle(addBtn).backgroundColor:null,addIconColor:addIcon?getComputedStyle(addIcon).color:null,addLabelColor:addLabel?getComputedStyle(addLabel).color:null,addContrast:addBtn&&addIcon?ratio(getComputedStyle(addIcon).color,getComputedStyle(addBtn).backgroundColor):null,studyOrder:study?!study.textContent.includes('STUDERA'):null,lessonOrder:lesson?!lesson.textContent.includes('FORTSÄTT'):null,histH:hh?Math.round(hh.getBoundingClientRect().height):null,histTitle:hh?hh.textContent.trim().slice(0,30):null,firstChipRight:firstChip?Math.round(firstChip.getBoundingClientRect().right):null,placeholder:inp?inp.placeholder:null,readFirst:rf?rf.textContent.trim():null};})()`);
  console.log(theme + ' design-home-393:', JSON.stringify(designHome));
  if (!designHome || designHome.hLines > 2.1 || designHome.hRight < designHome.vw - 28 || designHome.hWidth < designHome.vw - 64) failures.push(theme + ': greeting title wasted/clipped ' + JSON.stringify(designHome));
  if (!designHome.kicker || !designHome.kicker.startsWith('قاموس')) failures.push(theme + ': kicker direction ' + JSON.stringify(designHome.kicker));
  if (designHome.chips.some(c => c.l < 0 || c.r > designHome.vw) || designHome.rowH > 46) failures.push(theme + ': voice chips clipped/wrapped ' + JSON.stringify(designHome.chips) + ' rowH=' + designHome.rowH);
  if (designHome.labels.length !== 5 || !designHome.labels.includes('مفضلتي') || !designHome.labels.includes('بحث')) failures.push(theme + ': dock labels missing ' + JSON.stringify(designHome.labels));
  console.log(theme + ' dock-contrasts:', JSON.stringify(designHome.dockContrasts));
  if (!designHome.dockContrasts || designHome.dockContrasts.length !== 5 || designHome.dockContrasts.some(d => !d.labelContrast || d.labelContrast < 4.5)) failures.push(theme + ': dock contrast below 4.5 ' + JSON.stringify(designHome.dockContrasts));
  if (designHome.studyOrder !== true || designHome.lessonOrder !== true) failures.push(theme + ': study/lesson Arabic-first order ' + JSON.stringify({s:designHome.studyOrder,l:designHome.lessonOrder}));
  if (!designHome.histTitle || !designHome.histTitle.includes('آخر عمليات البحث') || designHome.histH > 34 || designHome.firstChipRight < designHome.vw - 28) failures.push(theme + ': history header/chips RTL ' + JSON.stringify({t:designHome.histTitle,h:designHome.histH,r:designHome.firstChipRight}));
  if (!designHome.placeholder || designHome.placeholder.includes('·') || !designHome.placeholder.startsWith('ابحث')) failures.push(theme + ': placeholder direction ' + JSON.stringify(designHome.placeholder));
  if (designHome.readFirst || designHome.chips.length) failures.push(theme + ': voice350 chips must leave results/home ' + JSON.stringify({readFirst:designHome.readFirst,chips:designHome.chips}));
  const simple = await ev(`(()=>({dir:document.documentElement.dir,flame:document.body.textContent.includes('🔥 0'),trophy:document.body.textContent.includes('🏆 0'),tabs:[...document.querySelectorAll('.app-dock-item')].map(b=>b.getAttribute('data-tab')),counterEmpty:![...document.querySelectorAll('span[role="status"]')].some(e=>/^\\d+ نتيجة$/.test(e.textContent.trim()))}))()`);
  console.log(theme + ' simplification:', JSON.stringify(simple));
  if (simple.dir !== 'rtl' || simple.flame || simple.trophy || simple.tabs.join(',') !== 'search,situations,learn,favorites,settings') failures.push(theme + ': simplification guard ' + JSON.stringify(simple));
  await checkShot(`design-home-393-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'متطابق');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await sleep(2800);
  const designCard = await ev(`(()=>{const vw=innerWidth;const inp=document.getElementById('searchInput');const mic=document.querySelector('[data-testid="voice-search"]');const counter=document.querySelector('[role="status"]');const card=document.querySelector('.smart-card');if(!card)return {vw,noCard:true};const cr=card.getBoundingClientRect();const label=card.querySelector('.type-label');const swe=card.querySelector('.swedish-text')||card.querySelector('.compact-swedish');const ar=card.querySelector('.arabic-text')||card.querySelector('.compact-arabic');const def=card.querySelector('.definition-text');const cs=getComputedStyle(card);const inpR=inp?inp.getBoundingClientRect():null;return {vw,cardLeft:Math.round(cr.left),cardRight:Math.round(cr.right),inputLeft:inpR?Math.round(inpR.left):null,inputRight:inpR?Math.round(inpR.right):null,arWidth:ar?Math.round(ar.getBoundingClientRect().width):null,arLines:ar?+((ar.getBoundingClientRect().height-parseFloat(getComputedStyle(ar).paddingTop))/parseFloat(getComputedStyle(ar).lineHeight)).toFixed(2):null,inputDir:inp?getComputedStyle(inp).direction:null,micRight:mic?Math.round(mic.getBoundingClientRect().right):null,counterText:counter?counter.textContent.trim():null,counterRight:counter?Math.round(counter.getBoundingClientRect().right):null,cardH:Math.round(cr.height),labelH:label?Math.round(label.getBoundingClientRect().height):null,labelText:label?label.textContent.trim():null,arTop:ar?Math.round(ar.getBoundingClientRect().top-cr.top):null,sweTop:swe?Math.round(swe.getBoundingClientRect().top-cr.top):null,defBorderLeft:def?getComputedStyle(def).borderLeftWidth:null,radii:[cs.borderTopLeftRadius,cs.borderTopRightRadius,cs.borderBottomLeftRadius,cs.borderBottomRightRadius]};})()`);
  console.log(theme + ' design-card-393:', JSON.stringify(designCard));
  if (!designCard || designCard.noCard || designCard.labelH > 36 || Math.abs(designCard.arTop - designCard.sweTop) > 64 || designCard.cardH > 250) failures.push(theme + ': result card wasted/broken ' + JSON.stringify(designCard));
  if (designCard.defBorderLeft !== null && designCard.defBorderLeft !== '0px') failures.push(theme + ': definition orphan bracket border ' + JSON.stringify(designCard.defBorderLeft));
  if (new Set(designCard.radii).size !== 1) failures.push(theme + ': card corners inconsistent ' + JSON.stringify(designCard.radii));
  if (designCard.micRight > designCard.inputLeft + (designCard.inputRight - designCard.inputLeft) / 2 || designCard.counterRight > designCard.inputLeft + (designCard.inputRight - designCard.inputLeft) / 2) failures.push(theme + ': search order not RTL ' + JSON.stringify(designCard));
  if (designCard.cardLeft > 24 || Math.abs(designCard.cardRight - designCard.inputRight) > 2) failures.push(theme + ': card edges misaligned with search ' + JSON.stringify({cl:designCard.cardLeft,il:designCard.inputLeft,cr:designCard.cardRight,ir:designCard.inputRight}));
  if (!designCard.arWidth || designCard.arWidth < 110 || designCard.arLines > 2.2) failures.push(theme + ': translation stacked narrow ' + JSON.stringify({w:designCard.arWidth,lines:designCard.arLines}));
  await checkShot(`design-card-393-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await sleep(700);
  await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true });
  await sleep(700);
  const vlang = await ev(`(()=>({chips:document.querySelectorAll('.voice-lang-row,[data-testid="voice-lang-ar"],[data-testid="voice-lang-sv"],[data-testid="voice-read-first"]').length}))()`);
  console.log(theme + ' voice350:', JSON.stringify(vlang));
  if (!vlang || vlang.chips !== 0) failures.push(theme + ': voice350 chips must be absent from results ' + JSON.stringify(vlang));
  // 3.3.8 إضافة: تبويب مواقف خامس، رقائق تصفّي فعلاً وعدّاداتها تعكس النتيجة
  await ev(`(()=>{const b=document.querySelector('.app-dock-item[data-tab="situations"]');b&&b.click();return !!b})()`);
  await sleep(1200);
  const sitTab = await ev(`(()=>{const tabs=[...document.querySelectorAll('.app-dock-item')];const act=document.querySelector('.app-dock-item[data-tab="situations"]');const tiles=[...document.querySelectorAll('.situation-tile')];return {tabs:tabs.map(b=>b.getAttribute('data-tab')),labels:tabs.map(b=>(b.querySelector('.dock-label')||{}).textContent),activeBg:act?getComputedStyle(act).backgroundColor:null,searchBg:getComputedStyle(document.querySelector('.app-dock-item[data-tab="search"]')).backgroundColor,count:(document.querySelector('[data-testid="situations-count"]')||{}).textContent,tiles:tiles.length,tileW:tiles[0]?Math.round(tiles[0].getBoundingClientRect().width):null,vw:innerWidth,searchInput:!!document.getElementById('searchInput')};})()`);
  console.log(theme + ' situations-tab:', JSON.stringify(sitTab));
  if (!sitTab || sitTab.tabs.join(',') !== 'search,situations,learn,favorites,settings' || !sitTab.labels.includes('مواقف') || sitTab.tiles !== 33 || !String(sitTab.count).includes('33') || sitTab.activeBg === sitTab.searchBg) failures.push(theme + ': situations tab bad ' + JSON.stringify(sitTab));
  await checkShot(`situations-tab-${theme}`);
  for (const [cat, n] of [['health',5],['work',9],['daily',16],['travel',3],['all',33]]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-cat-${'${cat}'}"]');b&&b.scrollIntoView();b&&b.click();return !!b})()`.replace('${cat}', cat));
    await sleep(700);
    const catState = await ev(`(()=>({tiles:document.querySelectorAll('.situation-tile').length,count:(document.querySelector('[data-testid="situations-count"]')||{}).textContent,pressed:document.querySelector('[data-testid="situation-cat-${'${cat}'}"]').getAttribute('aria-pressed'),chip:document.querySelector('[data-testid="situation-cat-${'${cat}'}"]').textContent.trim()}))()`.replaceAll('${cat}', cat));
    console.log(theme + ' situations-cat-' + cat + ':', JSON.stringify(catState));
    if (!catState || catState.tiles !== n || !String(catState.count).includes(String(n)) || catState.pressed !== 'true' || !catState.chip.includes(String(n))) failures.push(theme + ': situations category ' + cat + ' bad ' + JSON.stringify(catState));
  }
  await checkShot(`situations-categories-${theme}`);
  // 3.3.9: حارس تباين رقائق تصنيف مواقف مختارة وغير مختارة بالوضعين وعرض 393
  const sitChipContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>+(((Math.max(lum(a),lum(b))+0.05)/(Math.min(lum(a),lum(b))+0.05))).toFixed(2);const chips=[...document.querySelectorAll('[data-testid^="situation-cat-"]')];return {count:chips.length,ratios:chips.map(c=>({id:c.getAttribute('data-testid'),pressed:c.getAttribute('aria-pressed'),ratio:ratio(getComputedStyle(c).color,getComputedStyle(c).backgroundColor)}))};})()`);
  console.log(theme + ' situation-chip-contrast:', JSON.stringify(sitChipContrast));
  if (!sitChipContrast || sitChipContrast.count !== 5 || sitChipContrast.ratios.some(r=>r.ratio<4.5)) failures.push(theme + ': situation chip contrast below 4.5 ' + JSON.stringify(sitChipContrast));
  await checkShot(`situation-chip-contrast-${theme}`);
  // 3.3.8 إضافة: شاشة العبارات الإسلامية من مواقف ومن البحث، بلا تبويب سادس
  await ev(`(()=>{const b=document.querySelector('[data-testid="situations-islamic-entry"]');b&&b.scrollIntoView();b&&b.click();return !!b})()`);
  await sleep(1400);
  const isl = await ev(`(()=>{const scr=document.querySelector('[data-testid="islamic-screen"]');const chips=[...document.querySelectorAll('[data-testid^="islamic-cat-"]')];return {screen:!!scr,count:(document.querySelector('[data-testid="islamic-count"]')||{}).textContent,cards:document.querySelectorAll('[data-testid="islamic-phrase-card"]').length,chips:chips.map(c=>c.textContent.trim()),tabs:document.querySelectorAll('.app-dock-item').length};})()`);
  console.log(theme + ' islamic-screen-from-situations:', JSON.stringify(isl));
  const chipNums = (isl.chips||[]).map(c=>parseInt(c.replace(/[^0-9]/g,''),10));
  if (!isl.screen || isl.cards !== 203 || !String(isl.count).includes('203') || isl.tabs !== 5 || chipNums.length !== 6 || chipNums[0] !== 203 || chipNums.slice(1).reduce((a,b)=>a+b,0) !== 203) failures.push(theme + ': islamic screen bad ' + JSON.stringify(isl));
  await checkShot(`islamic-screen-${theme}`);
  // 3.3.9: حارس تباين رقائق تصنيف العبارات الإسلامية بالوضعين
  const islChipContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>+(((Math.max(lum(a),lum(b))+0.05)/(Math.min(lum(a),lum(b))+0.05))).toFixed(2);const chips=[...document.querySelectorAll('[data-testid^="islamic-cat-"]')];return {count:chips.length,ratios:chips.map(c=>({id:c.getAttribute('data-testid'),pressed:c.getAttribute('aria-pressed'),ratio:ratio(getComputedStyle(c).color,getComputedStyle(c).backgroundColor)}))};})()`);
  console.log(theme + ' islamic-chip-contrast:', JSON.stringify(islChipContrast));
  if (!islChipContrast || islChipContrast.count !== 6 || islChipContrast.ratios.some(r=>r.ratio<4.5)) failures.push(theme + ': islamic chip contrast below 4.5 ' + JSON.stringify(islChipContrast));
  await checkShot(`islamic-chip-contrast-${theme}`);
  // 3.3.9: مفضلة العبارات الإسلامية في مفضلتي وحذفها في مكانها
  await ev(`(()=>{localStorage.setItem('snabba_islamic_favorites',JSON.stringify(['صلاة الاستخارة']));document.querySelector('.app-dock-item[data-tab="favorites"]').click();return 1})()`);
  await sleep(1800);
  const islFav339 = await ev(`(async()=>{const card=document.querySelector('[data-testid="favorites-islamic-card"]');const badge=document.querySelector('[data-testid="favorites-islamic-badge"]');const count=document.querySelector('[data-testid="favorites-list-count"]');if(!card)return {card:false};const before={searches:window.__snabbaSearchCount||0,count:count?count.textContent.trim():null,text:card.textContent.trim().slice(0,220),badge:badge?badge.textContent.trim():null};document.querySelector('[data-testid="favorites-islamic-remove"]').click();await new Promise(r=>setTimeout(r,900));return {before,after:{searches:window.__snabbaSearchCount||0,card:!!document.querySelector('[data-testid="favorites-islamic-card"]'),saved:JSON.parse(localStorage.getItem('snabba_islamic_favorites')||'[]')}};})()`);
  console.log(theme + ' islamic-favorite-in-favorites:', JSON.stringify(islFav339));
  if (!islFav339 || !islFav339.before || !String(islFav339.before.text||'').includes('صلاة الاستخارة') || !String(islFav339.before.badge||'').includes('عبارة إسلامية') || islFav339.after.card || islFav339.after.saved.length !== 0 || islFav339.after.searches !== islFav339.before.searches) failures.push(theme + ': islamic favorite in favorites bad ' + JSON.stringify(islFav339));
  await checkShot(`islamic-favorite-in-favorites-${theme}`);
  await ev(`(()=>{document.querySelector('.app-dock-item[data-tab="situations"]').click();return 1})()`);
  await sleep(1200);
  await ev(`(()=>{const b=document.querySelector('[data-testid="situations-islamic-entry"]');b&&b.scrollIntoView();b&&b.click();return !!b})()`);
  await sleep(1200);
  await ev(`(()=>{const inp=document.querySelector('[data-testid="islamic-search"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'استخارة');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(5000);
  const islSearch = await ev(`(()=>{const cards=[...document.querySelectorAll('[data-testid="islamic-phrase-card"]')];return {cards:cards.length,text:cards.map(c=>c.textContent).join(' | ').slice(0,1200),count:(document.querySelector('[data-testid="islamic-count"]')||{}).textContent};})()`);
  console.log(theme + ' islamic-search-istikhara:', JSON.stringify(islSearch));
  if (!islSearch || islSearch.cards < 3 || !islSearch.text.includes('صلاة الاستخارة') || !islSearch.text.includes('تقريبياً')) failures.push(theme + ': islamic inner search bad ' + JSON.stringify(islSearch));
  const islFavOrig = await ev(`(async()=>{const card=document.querySelector('[data-testid="islamic-phrase-card"]');const star=card.querySelector('[data-testid="islamic-fav-star"]');const before={fav:card.getAttribute('data-favorite'),bg:getComputedStyle(card).backgroundColor,color:getComputedStyle(star).color};star.click();await new Promise(r=>setTimeout(r,700));const after={fav:card.getAttribute('data-favorite'),bg:getComputedStyle(card).backgroundColor,color:getComputedStyle(star).color,badge:!!card.querySelector('[data-testid="islamic-favorite-badge"]')};return {before,after};})()`);
  console.log(theme + ' islamic-favorite-star:', JSON.stringify(islFavOrig));
  if (!islFavOrig || islFavOrig.after.fav === islFavOrig.before.fav || islFavOrig.after.bg === islFavOrig.before.bg || islFavOrig.after.color === islFavOrig.before.color) failures.push(theme + ': islamic favorite star not distinct ' + JSON.stringify(islFavOrig));
  await ev(`(()=>{const inp=document.querySelector('[data-testid="islamic-search"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-testid="islamic-cat-occasions"]').click();return 1})()`);
  await settle(5000);
  const islCat = await ev(`(()=>({cards:document.querySelectorAll('[data-testid="islamic-phrase-card"]').length,count:(document.querySelector('[data-testid="islamic-count"]')||{}).textContent,pressed:document.querySelector('[data-testid="islamic-cat-occasions"]').getAttribute('aria-pressed'),chip:document.querySelector('[data-testid="islamic-cat-occasions"]').textContent.trim(),hasIstikhara:document.body.textContent.includes('صلاة الاستخارة')}))()`);
  console.log(theme + ' islamic-cat-occasions:', JSON.stringify(islCat));
  if (!islCat || islCat.pressed !== 'true' || !String(islCat.count).includes(String(islCat.cards)) || !islCat.chip.includes(String(islCat.cards)) || !islCat.hasIstikhara) failures.push(theme + ': islamic category filter bad ' + JSON.stringify(islCat));
  await checkShot(`islamic-occasions-${theme}`);
  await ev(`(()=>{document.querySelector('.app-dock-item[data-tab="search"]').click();return 1})()`);
  await sleep(1400);
  const islEntry2 = await ev(`(async()=>{const b=document.querySelector('[data-testid="home-islamic-entry"]');if(!b)return {entry:false};b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,1200));return {entry:true,screen:!!document.querySelector('[data-testid="islamic-screen"]')};})()`);
  console.log(theme + ' islamic-entry-from-search:', JSON.stringify(islEntry2));
  if (!islEntry2.entry || !islEntry2.screen) failures.push(theme + ': islamic entry from search bad ' + JSON.stringify(islEntry2));
  await ev(`(()=>{document.querySelector('.app-dock-item[data-tab="situations"]').click();return 1})()`);
  await sleep(1200);
  await ev(`(()=>{const b=document.querySelector('[data-testid="situation-travel"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
  await settle(5000);
  const travelWords = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
  if (!travelWords || travelWords.length !== 12) failures.push(theme + ': situation travel words ' + JSON.stringify(travelWords));
  await checkShot(`situation-travel-${theme}`);
  // 3.2.8: قائمة البنك والبريد 12 كلمة، وكتابة عربية تبدّل لغة الصوت تلقائياً
  await ev(`(()=>{const b=document.querySelector('[data-testid="situation-bank-post"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
  await settle(5000);
  const bankWords = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
  console.log(theme + ' situation-bank-post:', JSON.stringify(bankWords));
  if (!bankWords || bankWords.length !== 12 || !bankWords.some(w=>w.startsWith('bank'))) failures.push(theme + ': bank-post words ' + JSON.stringify(bankWords));
  await checkShot(`situation-bank-post-${theme}`);
  // 3.2.9: قائمة طبيب الأسنان والصيدلية 12 كلمة، ورقاقة قراءة النتيجة الأولى تنطفئ وتشتغل
  await ev(`(()=>{const b=document.querySelector('[data-testid="situation-dentist-pharmacy"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
  await settle(5000);
  const dentWords = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
  console.log(theme + ' situation-dentist-pharmacy:', JSON.stringify(dentWords));
  if (!dentWords || dentWords.length !== 12 || !dentWords.some(w=>w.startsWith('tandläkare'))) failures.push(theme + ': dentist-pharmacy words ' + JSON.stringify(dentWords));
  await checkShot(`situation-dentist-pharmacy-${theme}`);
  // 3.3.0: قائمتا الحلاق/الخياط والمطعم/المقهى 12 كلمة لكل منهما
  for (const [sitId, firstWord] of [['barber-tailor', 'frisör'], ['restaurant-cafe', 'restaurang']]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await settle(5000);
    const words330 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words330));
    if (!words330 || words330.length !== 12 || !words330.some(w=>w.startsWith(firstWord))) failures.push(theme + ': ' + sitId + ' words ' + JSON.stringify(words330));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  // 3.3.1: قائمتا السوق/المتجر والميكانيكي/السيارة 12 كلمة لكل منهما
  for (const [sitId, firstWord] of [['market-shop', 'marknad'], ['mechanic-car', 'bil']]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await settle(5000);
    const words331 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words331));
    if (!words331 || words331.length !== 12 || !words331.some(w=>w.startsWith(firstWord)) || words331.some(w=>w.endsWith('·'))) failures.push(theme + ': ' + sitId + ' words ' + JSON.stringify(words331));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  // 3.3.2: قائمتا الملابس/الألوان والحديقة/الطبيعة 12 كلمة، ومشاركة القائمة كنص
  for (const [sitId, firstWord] of [['clothes-colors', 'kläder'], ['garden-nature', 'trädgård']]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await settle(5000);
    const words332 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words332));
    if (!words332 || words332.length !== 12 || !words332.some(w=>w.startsWith(firstWord)) || words332.some(w=>w.endsWith('·'))) failures.push(theme + ': ' + sitId + ' words ' + JSON.stringify(words332));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  // 3.3.3: قائمتا الطقس/الفصول والمطار/القطار 12 كلمة بترجماتها
  for (const [sitId, firstWord] of [['weather-seasons', 'väder'], ['airport-train', 'flygplats']]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await settle(5000);
    const words333 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words333));
    if (!words333 || words333.length !== 12 || !words333.some(w=>w.startsWith(firstWord)) || words333.some(w=>w.endsWith('·'))) failures.push(theme + ': ' + sitId + ' words ' + JSON.stringify(words333));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  // 3.3.4: قائمتا البيت/العائلة والوقت/التاريخ/الأرقام 12 كلمة بترجماتها
  for (const [sitId, firstWord] of [['home-family', 'hem'], ['time-numbers', 'tid']]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await settle(5000);
    const words334 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words334));
    if (!words334 || words334.length !== 12 || !words334.some(w=>w.startsWith(firstWord)) || words334.some(w=>w.endsWith('·'))) failures.push(theme + ': ' + sitId + ' words ' + JSON.stringify(words334));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  // 3.3.5: كلمة اليوم تُنطق عند فتحها من بطاقتها، وقائمتا الجسم/الصحة والأكل/الشرب وبطاقة صورة القائمة
  await ev(`(()=>{const inp=document.getElementById('searchInput');if(!inp)return 0;const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(5000);
  // 3.3.8: قائمتا المكتب والاجتماعات والرياضة واللياقة 12 كلمة لكل واحدة
  for (const sitId of ['office-meetings','sport-fitness','vet-animals','public-park-trips','library-study','university-exams']) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await sleep(600);
    const words338 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words338));
    if (!words338 || words338.length !== 12 || words338.some(w=>!w.includes('·') || w.trim().endsWith('·'))) failures.push(theme + ': situation ' + sitId + ' words ' + JSON.stringify(words338));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  await ev(`(()=>{const b=document.querySelector('.app-dock-item[data-tab="search"]');b&&b.click();return !!b})()`);
  await sleep(1500);
  // 3.3.8: بطاقتا صورة مفضلة الأسبوع وعبارة إسلامية مختارة
  const shareCards338 = await ev(`(async()=>{const out={};for(const [key,tid] of [['fav','fav-weekly-share-image'],['islamic','islamic-phrase-share-image']]){window.__shared338=null;Object.defineProperty(navigator,'canShare',{configurable:true,value:(o)=>!!(o&&o.files&&o.files.length)});Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__shared338=o;}});const b=document.querySelector('[data-testid="'+tid+'"]');if(!b){out[key]=null;continue;}b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,2000));if(!window.__shared338){b.click();await new Promise(r=>setTimeout(r,2500));}const f=window.__shared338&&window.__shared338.files&&window.__shared338.files[0];out[key]=f?{name:f.name,type:f.type,size:f.size,lines:String(window.__shared338.text||'').split(String.fromCharCode(10)).length,text:String(window.__shared338.text||'')}:null;}return out;})()`);
  console.log(theme + ' share-cards-338:', JSON.stringify(shareCards338));
  if (!shareCards338 || !shareCards338.islamic || shareCards338.islamic.type !== 'image/png' || shareCards338.islamic.size < 1000) failures.push(theme + ': islamic share card bad ' + JSON.stringify(shareCards338));
  if (!shareCards338 || !shareCards338.fav || shareCards338.fav.type !== 'image/png' || shareCards338.fav.size < 1000 || shareCards338.fav.lines < 4 || !String(shareCards338.fav.text||'').includes('التصنيف:')) failures.push(theme + ': fav weekly share card bad ' + JSON.stringify(shareCards338));
  await checkShot(`share-cards-338-${theme}`);
  const dailySpoken = await ev(`(async()=>{window.__spoken=[];Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak:(u)=>{window.__spoken.push(u&&u.text);if(u&&u.onend)setTimeout(()=>u.onend(),10);},cancel:()=>{},getVoices:()=>[],speaking:false,pending:false,paused:false,resume:()=>{},pause:()=>{},addEventListener:()=>{},removeEventListener:()=>{}}});const b=document.querySelector('[data-testid="daily-word"]');if(!b)return null;const label=b.getAttribute('aria-label');b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,4200));const inp=document.getElementById('searchInput');return {label,spoken:window.__spoken,search:inp?inp.value:null,example:b.getAttribute('data-example-sv')||''};})()`);
  console.log(theme + ' daily-word-spoken:', JSON.stringify(dailySpoken));
  if (!dailySpoken || !dailySpoken.search || !dailySpoken.spoken.some(x=>String(x).replace(/[.\s]+$/,'')===dailySpoken.search)) failures.push(theme + ': daily word not spoken on open ' + JSON.stringify(dailySpoken));
  if (!dailySpoken || dailySpoken.spoken.length < 2 || !/[\u0600-\u06FF]/.test(dailySpoken.spoken[1] || '')) failures.push(theme + ': daily word Arabic not spoken after Swedish ' + JSON.stringify(dailySpoken));
  if (dailySpoken && dailySpoken.example && !dailySpoken.spoken.some(x=>String(x).trim().replace(/\s+/g,' ').replace(/[\s.]+$/,'')===dailySpoken.example.trim().replace(/\s+/g,' ').replace(/[\s.]+$/,''))) failures.push(theme + ': daily word example not spoken after translation ' + JSON.stringify(dailySpoken));
  await checkShot(`daily-word-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(5000);
  // 3.3.6: بطاقة صورة لكلمة اليوم تُشارك من بطاقتها
  const dailyImg = await ev(`(async()=>{window.__dailyImg=null;Object.defineProperty(navigator,'canShare',{configurable:true,value:(o)=>!!(o&&o.files&&o.files.length)});Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__dailyImg=o;}});const b=document.querySelector('[data-testid="daily-word-share-image"]');if(!b)return null;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,2500));if(!window.__dailyImg){b.click();await new Promise(r=>setTimeout(r,2500));}const f=window.__dailyImg&&window.__dailyImg.files&&window.__dailyImg.files[0];return f?{name:f.name,type:f.type,size:f.size,text:window.__dailyImg.text}:null;})()`);
  console.log(theme + ' daily-word-share-image:', JSON.stringify(dailyImg && {name:dailyImg.name,type:dailyImg.type,size:dailyImg.size,head:dailyImg.text.split(String.fromCharCode(10)).slice(0,2)}));
  if (!dailyImg || dailyImg.type !== 'image/png' || dailyImg.size < 1000 || !dailyImg.text.includes('كلمة اليوم')) failures.push(theme + ': daily word share image bad ' + JSON.stringify(dailyImg));
  await checkShot(`daily-word-share-image-${theme}`);
  const homeGoogleAi357 = await ev(`(async()=>{const b=document.querySelector('[data-testid="home-google-ai-open"]');if(!b)return{btn:false};const r=b.getBoundingClientRect();const clip=b.scrollWidth>b.clientWidth+2;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,600));const scr=!!document.querySelector('[data-testid="google-ai-screen"]');const term=document.querySelector('[data-testid="google-ai-term"]');const close=document.querySelector('[data-testid="google-ai-close"]');if(close)close.click();await new Promise(r=>setTimeout(r,400));return{btn:true,w:Math.round(r.width),clip,screen:scr,term:!!term,closed:!document.querySelector('[data-testid="google-ai-screen"]')};})()`);
  console.log(theme + ' homeGoogleAi357:', JSON.stringify(homeGoogleAi357));
  if (!homeGoogleAi357 || !homeGoogleAi357.btn || homeGoogleAi357.clip || !homeGoogleAi357.screen || !homeGoogleAi357.term || !homeGoogleAi357.closed) failures.push(theme + ': homeGoogleAi357 bad ' + JSON.stringify(homeGoogleAi357));
  await checkShot(`homeGoogleAi357-${theme}`);
  // 3.3.7: بطاقة صورة أسبوعية بكلمات الأسبوع السبع تُشارك مرة واحدة
  const weeklyImg = await ev(`(async()=>{window.__weeklyImg=null;Object.defineProperty(navigator,'canShare',{configurable:true,value:(o)=>!!(o&&o.files&&o.files.length)});Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__weeklyImg=o;}});const b=document.querySelector('[data-testid="weekly-words-share-image"]');if(!b)return null;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,2500));if(!window.__weeklyImg){b.click();await new Promise(r=>setTimeout(r,2500));}const f=window.__weeklyImg&&window.__weeklyImg.files&&window.__weeklyImg.files[0];return f?{name:f.name,type:f.type,size:f.size,text:window.__weeklyImg.text}:null;})()`);
  console.log(theme + ' weekly-words-share-image:', JSON.stringify(weeklyImg && {name:weeklyImg.name,type:weeklyImg.type,size:weeklyImg.size,lines:weeklyImg.text.split(String.fromCharCode(10))}));
  if (!weeklyImg || weeklyImg.type !== 'image/png' || weeklyImg.size < 1000 || !weeklyImg.text.includes('كلمات الأسبوع') || weeklyImg.text.split(String.fromCharCode(10)).length !== 9) failures.push(theme + ': weekly words share image bad ' + JSON.stringify(weeklyImg));
  await checkShot(`weekly-words-share-image-${theme}`);
  await ev(`(()=>{document.querySelector('.app-dock-item[data-tab="situations"]').click();return 1})()`);
  await sleep(1200);
  for (const [sitId, firstWord] of [['garden-play-children', 'lekplats'], ['barber-care', 'frisör']]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await settle(5000);
    const words337 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words337));
    if (!words337 || words337.length !== 12 || !words337.some(w=>w.startsWith(firstWord)) || words337.some(w=>w.endsWith('·'))) failures.push(theme + ': ' + sitId + ' words ' + JSON.stringify(words337));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  for (const [sitId, firstWord] of [['body-health', 'kropp'], ['food-drink', 'mat'], ['winter-clothes-body', 'vinter'], ['daily-transport', 'buss']]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="situation-${sitId}"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
    await settle(5000);
    const words335 = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
    console.log(theme + ' situation-' + sitId + ':', JSON.stringify(words335));
    if (!words335 || words335.length !== 12 || !words335.some(w=>w.startsWith(firstWord)) || words335.some(w=>w.endsWith('·'))) failures.push(theme + ': ' + sitId + ' words ' + JSON.stringify(words335));
    await checkShot(`situation-${sitId}-${theme}`);
  }
  const sharedListImg = await ev(`(async()=>{window.__sharedListImg=null;Object.defineProperty(navigator,'canShare',{configurable:true,value:(o)=>!!(o&&o.files&&o.files.length)});Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__sharedListImg=o;}});const b=document.querySelector('[data-testid="situation-share-image-daily-transport"]');if(!b)return null;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,2500));if(!window.__sharedListImg){b.click();await new Promise(r=>setTimeout(r,2500));}const f=window.__sharedListImg&&window.__sharedListImg.files&&window.__sharedListImg.files[0];return f?{name:f.name,type:f.type,size:f.size,text:window.__sharedListImg.text}:null;})()`);
  console.log(theme + ' situation-share-image:', JSON.stringify(sharedListImg && {name:sharedListImg.name,type:sharedListImg.type,size:sharedListImg.size,head:sharedListImg.text.split(String.fromCharCode(10)).slice(0,2)}));
  if (!sharedListImg || sharedListImg.type !== 'image/png' || sharedListImg.size < 1000 || !sharedListImg.text.includes('Vardagstransport') || !sharedListImg.text.includes('التصنيف: يومي') || sharedListImg.text.split(String.fromCharCode(10)).length !== 15) failures.push(theme + ': situation share image bad ' + JSON.stringify(sharedListImg));
  await checkShot(`situation-share-image-${theme}`);
  await ev(`(()=>{const b=document.querySelector('[data-testid="situation-time-numbers"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
  await settle(5000);
  const sharedText = await ev(`(async()=>{window.__shared=null;Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__shared=o;}});const b=document.querySelector('[data-testid="situation-share-time-numbers"]');if(!b)return null;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,600));return window.__shared?window.__shared.text:null;})()`);
  console.log(theme + ' situation-share:', JSON.stringify(sharedText && sharedText.split(String.fromCharCode(10)).slice(0,3)));
  if (!sharedText || !sharedText.includes('Tid, datum och nummer') || !sharedText.includes('tid ·') || sharedText.split(String.fromCharCode(10)).length !== 14) failures.push(theme + ': situation share text bad ' + JSON.stringify(sharedText));
  await checkShot(`situation-share-${theme}`);
  await ev(`(()=>{document.querySelector('.app-dock-item[data-tab="search"]').click();return 1})()`);
  await sleep(1200);
  // 3.3.1: البحث الصوتي يعرض ما سمعه ويُصحَّح بضغطة (تعرف صوتي محاكى)
  await ev(`(()=>{window.SpeechRecognition=class{start(){const self=this;setTimeout(()=>{const r=[{transcript:'hus',confidence:0.87},{transcript:'husbil',confidence:0.4}];r.isFinal=true;self.onresult&&self.onresult({results:[r]});},150);}stop(){}};const inp=document.querySelector('input[type="text"]');inp&&inp.scrollIntoView();const mic=document.querySelector('[data-testid="voice-search"]');mic&&mic.click();return !!mic})()`);
  await sleep(1800);
  const heard = await ev(`(()=>{const c=document.querySelector('[data-testid="voice-heard"]');return c?c.textContent.trim():null;})()`);
  console.log(theme + ' voice-heard:', JSON.stringify(heard));
  if (!heard || !heard.includes('hus') || !heard.includes('سمعت')) failures.push(theme + ': voice heard chip missing ' + JSON.stringify(heard));
  const heardTr = await ev(`(()=>{const c=document.querySelector('[data-testid="voice-heard-translation"]');return c?c.textContent.trim():null;})()`);
  console.log(theme + ' voice-heard-translation:', JSON.stringify(heardTr));
  if (!heardTr || !heardTr.includes('بيت')) failures.push(theme + ': voice heard translation missing ' + JSON.stringify(heardTr));
  const voiceConf = await ev(`(()=>{const c=document.querySelector('[data-testid="voice-confidence"]');return c?c.textContent.trim():null;})()`);
  console.log(theme + ' voice-confidence:', JSON.stringify(voiceConf));
  if (!voiceConf || !voiceConf.includes('87%')) failures.push(theme + ': voice confidence missing ' + JSON.stringify(voiceConf));
  await checkShot(`voice-heard-${theme}`);
  // 3.3.2: بدائل ما سُمع رقائق قابلة للضغط، والضغط يبحث بالبديل
  const alts = await ev(`[...document.querySelectorAll('[data-testid="voice-alternative"]')].map(b=>b.textContent.trim())`);
  console.log(theme + ' voice-alternatives:', JSON.stringify(alts));
  if (!alts || alts.length !== 2 || !alts[0].startsWith('hus') || !alts[1].startsWith('husbil') || !alts[0].includes('بيت') || !alts[1].includes('بيت متنقل')) failures.push(theme + ': voice alternatives with Arabic missing ' + JSON.stringify(alts));
  await checkShot(`voice-alternatives-${theme}`);
  // 3.3.4: ضغط مطوّل على البديل ينطقه ولا يختاره، والضغطة التالية تختاره
  await ev(`(()=>{const bs=[...document.querySelectorAll('[data-testid="voice-alternative"]')];const b=bs.find(x=>x.textContent.trim().startsWith('husbil'));b&&b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));return !!b})()`);
  await settle(5000);
  const altLong = await ev(`(()=>{const bs=[...document.querySelectorAll('[data-testid="voice-alternative"]')];const b=bs.find(x=>x.textContent.trim().startsWith('husbil'));if(b){b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));b.click();}const inp=document.getElementById('searchInput');return inp?inp.value:null;})()`);
  console.log(theme + ' voice-alternative-longpress:', JSON.stringify(altLong));
  if (altLong !== 'hus') failures.push(theme + ': voice alternative long-press selected instead of speaking ' + JSON.stringify(altLong));
  await checkShot(`voice-alternative-longpress-${theme}`);
  await ev(`(()=>{const bs=[...document.querySelectorAll('[data-testid="voice-alternative"]')];const b=bs.find(x=>x.textContent.trim().startsWith('husbil'));b&&b.click();return !!b})()`);
  await settle(5000);
  const altClicked = await ev(`(()=>{const inp=document.getElementById('searchInput');return inp?inp.value:null;})()`);
  console.log(theme + ' voice-alternative-click:', JSON.stringify(altClicked));
  if (altClicked !== 'husbil') failures.push(theme + ': voice alternative click failed ' + JSON.stringify(altClicked));
  const corrected = await ev(`(()=>{const b=document.querySelector('[data-testid="voice-heard-correct"]');if(!b)return null;b.click();const inp=document.getElementById('searchInput');return {focused:document.activeElement===inp,value:inp?inp.value:null,sel:inp?inp.selectionEnd-inp.selectionStart:null};})()`);
  console.log(theme + ' voice-heard-correct:', JSON.stringify(corrected));
  if (!corrected || !corrected.focused || corrected.value !== 'husbil' || corrected.sel !== 6) failures.push(theme + ': voice heard correct failed ' + JSON.stringify(corrected));
  await ev(`(()=>{const d=document.querySelector('[data-testid="voice-heard-dismiss"]');d&&d.click();const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(5000);
  // 3.3.6: نتائج مضغوطة نحو 70px، 6 ظاهرة على الأقل، بلا تغطية عداد ولا قصّ تسمية
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'مهام');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const compact = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const vh=innerHeight;const visible=rows.filter(r=>{const b=r.getBoundingClientRect();return b.bottom>0&&b.top<vh;});const mic=document.querySelector('[data-testid="voice-search"]');const counter=[...document.querySelectorAll('span[role="status"]')].find(e=>e.textContent.includes('نتيجة')&&e.textContent.length<20);const mr=mic?mic.getBoundingClientRect():null;const cr=counter?counter.getBoundingClientRect():null;const overlap=(mr&&cr)?Math.max(0,Math.min(mr.right,cr.right)-Math.max(mr.left,cr.left)):null;const label=document.querySelector('.voice-lang-label');return {rows:rows.length,visible:visible.length,heights:rows.slice(0,8).map(r=>Math.round(r.getBoundingClientRect().height)),mic:mr?{l:Math.round(mr.left),r:Math.round(mr.right)}:null,counter:cr?{l:Math.round(cr.left),r:Math.round(cr.right),t:counter.textContent.trim()}:null,overlap,label:label?{t:label.textContent.trim(),sw:label.scrollWidth,cw:label.clientWidth}:null,vh};})()`);
  console.log(theme + ' compact-results:', JSON.stringify(compact));
  if (!compact || compact.visible < 8 || compact.heights.some(h => h < 51 || h > 52)) failures.push(theme + ': compact rows not two-line/6 visible ' + JSON.stringify(compact));
  if (!compact || compact.overlap !== 0) failures.push(theme + ': mic covers counter ' + JSON.stringify(compact));
  if (!compact || compact.label) failures.push(theme + ': voice label clipped ' + JSON.stringify(compact && compact.label));
  const oneLine = await ev(`(()=>{const row=document.querySelector('[data-testid="result-row-compact"]');const sort=document.querySelector('[data-testid="sort-button"]');const share=document.querySelector('[data-testid="results-share-image"]');const inp=document.getElementById('searchInput');const counter=document.querySelector('[data-testid="result-counter"]');if(!row)return null;const swe=row.querySelector('.compact-swedish');const ar=row.querySelector('.compact-arabic');const dot=row.querySelector('.compact-type-dot');const btns=row.querySelectorAll('.compact-btn');const R=e=>e?e.getBoundingClientRect():null;return {h:Math.round(R(row).height),sweTop:Math.round(R(swe).top),arTop:Math.round(R(ar).top),dot:!!dot,btns:btns.length,btnH:[...btns].map(b=>Math.round(R(b).height)),sortW:sort?Math.round(R(sort).width):null,shareW:share?Math.round(R(share).width):null,sortTop:sort?Math.round(R(sort).top):null,shareTop:share?Math.round(R(share).top):null,inputPadL:inp?parseFloat(getComputedStyle(inp).paddingLeft):null,counterR:counter?Math.round(R(counter).right):null,inputL:inp?Math.round(R(inp).left):null};})()`);
  console.log(theme + ' compact-one-line-343:', JSON.stringify(oneLine));
  if (!oneLine || oneLine.h !== 52 || Math.abs(oneLine.arTop - oneLine.sweTop) > 8 || !oneLine.dot || oneLine.btns !== 1 || oneLine.btnH.some(h => h !== 22) || Math.abs(oneLine.sortW - oneLine.shareW) > 2 || oneLine.sortTop !== oneLine.shareTop || !(oneLine.inputPadL >= 120)) failures.push(theme + ': compact two-line 348 bad ' + JSON.stringify(oneLine));
  const badges345 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const tb=rows.map(r=>r.querySelector('[data-testid="type-badge"]')).filter(Boolean);const gb=rows.map(r=>r.querySelector('[data-testid="gender-badge"]')).filter(Boolean);const rb=rows.map(r=>r.querySelector('[data-testid="root-badge"]')).filter(Boolean);const fit=b=>b.scrollWidth<=b.clientWidth+1;const oneLineB=b=>{const cs=getComputedStyle(b);return cs.whiteSpace==='nowrap'&&b.getBoundingClientRect().height<=30;};return {typeBadges:tb.length,genderBadges:gb.length,typeFit:tb.slice(0,8).every(fit),typeOneLine:tb.slice(0,8).every(oneLineB),typeTexts:tb.slice(0,3).map(b=>b.textContent.trim()),rootBadges:rb.length,rootFit:rb.slice(0,8).every(fit),rootTexts:rb.slice(0,3).map(b=>b.textContent.trim()),rootW:rb.slice(0,8).map(b=>Math.round(b.getBoundingClientRect().width)),rootTopDiff:rb.slice(0,8).map(b=>{const tx=b.parentElement.querySelector('.compact-arabic-text');return tx?Math.abs(Math.round(b.getBoundingClientRect().top-tx.getBoundingClientRect().top)):99;})};})()`);
  console.log(theme + ' type-badge-345 root-badge-345:', JSON.stringify(badges345));
  if (!badges345 || badges345.typeBadges !== 0 || badges345.genderBadges !== 0 || badges345.rootBadges !== 0) failures.push(theme + ': type-badge-345 wraps or clips ' + JSON.stringify(badges345));
  if (!badges345 || badges345.rootBadges !== 0) failures.push(theme + ': root-badge must be absent from rows 350 ' + JSON.stringify(badges345));
  const sky346 = await ev(`(()=>{const lab=document.querySelector('[data-testid="search-fields-label"]');const dock=document.querySelector('.app-dock');const item=document.querySelector('.app-dock-item');const both=[...document.querySelectorAll('[data-testid="result-row-compact"]')].find(r=>r.querySelector('[data-testid="type-badge"]')&&r.querySelector('[data-testid="root-badge"]'));const lum=c=>{const m=c.match(/[0-9.]+/g).map(Number);const f=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);};const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);};return {label:lab?{t:lab.textContent.trim(),sw:lab.scrollWidth,cw:lab.clientWidth,h:Math.round(lab.getBoundingClientRect().height)}:null,bodyBg:getComputedStyle(document.body).backgroundColor,dockBg:dock?getComputedStyle(dock).backgroundColor:null,dockInk:item?getComputedStyle(item).color:null,dockContrast:(dock&&item)?Math.round(cr(getComputedStyle(item).color,getComputedStyle(dock).backgroundColor)*100)/100:null,bothFont:both?parseFloat(getComputedStyle(both.querySelector('.compact-swedish')).fontSize):null,version:(document.querySelector('[data-testid="app-version"]')||{}).textContent||null};})()`);
  console.log(theme + ' sky346:', JSON.stringify(sky346));
  if (!sky346 || (sky346.label && (sky346.label.sw > sky346.label.cw + 1 || sky346.label.h > 22))) failures.push(theme + ': sky346 fields label wraps ' + JSON.stringify(sky346));
  if (!sky346 || !(sky346.dockContrast >= 4.5)) failures.push(theme + ': sky346 dock contrast ' + JSON.stringify(sky346));
  if (theme === 'light' && (!sky346 || sky346.bodyBg !== 'rgb(238, 246, 251)' || sky346.dockBg !== 'rgba(13, 77, 115, 0.97)')) failures.push(theme + ': sky346 palette not applied ' + JSON.stringify(sky346));
  if (theme === 'dark' && (!sky346 || sky346.bodyBg !== 'rgb(8, 28, 44)' || sky346.dockBg !== 'rgba(6, 20, 31, 0.97)')) failures.push(theme + ': sky346 dark palette not applied ' + JSON.stringify(sky346));
  if (!sky346 || sky346.version !== EXPECTED_VERSION) failures.push(theme + ': sky346 version ' + JSON.stringify(sky346) + ' expected ' + EXPECTED_VERSION);
  const accent347 = await ev(`(()=>{const cap=document.querySelector('[data-testid="brand-capsule"]');const acc=cap?cap.dataset.accentColor:null;const lum=h=>{const m=h.match(/[0-9a-f]{2}/gi).map(x=>parseInt(x,16)/255);const f=v=>v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);};const bg=themeBg=>themeBg;const bgHex=document.documentElement.getAttribute('data-theme')==='dark'?'#0e2c42':'#eef6fb';const cr=acc?(()=>{const x=lum(acc),y=lum(bgHex);return Math.round(((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05))*100)/100;})():null;return {accent:acc,contrast:cr,theme:document.documentElement.getAttribute('data-theme')};})()`);
  console.log(theme + ' accent347:', JSON.stringify(accent347));
  if (!accent347 || accent347.accent !== (theme === 'dark' ? '#38b6e3' : '#156f9f') || !(accent347.contrast >= 4.5)) failures.push(theme + ': accent347 not theme default/contrast ' + JSON.stringify(accent347));
  // 3.4.8: السويدية كاملة، لا تداخل شارة/ترجمة، شرح الألوان يطابق الشارات
  const rows348 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')].slice(0,10);const inter=(a,b)=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return Math.max(0,Math.min(x.right,y.right)-Math.max(x.left,y.left))*Math.max(0,Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top));};let clipped=0,overlaps=0;const sample=[];for(const r of rows){const swe=r.querySelector('.compact-swedish'),tb=r.querySelector('[data-testid="type-badge"]'),ar=r.querySelector('.compact-arabic-text');const arEl=r.querySelector('.compact-arabic-text');if((swe&&swe.scrollWidth>swe.clientWidth+2)||(arEl&&arEl.scrollHeight>arEl.clientHeight+2))clipped++;if(tb&&ar&&inter(tb,ar)>2)overlaps++;if(sample.length<3)sample.push({swe:swe?swe.textContent.trim():null,sw:swe?swe.scrollWidth:null,cw:swe?swe.clientWidth:null});}const leg=id=>{const e=document.querySelector('[data-testid="'+id+'"]');return e?getComputedStyle(e).backgroundColor:null;};return {rows:rows.length,clipped,overlaps,sample,legend:{verb:leg('legend-verb'),noun:leg('legend-noun'),ett:leg('legend-ett'),adj:leg('legend-adjective'),adv:leg('legend-adverb')}};})()`);
  console.log(theme + ' rows348:', JSON.stringify(rows348));
  if (!rows348 || rows348.clipped || rows348.overlaps) failures.push(theme + ': rows348 clipped/overlap ' + JSON.stringify(rows348));
  if (!rows348 || rows348.legend.verb !== 'rgb(220, 38, 38)' || rows348.legend.noun !== 'rgb(13, 148, 136)' || rows348.legend.ett !== 'rgb(22, 163, 74)' || rows348.legend.adj !== 'rgb(59, 130, 246)' || rows348.legend.adv !== 'rgb(14, 165, 233)') failures.push(theme + ': legend348 colors mismatch ' + JSON.stringify(rows348 && rows348.legend));
  await checkShot(`compact-results-${theme}`);
  // 3.3.7: تمييز المفضلة بثلاث علامات بالنمط المحسوب لا DOM وحده
  await ev(`(()=>{const row=document.querySelector('[data-testid="result-row-compact"]');const star=row?row.querySelector('[data-testid="fav-star"]'):null;if(star&&row.dataset.favorite!=='1')star.click();return !!star})()`);
  await settle(5000);
  const favMark = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const fav=rows.find(r=>r.dataset.favorite==='1');const non=rows.find(r=>r.dataset.favorite==='0');const cs=e=>e?getComputedStyle(e).backgroundColor:null;const star=e=>{const svg=e?e.querySelector('[data-testid="fav-star"] svg'):null;return svg?{fill:svg.getAttribute('fill'),stroke:svg.getAttribute('stroke')}:null;};return {favBg:cs(fav),nonBg:cs(non),favStar:star(fav),nonStar:star(non),badge:fav?!!fav.querySelector('[data-testid="favorite-badge"]'):false,nonBadge:non?!!non.querySelector('[data-testid="favorite-badge"]'):null};})()`);
  console.log(theme + ' favorite-mark:', JSON.stringify(favMark));
  if (!favMark || favMark.badge || favMark.nonBadge || favMark.favBg === favMark.nonBg || !favMark.favStar || favMark.favStar.fill === 'none' || !favMark.nonStar || favMark.nonStar.fill !== 'none') failures.push(theme + ': favorite distinction bad ' + JSON.stringify(favMark));
  const favTab348 = await ev(`(()=>{const fav=[...document.querySelectorAll('[data-testid="result-row-compact"]')].find(r=>r.dataset.favorite==='1');return fav?{tabs:document.querySelectorAll('[data-testid="result-row-compact"] [data-testid="favorite-badge"]').length,starFill:fav.querySelector('[data-testid="fav-star"] svg').getAttribute('fill')}:null;})()`);
  console.log(theme + ' fav-tab350:', JSON.stringify(favTab348));
  if (!favTab348 || favTab348.tabs !== 0 || !favTab348.starFill || favTab348.starFill === 'none') failures.push(theme + ': fav tab must be absent, gold star stays ' + JSON.stringify(favTab348));
  // 3.4.8: Stark أولاً حتى مع ترتيب العربية، وبطاقة العبارة مضغوطة
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Stark');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  await ev(`(()=>{const b=document.querySelector('[data-testid="sort-button"]');b&&b.click();return !!b})()`);
  await sleep(500);
  await ev(`(()=>{const b=document.querySelector('[data-testid="sort-option-arabic"]');b&&b.click();return !!b})()`);
  await settle(5000);
  const stark348 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const cards=[...document.querySelectorAll('[data-testid="dialect-card"]')];const swe=rows[0]?rows[0].querySelector('.compact-swedish'):null;return {first:swe?swe.textContent.trim():null,rows:rows.length,cardH:cards.map(c=>Math.round(c.getBoundingClientRect().height)),sort:localStorage.getItem('snabba_sort_mode')};})()`);
  console.log(theme + ' stark348:', JSON.stringify(stark348));
  if (!stark348 || stark348.first !== 'Stark' || stark348.sort !== 'arabic' || stark348.cardH.some(h=>h>72)) failures.push(theme + ': stark348 exact-first/dialect compact bad ' + JSON.stringify(stark348));
  await checkShot(`stark348-${theme}`);
  // 3.4.8: مهارة أول نتيجة بمطابقة عربية حرفية داخل الترجمة، والسويدية كاملة
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'مهارة');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const mahara348 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const swe=rows[0]?rows[0].querySelector('.compact-swedish'):null;const ar=rows[0]?rows[0].querySelector('.compact-arabic-text'):null;const clipped=rows.slice(0,10).filter(r=>{const s=r.querySelector('.compact-swedish');return s&&s.getBoundingClientRect().height>26;}).length;return {firstSwe:swe?swe.textContent.trim():null,firstAr:ar?ar.textContent.trim():null,rows:rows.length,clipped};})()`);
  console.log(theme + ' mahara348:', JSON.stringify(mahara348));
  if (!mahara348 || !String(mahara348.firstAr||'').split(/[^\u0621-\u064A]+/).includes('مهارة') || mahara348.clipped) failures.push(theme + ': mahara348 exact-arabic-first bad ' + JSON.stringify(mahara348));
  await checkShot(`mahara348-${theme}`);
  // 3.4.9: شارة مطابقة حرفية على المثبتة أولاً، وحارس ترجمة عربية طويلة
  const exact349 = await ev(`(()=>{const row=document.querySelector('[data-testid="result-row-compact"]');const b=row?row.querySelector('[data-testid="exact-badge"]'):null;if(!b)return {badge:false};const cs=getComputedStyle(b);const lum=c=>{const m=c.match(/[0-9.]+/g).map(Number);const f=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2]);};const x=lum(cs.color),y=lum(cs.backgroundColor);return {badge:true,text:b.textContent.trim(),fit:b.scrollWidth<=b.clientWidth+1,contrast:Math.round(((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05))*100)/100};})()`);
  console.log(theme + ' exact349:', JSON.stringify(exact349));
  if (!exact349 || exact349.badge) failures.push(theme + ': exact badge must be absent, pinning stays ' + JSON.stringify(exact349));
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'مهار');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const long349 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const inter=(a,b)=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return Math.max(0,Math.min(x.right,y.right)-Math.max(x.left,y.left))*Math.max(0,Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top));};const row=rows.find(r=>{const ar=r.querySelector('.compact-arabic-text');return ar&&ar.textContent.includes('القصور الوظيفي');})||rows[0];if(!row)return null;const ar=row.querySelector('.compact-arabic-text'),swe=row.querySelector('.compact-swedish'),tb=row.querySelector('[data-testid="type-badge"]');return {ar:ar?ar.textContent.trim():null,swe:swe?swe.textContent.trim():null,rowH:Math.round(row.getBoundingClientRect().height),arH:ar?Math.round(ar.getBoundingClientRect().height):null,arFit:ar?ar.getBoundingClientRect().height<=56&&ar.scrollWidth<=ar.clientWidth+1:false,sweFit:swe?swe.getBoundingClientRect().height<=42&&swe.scrollWidth<=swe.clientWidth+2:false,arFont:ar?parseFloat(getComputedStyle(ar).fontSize):null,overlap:(tb&&ar)?inter(tb,ar):0,rows:rows.length};})()`);
  console.log(theme + ' long349:', JSON.stringify(long349));
  if (!long349 || !String(long349.ar||'').includes('القصور الوظيفي') || !long349.arFit || !long349.sweFit || long349.overlap > 2 || long349.rowH > 118) failures.push(theme + ': long349 long arabic bad ' + JSON.stringify(long349));
  await checkShot(`long349-${theme}`);

  await ev(`(()=>{const b=document.querySelector('[data-testid="sort-button"]');b&&b.click();return !!b})()`);
  await sleep(500);
  await ev(`(()=>{const b=document.querySelector('[data-testid="sort-option-relevance"]');b&&b.click();return !!b})()`);
  // 3.5.0: لا شارة مطابقة ولا معانٍ ولا رقاقة en/ett ولا حروف جذر في الصفوف، والأداة قبل الاسم
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'مهارة');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const exact350 = await ev(`(()=>({badges:document.querySelectorAll('[data-testid="exact-badge"]').length,rows:document.querySelectorAll('[data-testid="result-row-compact"]').length,sort:localStorage.getItem('snabba_sort_mode')}))()`);
  console.log(theme + ' exact350:', JSON.stringify(exact350));
  if (!exact350 || exact350.badges !== 0 || exact350.rows < 1 || (exact350.sort && exact350.sort !== 'relevance')) failures.push(theme + ': exact350 badge must be absent ' + JSON.stringify(exact350));
  await checkShot(`exact350-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Modell');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const density350 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const r=rows[0];if(!r)return null;const cr=r.getBoundingClientRect(),swe=r.querySelector('.compact-swedish').getBoundingClientRect(),dot=r.querySelector('.compact-type-dot').getBoundingClientRect(),ar=r.querySelector('.compact-arabic-text').getBoundingClientRect(),btns=[...r.querySelectorAll('.compact-btn')].map(b=>b.getBoundingClientRect());const papier=rows.filter(x=>x.querySelector('.compact-swedish').textContent.trim().toLowerCase().includes('papier'));return {rows:rows.length,h:Math.round(cr.height),sweLeftGap:Math.round(dot.left-cr.left),dotBeside:Math.round(swe.left-dot.right),sweH:Math.round(swe.height),arH:Math.round(ar.height),typeBadges:document.querySelectorAll('[data-testid="type-badge"]').length,genderBadges:document.querySelectorAll('[data-testid="gender-badge"]').length,meaningsBadges:document.querySelectorAll('[data-testid="result-row-compact"] [data-testid="meanings-badge"]').length,rootBadges:document.querySelectorAll('[data-testid="result-row-compact"] [data-testid="root-badge"]').length,articlePrefix:/^(en|ett) /.test(r.querySelector('.compact-swedish').textContent.trim()),firstSwe:r.querySelector('.compact-swedish').textContent.trim(),dotTitle:r.querySelector('.compact-type-dot').title||null,btnsStacked:btns.length===2&&Math.abs(btns[0].left-btns[1].left)<=2&&btns[1].top>btns[0].top,btnW:btns.map(b=>Math.round(b.width)),papier:papier.length,speaker:document.querySelectorAll('[data-testid="result-row-compact"] .compact-btn:not(.fav-star)').length,sortH:Math.round(document.querySelector('[data-testid="sort-button"]').getBoundingClientRect().height),shareH:Math.round(document.querySelector('[data-testid="results-share-image"]').getBoundingClientRect().height),heights:rows.slice(0,8).map(x=>Math.round(x.getBoundingClientRect().height))};})()`);
  console.log(theme + ' density350:', JSON.stringify(density350));
  if (!density350 || density350.h !== 52 || density350.sweLeftGap > 24 || density350.dotBeside < 0 || density350.dotBeside > 12 || density350.sweH > 26 || density350.arH > 28 || density350.typeBadges !== 0 || density350.genderBadges !== 0 || density350.meaningsBadges !== 0 || density350.rootBadges !== 0 || !density350.articlePrefix || density350.dotTitle || density350.btnW.length !== 1 || density350.btnW.some(w=>w!==22) || density350.papier > 1 || density350.speaker !== 0 || density350.sortH !== 31 || density350.shareH !== 31) failures.push(theme + ': density350 row density/dedupe bad ' + JSON.stringify(density350));
  await checkShot(`density350-${theme}`);
  // 3.5.0: شريط بحث وزر خيارات نصف الارتفاع، اتجاه بحسب اللغة، × بجوار الميكروفون
  const header350sv = await ev(`(()=>{const inp=document.getElementById('searchInput'),fb=document.querySelector('[data-testid="search-fields-button"]'),mic=document.querySelector('[data-testid="voice-search"]'),clr=document.querySelector('[data-testid="search-clear"]');const ir=inp.getBoundingClientRect(),mr=mic.getBoundingClientRect(),cr=clr?clr.getBoundingClientRect():null;return {inputH:Math.round(ir.height),fieldsH:Math.round(fb.getBoundingClientRect().height),dir:inp.dir,align:getComputedStyle(inp).textAlign,micRight:Math.round(ir.right-mr.right),clearRight:cr?Math.round(ir.right-cr.right):null,adjacent:cr?Math.abs(mr.right-cr.left)<=12||Math.abs(cr.right-mr.left)<=12:false,micW:Math.round(mr.width),clearW:cr?Math.round(cr.width):null,labelFit:true};})()`);
  console.log(theme + ' header350-sv:', JSON.stringify(header350sv));
  if (!header350sv || header350sv.inputH > 34 || header350sv.fieldsH > 34 || header350sv.dir !== 'ltr' || header350sv.align !== 'left' || !header350sv.adjacent || header350sv.clearRight > 10 || !header350sv.labelFit) failures.push(theme + ': header350 sv bad ' + JSON.stringify(header350sv));
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'مدرسة');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const header350ar = await ev(`(()=>{const inp=document.getElementById('searchInput'),mic=document.querySelector('[data-testid="voice-search"]'),clr=document.querySelector('[data-testid="search-clear"]');const ir=inp.getBoundingClientRect(),mr=mic.getBoundingClientRect(),cr=clr?clr.getBoundingClientRect():null;return {inputH:Math.round(ir.height),dir:inp.dir,align:getComputedStyle(inp).textAlign,clearLeft:cr?Math.round(cr.left-ir.left):null,adjacent:cr?Math.abs(mr.left-cr.right)<=12||Math.abs(cr.left-mr.right)<=12:false,micW:Math.round(mr.width),clearW:cr?Math.round(cr.width):null};})()`);
  console.log(theme + ' header350-ar:', JSON.stringify(header350ar));
  if (!header350ar || header350ar.inputH > 34 || header350ar.dir !== 'rtl' || header350ar.align !== 'right' || !header350ar.adjacent || header350ar.clearLeft > 10) failures.push(theme + ': header350 ar bad ' + JSON.stringify(header350ar));
  await checkShot(`header350-${theme}`);
  await sleep(700);
  await checkShot(`favorite-mark-${theme}`);
  // 3.3.7: بحث عبارات Hysa agg وعبارة عربية متعددة
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Hysa agg');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const phraseSv = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];return {rows:rows.length,first:rows[0]?rows[0].textContent.trim().slice(0,90):null,phraseBadges:document.querySelectorAll('[data-testid="phrase-badge"]').length,noResults:!!document.querySelector('[data-testid="search-no-results"]')};})()`);
  console.log(theme + ' phrase-hysa-agg:', JSON.stringify(phraseSv));
  if (!phraseSv || phraseSv.rows < 2 || phraseSv.phraseBadges !== 0 || phraseSv.noResults) failures.push(theme + ': phrase search Hysa agg bad ' + JSON.stringify(phraseSv));
  await checkShot(`phrase-hysa-agg-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'بيت متنقل');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const phraseAr = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];return {rows:rows.length,first:rows[0]?rows[0].textContent.trim().slice(0,90):null,phraseBadges:document.querySelectorAll('[data-testid="phrase-badge"]').length};})()`);
  console.log(theme + ' phrase-arabic:', JSON.stringify(phraseAr));
  if (!phraseAr || phraseAr.rows < 1 || !String(phraseAr.first||'').toLowerCase().includes('husbil')) failures.push(theme + ': arabic phrase search bad ' + JSON.stringify(phraseAr));
  await checkShot(`phrase-arabic-${theme}`);
  // 3.3.7: طبقة عامية منسّقة: نشف ريقي والدنيا دوارة
  for (const [q, name] of [['نشف ريقي','nashaf'],['الدنيا دوارة','dunya'],['لا حول ولا قوة الا بالله','islamic']]) {
    await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,${JSON.stringify('PLACEHOLDER')});inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`.replace('PLACEHOLDER', q));
    await sleep(2200);
    const dia = await ev(`(()=>{const card=document.querySelector('[data-testid="dialect-card"]');return {card:!!card,text:card?card.textContent.trim().slice(0,340):null,badge:!!document.querySelector('[data-testid="dialect-badge"]'),listen:!!document.querySelector('[data-testid="dialect-listen"]'),rows:document.querySelectorAll('[data-testid="result-row-compact"]').length};})()`);
    console.log(theme + ' dialect-' + name + ':', JSON.stringify(dia));
    if (!dia || !dia.card || !dia.badge || !dia.listen || !(String(dia.text||'').includes('مصطلح عامي') || String(dia.text||'').includes('عبارة إسلامية')) || !String(dia.text||'').includes('تقريبي') || !String(dia.text||'').includes('ليست من Lexin')) failures.push(theme + ': dialect ' + q + ' bad ' + JSON.stringify(dia));
    await checkShot(`dialect-${name}-${theme}`);
  }
  // 3.3.8: بحث العامية بالسويدية أيضاً من المقابل التقريبي
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'torr i munnen');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await sleep(2200);
  const diaSv = await ev(`(()=>{const card=document.querySelector('[data-testid="dialect-card"]');return {card:!!card,text:card?card.textContent.trim().slice(0,200):null};})()`);
  console.log(theme + ' dialect-swedish-search:', JSON.stringify(diaSv));
  if (!diaSv || !diaSv.card || !String(diaSv.text||'').includes('نشف ريقي')) failures.push(theme + ': dialect Swedish search bad ' + JSON.stringify(diaSv));
  await checkShot(`dialect-swedish-search-${theme}`);
  // 3.4.2 إصلاح Led: القاموس أولاً، البطاقتان مضغوطتان بعده، الترتيب والمشاركة صف واحد
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Led');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const led = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const cards=[...document.querySelectorAll('[data-testid="dialect-card"]')];const sort=document.querySelector('[data-testid="sort-button"]');const share=document.querySelector('[data-testid="results-share-image"]');const r=e=>e?e.getBoundingClientRect():null;return {rows:rows.length,first:rows[0]?rows[0].textContent.trim().slice(0,60):null,firstTop:rows[0]?Math.round(r(rows[0]).top+scrollY):null,cards:cards.length,cardTop:cards[0]?Math.round(r(cards[0]).top+scrollY):null,cardH:cards.map(c=>Math.round(r(c).height)),sortTop:sort?Math.round(r(sort).top):null,shareTop:share?Math.round(r(share).top):null,legend:!!document.querySelector('[data-testid="type-dot-legend"]')};})()`);
  console.log(theme + ' led-dictionary-first:', JSON.stringify(led));
  if (!led || !led.rows || !String(led.first||'').includes('Led') || !led.cards || !(led.firstTop < led.cardTop) || led.cardH.some(h=>h>72) || led.sortTop !== led.shareTop || !led.legend) failures.push(theme + ': Led dictionary-first bad ' + JSON.stringify(led));
  await checkShot(`led-results-${theme}`);
  // 3.3.8: حارس تباين بطاقة العامية وشارات العبارة والمفضلة بالوضعين
  const diaContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>{const x=lum(a),y=lum(b);return +(((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05))).toFixed(2)};const card=document.querySelector('[data-testid="dialect-card"]');const badge=document.querySelector('[data-testid="dialect-badge"]');const listen=document.querySelector('[data-testid="dialect-listen"]');const out={};if(card)out.card=ratio(getComputedStyle(card).color,getComputedStyle(card).backgroundColor);if(badge)out.badge=ratio(getComputedStyle(badge).color,getComputedStyle(badge).backgroundColor);if(listen)out.listen=ratio(getComputedStyle(listen).color,getComputedStyle(listen).backgroundColor);const probe=document.createElement('span');probe.className='phrase-badge';probe.textContent='عبارة كاملة';document.body.appendChild(probe);out.phraseBadge=ratio(getComputedStyle(probe).color,getComputedStyle(probe).backgroundColor);probe.className='favorite-badge';out.favoriteBadge=ratio(getComputedStyle(probe).color,getComputedStyle(probe).backgroundColor);probe.remove();return out;})()`);
  console.log(theme + ' dialect-badge-contrast:', JSON.stringify(diaContrast));
  if (!diaContrast || ['card','badge','listen','phraseBadge','favoriteBadge'].some(k=>!diaContrast[k]||diaContrast[k]<4.5)) failures.push(theme + ': dialect/badge contrast below 4.5 ' + JSON.stringify(diaContrast));
  await checkShot(`dialect-badge-contrast-${theme}`);
  // 3.3.8: العبارة الإسلامية تُنطق بالعربية عند ضغط بطاقتها وبجانبها زر السويدية
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'لا حول ولا قوة الا بالله');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await sleep(2200);
  const islamicSpoken = await ev(`(async()=>{window.__spoken=[];Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{speak:(u)=>{window.__spoken.push(u&&u.text);if(u&&u.onend)setTimeout(()=>u.onend(),10);},cancel:()=>{},getVoices:()=>[],speaking:false,pending:false,paused:false,resume:()=>{},pause:()=>{},addEventListener:()=>{},removeEventListener:()=>{}}});const card=document.querySelector('[data-testid="dialect-card"]');const ar=document.querySelector('[data-testid="dialect-listen-ar"]');const sv=document.querySelector('[data-testid="dialect-listen"]');if(!card)return null;card.click();await new Promise(r=>setTimeout(r,900));return {spoken:window.__spoken,arBtn:!!ar,svBtn:!!sv};})()`);
  console.log(theme + ' islamic-card-spoken-ar:', JSON.stringify(islamicSpoken));
  if (!islamicSpoken || !islamicSpoken.arBtn || !islamicSpoken.svBtn || !islamicSpoken.spoken.some(x=>String(x).includes('لا حول'))) failures.push(theme + ': islamic phrase Arabic speech bad ' + JSON.stringify(islamicSpoken));
  await checkShot(`islamic-card-spoken-${theme}`);
  // 3.3.8 إضافة: الاستخارة تُوجد بكلمة واحدة وبلا تشكيل مع زر استماع
  for (const q of ['استخارة', 'استخاره']) {
    await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'${'${q}'}');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`.replace('${q}', q));
    await sleep(2200);
    const ist = await ev(`(()=>{const cards=[...document.querySelectorAll('[data-testid="dialect-card"]')];return {cards:cards.length,text:cards.map(c=>c.textContent).join(' | ').slice(0,400),listen:document.querySelectorAll('[data-testid="dialect-listen"]').length,listenAr:document.querySelectorAll('[data-testid="dialect-listen-ar"]').length};})()`);
    console.log(theme + ' istikhara-' + q + ':', JSON.stringify(ist));
    if (!ist || !String(ist.text||'').includes('صلاة الاستخارة') || !String(ist.text||'').includes('تقريبي') || ist.listen < 1) failures.push(theme + ': istikhara search bad ' + q + ' ' + JSON.stringify(ist));
  }
  await checkShot(`istikhara-${theme}`);
  // 3.3.8 إضافة: ضغطة النجمة تحدّث مكانها بلا إعادة بحث/تحميل/قفزة، مضغوطة ومريحة وتفاصيل
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'استشارة');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  for (const dens of ['compact', 'comfortable']) {
    await ev(`(()=>{window.dispatchEvent(new CustomEvent('snabba-density',{detail:'${'${dens}'}'}));return 1})()`.replace('${dens}', dens));
    await sleep(800);
    const favTap = await ev(`(async()=>{const sc=document.querySelector('.app-scroll');if(sc)sc.scrollTop=250;await new Promise(r=>setTimeout(r,400));const rows=[...document.querySelectorAll('[data-testid^="result-row"]')];const star=document.querySelector('[data-testid="fav-star"]');if(!star||rows.length<3)return {rows:rows.length};const snap=()=>({searches:window.__snabbaSearchCount||0,resources:performance.getEntriesByType('resource').length,scroll:sc?Math.round(sc.scrollTop):null,order:[...document.querySelectorAll('[data-testid^="result-row"]')].map(r=>(r.textContent.match(/[A-Za-zÅÄÖåäö-]{2,}/)||[''])[0]).join('|'),fav:rows[0].getAttribute('data-favorite'),badge:!!rows[0].querySelector('[data-testid="favorite-badge"]'),bg:getComputedStyle(rows[0]).backgroundColor});const before=snap();star.click();await new Promise(r=>setTimeout(r,900));const after=snap();return {before,after};})()`);
    console.log(theme + ' favorite-in-place-' + dens + ':', JSON.stringify(favTap));
    if (!favTap || !favTap.before || favTap.after.searches !== favTap.before.searches || favTap.after.resources !== favTap.before.resources || Math.abs(favTap.after.scroll - favTap.before.scroll) > 2 || favTap.after.order !== favTap.before.order || favTap.after.fav === favTap.before.fav || (dens==='compact' && (favTap.after.badge || favTap.before.badge))) failures.push(theme + ': favorite toggle re-searched/reloaded/jumped ' + dens + ' ' + JSON.stringify(favTap));
    await checkShot(`favorite-in-place-${dens}-${theme}`);
  }
  await ev(`(()=>{window.dispatchEvent(new CustomEvent('snabba-density',{detail:'compact'}));const sc=document.querySelector('.app-scroll');if(sc)sc.scrollTop=0;return 1})()`);
  await sleep(600);
  const favDetails = await ev(`(async()=>{const row=document.querySelector('[data-testid="result-row-compact"]');if(!row)return null;row.click();await new Promise(r=>setTimeout(r,1800));const btn=document.querySelector('[data-testid="details-favorite"]');if(!btn)return {btn:false};const before={searches:window.__snabbaSearchCount||0,resources:performance.getEntriesByType('resource').length,pressed:btn.getAttribute('aria-pressed'),text:btn.textContent.trim()};btn.click();await new Promise(r=>setTimeout(r,900));const after={searches:window.__snabbaSearchCount||0,resources:performance.getEntriesByType('resource').length,pressed:btn.getAttribute('aria-pressed'),text:btn.textContent.trim()};return {before,after};})()`);
  console.log(theme + ' favorite-in-place-details:', JSON.stringify(favDetails));
  if (!favDetails || !favDetails.before || favDetails.after.searches !== favDetails.before.searches || favDetails.after.resources !== favDetails.before.resources || favDetails.after.pressed === favDetails.before.pressed) failures.push(theme + ': details favorite toggle bad ' + JSON.stringify(favDetails));
  await checkShot(`favorite-in-place-details-${theme}`);
  // 3.3.8 إضافة: زر حقول البحث 12/12 يقيّد البحث فعلاً
  await ev(`(()=>{document.querySelector('.app-dock-item[data-tab="search"]').click();return 1})()`);
  await sleep(1200);
  await ev(`(()=>{const inp=document.getElementById('searchInput');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'استخارة');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const fieldsBefore = await ev(`(()=>{const btn=document.querySelector('[data-testid="search-fields-button"]');const inp=document.getElementById('searchInput');const mic=document.querySelector('[data-testid="voice-search"]');if(!btn)return null;const r=btn.getBoundingClientRect(),i=inp.getBoundingClientRect(),m=mic?mic.getBoundingClientRect():null;const overlap=(a,b)=>!!b&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;btn.click();return {count:document.querySelector('[data-testid="search-fields-count"]').textContent.trim(),btnW:Math.round(r.width),overlapInput:overlap(r,i),overlapMic:overlap(r,m),card:!!document.querySelector('[data-testid="dialect-card"]')};})()`);
  await sleep(700);
  const fieldsPanel = await ev(`(()=>{const panel=document.querySelector('[data-testid="search-fields-panel"]');const sw=[...document.querySelectorAll('[data-testid^="search-field-"]')].filter(e=>e.getAttribute('role')==='switch');if(!panel)return null;const r=panel.getBoundingClientRect();return {switches:sw.length,on:sw.filter(e=>e.getAttribute('aria-checked')==='true').length,allOn:!!document.querySelector('[data-testid="search-fields-all-on"]'),panelW:Math.round(r.width),vw:innerWidth,left:Math.round(r.left),right:Math.round(r.right)};})()`);
  const fieldsGeom = await ev(`(()=>{const sw=[...document.querySelectorAll('[data-testid^="search-field-"]')].filter(e=>e.getAttribute('role')==='switch');const presets=[...document.querySelectorAll('[data-testid^="search-fields-preset-"]')];const inp=document.getElementById('searchInput');return {switchW:sw.map(e=>Math.round(e.getBoundingClientRect().width)),switchH:sw.map(e=>Math.round(e.getBoundingClientRect().height)),presetH:presets.map(e=>Math.round(e.getBoundingClientRect().height)),presetText:presets.map(e=>e.textContent.trim()),presetFit:presets.map(e=>e.scrollWidth<=e.clientWidth+1),reset:!!document.querySelector('[data-testid="search-fields-reset"]'),placeholder:inp?inp.getAttribute('placeholder'):null,placeholderFits:inp?inp.scrollWidth<=inp.clientWidth+2:null};})()`);
  console.log(theme + ' search-fields-panel:', JSON.stringify({fieldsBefore,fieldsPanel,fieldsGeom}));
  if (!fieldsBefore || fieldsBefore.count !== '12/12' || fieldsBefore.overlapInput || fieldsBefore.overlapMic || !fieldsBefore.card || !fieldsPanel || fieldsPanel.switches !== 12 || fieldsPanel.on !== 12 || !fieldsPanel.allOn || fieldsPanel.left < 0 || fieldsPanel.right > fieldsPanel.vw) failures.push(theme + ': search fields panel bad ' + JSON.stringify({fieldsBefore,fieldsPanel}));
  if (!fieldsGeom || fieldsGeom.switchW.some(w=>w>46) || fieldsGeom.switchH.some(h=>h>26) || fieldsGeom.presetH.some(h=>h>44) || fieldsGeom.reset || fieldsGeom.placeholder !== 'ابحث بالعربية أو السويدية' || fieldsGeom.presetFit.some(f=>!f)) failures.push(theme + ': search fields geometry bad ' + JSON.stringify(fieldsGeom));
  await checkShot(`search-fields-panel-${theme}`);
  await ev(`(()=>{document.querySelector('[data-testid="search-field-islamic"]').click();return 1})()`);
  await settle(7000);
  const fieldsOff = await ev(`(()=>({count:document.querySelector('[data-testid="search-fields-count"]').textContent.trim(),card:!!document.querySelector('[data-testid="dialect-card"]'),saved:JSON.parse(localStorage.getItem('snabba_search_fields')||'{}').islamic,checked:document.querySelector('[data-testid="search-field-islamic"]').getAttribute('aria-checked')}))()`);
  console.log(theme + ' search-fields-islamic-off:', JSON.stringify(fieldsOff));
  if (!fieldsOff || fieldsOff.count !== '11/12' || fieldsOff.card || fieldsOff.saved !== false || fieldsOff.checked !== 'false') failures.push(theme + ': islamic field off did not hide istikhara ' + JSON.stringify(fieldsOff));
  await checkShot(`search-fields-islamic-off-${theme}`);
  await ev(`(()=>{document.querySelector('[data-testid="search-field-islamic"]').click();return 1})()`);
  await settle(7000);
  const fieldsOn = await ev(`(()=>({count:document.querySelector('[data-testid="search-fields-count"]').textContent.trim(),card:!!document.querySelector('[data-testid="dialect-card"]'),saved:JSON.parse(localStorage.getItem('snabba_search_fields')||'{}').islamic}))()`);
  console.log(theme + ' search-fields-islamic-on:', JSON.stringify(fieldsOn));
  if (!fieldsOn || fieldsOn.count !== '12/12' || !fieldsOn.card || fieldsOn.saved !== true) failures.push(theme + ': islamic field on did not restore istikhara ' + JSON.stringify(fieldsOn));
  // 3.3.9: تركيبتا قاموس فقط وعبارات فقط بضغطة تقيّدان البحث وتُحفظان
  await ev(`(()=>{document.querySelector('[data-testid="search-fields-preset-dictionary"]').click();return 1})()`);
  await settle(7000);
  const presetDict = await ev(`(()=>({count:document.querySelector('[data-testid="search-fields-count"]').textContent.trim(),card:!!document.querySelector('[data-testid="dialect-card"]'),pressed:document.querySelector('[data-testid="search-fields-preset-dictionary"]').getAttribute('aria-pressed'),saved:JSON.parse(localStorage.getItem('snabba_search_fields')||'{}')}))()`);
  console.log(theme + ' search-fields-preset-dictionary:', JSON.stringify(presetDict));
  if (!presetDict || presetDict.count !== '10/12' || presetDict.card || presetDict.pressed !== 'true' || presetDict.saved.islamic !== false || presetDict.saved.dialect !== false || presetDict.saved.arabic !== true) failures.push(theme + ': dictionary-only preset bad ' + JSON.stringify(presetDict));
  await checkShot(`search-fields-preset-dictionary-${theme}`);
  await ev(`(()=>{document.querySelector('[data-testid="search-fields-preset-phrases"]').click();return 1})()`);
  await settle(7000);
  const presetPhrases = await ev(`(()=>({count:document.querySelector('[data-testid="search-fields-count"]').textContent.trim(),card:!!document.querySelector('[data-testid="dialect-card"]'),pressed:document.querySelector('[data-testid="search-fields-preset-phrases"]').getAttribute('aria-pressed'),saved:JSON.parse(localStorage.getItem('snabba_search_fields')||'{}')}))()`);
  console.log(theme + ' search-fields-preset-phrases:', JSON.stringify(presetPhrases));
  if (!presetPhrases || presetPhrases.count !== '3/12' || !presetPhrases.card || presetPhrases.pressed !== 'true' || presetPhrases.saved.islamic !== true || presetPhrases.saved.arabic !== false) failures.push(theme + ': phrases-only preset bad ' + JSON.stringify(presetPhrases));
  await checkShot(`search-fields-preset-phrases-${theme}`);
  // 3.4.0: تركيبة عامية وإسلامية فقط وتباين أزرار التركيبات بالوضعين
  await ev(`(()=>{document.querySelector('[data-testid="search-fields-preset-dialect-islamic"]').click();return 1})()`);
  await settle(7000);
  const presetDia = await ev(`(()=>({count:document.querySelector('[data-testid="search-fields-count"]').textContent.trim(),card:!!document.querySelector('[data-testid="dialect-card"]'),pressed:document.querySelector('[data-testid="search-fields-preset-dialect-islamic"]').getAttribute('aria-pressed'),saved:JSON.parse(localStorage.getItem('snabba_search_fields')||'{}')}))()`);
  console.log(theme + ' search-fields-preset-dialect-islamic:', JSON.stringify(presetDia));
  if (!presetDia || presetDia.count !== '2/12' || !presetDia.card || presetDia.pressed !== 'true' || presetDia.saved.dialect !== true || presetDia.saved.islamic !== true || presetDia.saved.phrase !== false || presetDia.saved.arabic !== false) failures.push(theme + ': dialect-islamic preset bad ' + JSON.stringify(presetDia));
  const presetContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>+(((Math.max(lum(a),lum(b))+0.05)/(Math.min(lum(a),lum(b))+0.05))).toFixed(2);const btns=[...document.querySelectorAll('[data-testid^="search-fields-preset-"]')];const panel=document.querySelector('[data-testid="search-fields-panel"]');const panelBg=panel?getComputedStyle(panel).backgroundColor:null;return {count:btns.length,ratios:btns.map(b=>{const bg=getComputedStyle(b).backgroundColor;const eff=(bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')?bg:panelBg;return {id:b.getAttribute('data-testid'),pressed:b.getAttribute('aria-pressed'),ratio:ratio(getComputedStyle(b).color,eff)};})};})()`);
  console.log(theme + ' preset-buttons-contrast:', JSON.stringify(presetContrast));
  if (!presetContrast || presetContrast.count !== 3 || presetContrast.ratios.some(r=>r.ratio<4.5)) failures.push(theme + ': preset button contrast below 4.5 ' + JSON.stringify(presetContrast));
  await checkShot(`search-fields-preset-dialect-islamic-${theme}`);
  await ev(`(()=>{document.querySelector('[data-testid="search-fields-all"]').click();return 1})()`);
  await settle(7000);
  const presetAll = await ev(`(()=>document.querySelector('[data-testid="search-fields-count"]').textContent.trim())()`);
  if (presetAll !== '12/12') failures.push(theme + ': fields all after presets not 12/12 ' + presetAll);
  await ev(`(()=>{document.querySelector('[data-testid="search-fields-button"]').click();return 1})()`);
  await sleep(500);
  // 3.3.9: بحث الجمع وضمائر الملكية يجد الأصل أولاً بالوضعين
  for (const [q, stem] of [['متضامنون','متضامن'],['متضامنين','متضامن'],['كتابها','كتاب'],['كتابهم','كتاب'],['كاتبه','كاتب'],['كاتبهم','كاتب'],['كاتبها','كاتب'],['كاتبهما','كاتب'],['معلمتان','Lärare'],['معلمات','Lärare'],['معلمان','Lärare'],['أطفال','طفل'],['مدارس','مدرسة'],['طلاب','طالِب']]) {
    await ev(`(()=>{const inp=document.getElementById('searchInput');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,${JSON.stringify('PLACEHOLDER')});inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`.replace('PLACEHOLDER', q));
    await sleep(2200);
    const pl = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];return {rows:rows.length,first:rows[0]?rows[0].textContent.trim().slice(0,110):null,noResults:!!document.querySelector('[data-testid="search-no-results"]')};})()`);
    console.log(theme + ' plural-possessive-' + q + ':', JSON.stringify(pl));
    if (!pl || pl.rows < 1 || pl.noResults || !String(pl.first||'').includes(stem)) failures.push(theme + ': plural/possessive search ' + q + ' bad ' + JSON.stringify(pl));
  }
  await checkShot(`plural-possessive-${theme}`);
  // 3.4.1: رقم النسخة بجانب اسم التطبيق في الترويسة بلا قص، ومطابق لنسخة الواجهة
  const appVer = await ev(`(()=>{const v=document.querySelector('[data-testid="app-version"]');const brand=v?v.parentElement:null;return {text:v?v.textContent.trim():null,brand:brand?brand.textContent.trim():null,w:v?Math.round(v.getBoundingClientRect().width):null,sw:v?v.scrollWidth:null};})()`);
  console.log(theme + ' app-version:', JSON.stringify(appVer));
  if (!appVer || appVer.text !== EXPECTED_VERSION || !String(appVer.brand||'').includes('Snabba Lexin') || appVer.sw > appVer.w + 2) failures.push(theme + ': app version in header bad ' + JSON.stringify(appVer));
  // 3.4.1: تفكيك المركّبات السويدية: جزآن وثلاثة، وموجودة لا تتغير
  for (const [q, parts] of [['Bolagsengagemang',['Bolag','Engagemang']],['arbetsrumsdörr',['Arbete','Rum','Dörr']],['sjukhus',['Sjukhus']]]) {
    await ev(`(()=>{const inp=document.getElementById('searchInput');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,${JSON.stringify('PLACEHOLDER')});inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`.replace('PLACEHOLDER', q));
    await sleep(2400);
    const comp = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];return {rows:rows.length,first:rows.slice(0,3).map(r=>r.textContent.trim().slice(0,70)),badges:document.querySelectorAll('[data-testid="compound-badge"]').length,noResults:!!document.querySelector('[data-testid="search-no-results"]')};})()`);
    console.log(theme + ' compound-' + q + ':', JSON.stringify(comp));
    const okParts = parts.every((p, i) => String(comp.first[i]||'').includes(p));
    const okBadges = q === 'sjukhus' ? comp.badges === 0 : comp.badges >= parts.length;
    if (!comp || comp.noResults || !okParts || !okBadges) failures.push(theme + ': compound search ' + q + ' bad ' + JSON.stringify(comp));
  }
  await checkShot(`compound-${theme}`);
  // 3.4.0: زر ترتيب النتائج يبدّل أول نتيجة ويُحفظ، والمكرر مدمج بشارة معانٍ
  await ev(`(()=>{localStorage.removeItem('snabba_sort_mode');const inp=document.getElementById('searchInput');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'متض');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const sortBefore = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const btn=document.querySelector('[data-testid="sort-button"]');return {rows:rows.length,first:rows[0]?rows[0].textContent.trim().slice(0,80):null,btn:btn?btn.textContent.trim():null,meanings:[...document.querySelectorAll('[data-testid="meanings-badge"]')].map(b=>b.textContent.trim()),favBadge:(()=>{const b=document.querySelector('[data-testid="favorite-badge"]');return b?{text:b.textContent.trim(),w:Math.round(b.getBoundingClientRect().width),sw:b.scrollWidth}:null;})()};})()`);
  console.log(theme + ' sort-before:', JSON.stringify(sortBefore));
  if (!sortBefore || !sortBefore.btn || !sortBefore.btn.includes('ترتيب:') || sortBefore.rows < 3) failures.push(theme + ': sort button missing ' + JSON.stringify(sortBefore));
  await ev(`(()=>{document.querySelector('[data-testid="sort-button"]').click();return 1})()`);
  await sleep(600);
  const sortPanel = await ev(`(()=>({options:document.querySelectorAll('[data-testid^="sort-option-"]').length,pressed:[...document.querySelectorAll('[data-testid^="sort-option-"]')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.getAttribute('data-testid'))}))()`);
  console.log(theme + ' sort-panel:', JSON.stringify(sortPanel));
  if (!sortPanel || sortPanel.options !== 7 || sortPanel.pressed.length !== 1) failures.push(theme + ': sort panel bad ' + JSON.stringify(sortPanel));
  await ev(`(()=>{document.querySelector('[data-testid="sort-option-shortest"]').click();return 1})()`);
  await settle(5000);
  const sortAfter = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const btn=document.querySelector('[data-testid="sort-button"]');return {first:rows[0]?rows[0].textContent.trim().slice(0,80):null,btn:btn?btn.textContent.trim():null,saved:localStorage.getItem('snabba_sort_mode'),panel:!!document.querySelector('[data-testid="sort-panel"]')};})()`);
  console.log(theme + ' sort-shortest:', JSON.stringify(sortAfter));
  if (!sortAfter || sortAfter.saved !== 'shortest' || !String(sortAfter.btn||'').includes('الأقصر') || sortAfter.panel) failures.push(theme + ': sort shortest/save bad ' + JSON.stringify(sortAfter));
  await ev(`(()=>{document.querySelector('[data-testid="sort-button"]').click();return 1})()`);
  await sleep(500);
  await ev(`(()=>{document.querySelector('[data-testid="sort-option-relevance"]').click();return 1})()`);
  await sleep(700);
  const sortReset = await ev(`localStorage.getItem('snabba_sort_mode')`);
  if (sortReset !== 'relevance') failures.push(theme + ': sort reset to relevance bad ' + sortReset);
  await checkShot(`sort-results-${theme}`);
  // 3.4.1: تباين زر الترتيب ولوحته، شارة عدّاد المفضلة، بطاقة صورة النتائج المرتبة
  await ev(`(()=>{document.querySelector('[data-testid="sort-button"]').click();return 1})()`);
  await sleep(600);
  const sortContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>+(((Math.max(lum(a),lum(b))+0.05)/(Math.min(lum(a),lum(b))+0.05))).toFixed(2);const btn=document.querySelector('[data-testid="sort-button"]');const panel=document.querySelector('[data-testid="sort-panel"]');const opts=[...document.querySelectorAll('[data-testid^="sort-option-"]')];const panelBg=panel?getComputedStyle(panel).backgroundColor:null;const eff=el=>{const bg=getComputedStyle(el).backgroundColor;return (bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')?bg:panelBg;};return {button:btn?ratio(getComputedStyle(btn).color,getComputedStyle(btn).backgroundColor):null,options:opts.map(o=>({id:o.getAttribute('data-testid'),pressed:o.getAttribute('aria-pressed'),ratio:ratio(getComputedStyle(o).color,eff(o))}))};})()`);
  console.log(theme + ' sort-contrast:', JSON.stringify(sortContrast));
  if (!sortContrast || !sortContrast.button || sortContrast.button < 4.5 || sortContrast.options.length !== 7 || sortContrast.options.some(o=>o.ratio<4.5)) failures.push(theme + ': sort contrast below 4.5 ' + JSON.stringify(sortContrast));
  await ev(`(()=>{document.querySelector('[data-testid="sort-option-favorites"]').click();return 1})()`);
  await settle(5000);
  const favBadge = await ev(`(()=>{const b=document.querySelector('[data-testid="sort-favorites-count"]');const btn=document.querySelector('[data-testid="sort-button"]');return {badge:b?b.textContent.trim():null,btn:btn?btn.textContent.trim():null,saved:localStorage.getItem('snabba_sort_mode')};})()`);
  console.log(theme + ' sort-favorites-badge:', JSON.stringify(favBadge));
  if (!favBadge || !favBadge.badge || !/⭐\s*\d+/.test(favBadge.badge) || favBadge.saved !== 'favorites') failures.push(theme + ': favorites count badge bad ' + JSON.stringify(favBadge));
  const resultsImg = await ev(`(async()=>{window.__resultsImg=null;Object.defineProperty(navigator,'canShare',{configurable:true,value:(o)=>!!(o&&o.files&&o.files.length)});Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__resultsImg=o;}});const b=document.querySelector('[data-testid="results-share-image"]');if(!b)return null;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,2500));if(!window.__resultsImg){b.click();await new Promise(r=>setTimeout(r,2500));}const f=window.__resultsImg&&window.__resultsImg.files&&window.__resultsImg.files[0];return f?{name:f.name,type:f.type,size:f.size,lines:String(window.__resultsImg.text||'').split(String.fromCharCode(10)).length,text:String(window.__resultsImg.text||'')}:null;})()`);
  console.log(theme + ' results-share-image:', JSON.stringify(resultsImg && {name:resultsImg.name,type:resultsImg.type,size:resultsImg.size,lines:resultsImg.lines,head:resultsImg.text.split(String.fromCharCode(10)).slice(0,2)}));
  if (!resultsImg || resultsImg.type !== 'image/png' || resultsImg.size < 10000 || resultsImg.lines < 3 || !resultsImg.text.includes('ترتيب:')) failures.push(theme + ': sorted results image card bad ' + JSON.stringify(resultsImg));
  await checkShot(`results-share-image-${theme}`);
  await ev(`(()=>{document.querySelector('[data-testid="sort-button"]').click();return 1})()`);
  await sleep(500);
  await ev(`(()=>{document.querySelector('[data-testid="sort-option-relevance"]').click();return 1})()`);
  await sleep(700);
  // 3.4.0: تذكير عبارة المفضلة يفتح بطاقتها نفسها مميزة
  await ev(`(()=>{window.dispatchEvent(new CustomEvent('snabba-open-islamic',{detail:{term:'صلاة الاستخارة'}}));return 1})()`);
  await sleep(1600);
  const islFocus = await ev(`(()=>{const cards=[...document.querySelectorAll('[data-testid="islamic-phrase-card"]')];const focused=cards.filter(c=>c.getAttribute('data-focused')==='1');const inp=document.querySelector('[data-testid="islamic-search"]');return {cards:cards.length,focused:focused.length,focusedText:focused[0]?focused[0].textContent.trim().slice(0,90):null,query:inp?inp.value:null};})()`);
  console.log(theme + ' islamic-reminder-focus:', JSON.stringify(islFocus));
  if (!islFocus || islFocus.focused !== 1 || !String(islFocus.focusedText||'').includes('صلاة الاستخارة') || islFocus.query !== 'صلاة الاستخارة') failures.push(theme + ': islamic reminder focus bad ' + JSON.stringify(islFocus));
  await checkShot(`islamic-reminder-focus-${theme}`);
  // 3.4.0: تباين بطاقة المفضلة الإسلامية في مفضلتي بالوضعين
  await ev(`(()=>{localStorage.setItem('snabba_islamic_favorites',JSON.stringify(['صلاة الاستخارة']));document.querySelector('.app-dock-item[data-tab="favorites"]').click();return 1})()`);
  await sleep(1800);
  const islFavContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>+(((Math.max(lum(a),lum(b))+0.05)/(Math.min(lum(a),lum(b))+0.05))).toFixed(2);const card=document.querySelector('[data-testid="favorites-islamic-card"]');const badge=document.querySelector('[data-testid="favorites-islamic-badge"]');const listen=document.querySelector('[data-testid="favorites-islamic-listen"]');const remove=document.querySelector('[data-testid="favorites-islamic-remove"]');if(!card)return null;return {card:ratio(getComputedStyle(card).color,getComputedStyle(card).backgroundColor),badge:badge?ratio(getComputedStyle(badge).color,getComputedStyle(badge).backgroundColor):null,listen:listen?ratio(getComputedStyle(listen).color,getComputedStyle(listen).backgroundColor):null,remove:remove?ratio(getComputedStyle(remove).color,getComputedStyle(remove).backgroundColor):null};})()`);
  console.log(theme + ' islamic-fav-card-contrast:', JSON.stringify(islFavContrast));
  if (!islFavContrast || ['card','badge','listen','remove'].some(k=>!islFavContrast[k]||islFavContrast[k]<4.5)) failures.push(theme + ': islamic fav card contrast below 4.5 ' + JSON.stringify(islFavContrast));
  await checkShot(`islamic-fav-card-contrast-${theme}`);
  await ev(`(()=>{localStorage.setItem('snabba_islamic_favorites',JSON.stringify([]));document.querySelector('.app-dock-item[data-tab="search"]').click();return 1})()`);
  await sleep(1400);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'مهام');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await sleep(1500);
  await ev(`(()=>{const sc=document.querySelector('.app-scroll');if(sc){sc.scrollTop=600;sc.dispatchEvent(new Event('scroll',{bubbles:true}));}return sc?sc.scrollTop:null})()`);
  await sleep(700);
  const shrunk = await ev(`(()=>{const h=document.querySelector('.app-header');const top=document.querySelector('.app-topbar');const row=document.querySelector('.voice-lang-row');const inp=document.getElementById('searchInput');return {cls:h?h.className:null,topVisible:top?getComputedStyle(top).display:null,rowVisible:row?getComputedStyle(row).display:null,searchTop:inp?Math.round(inp.getBoundingClientRect().top):null};})()`);
  console.log(theme + ' header-shrink:', JSON.stringify(shrunk));
  if (!shrunk || !String(shrunk.cls).includes('app-header--scrolled') || shrunk.topVisible !== 'none' || shrunk.rowVisible === 'none' || shrunk.searchTop < 0 || shrunk.searchTop > 120) failures.push(theme + ': header did not shrink/search not sticky ' + JSON.stringify(shrunk));
  await checkShot(`header-shrink-${theme}`);
  await ev(`(()=>{const sc=document.querySelector('.app-scroll');if(sc){sc.scrollTop=0;sc.dispatchEvent(new Event('scroll',{bubbles:true}));}const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(5000);
  // 3.3.7: لوحة سجل البحث فوراً تحت الشريط عند التركيز والحقل فارغ
  await ev(`(()=>{localStorage.setItem('searchHistory',JSON.stringify(['Betvingar','betvingare','hus','مدرسة']));const inp=document.getElementById('searchInput');if(inp){inp.blur();inp.focus();inp.dispatchEvent(new FocusEvent("focusin",{bubbles:true}));}return !!inp})()`);
  await sleep(700);
  const histPanel = await ev(`(()=>{const panel=document.querySelector('[data-testid="recent-searches"]');const inp=document.getElementById('searchInput');const pr=panel?panel.getBoundingClientRect():null;const ir=inp?inp.getBoundingClientRect():null;return {panel:!!panel,rows:document.querySelectorAll('[data-testid="history-row"]').length,suggestions:document.querySelectorAll('[data-testid="search-suggestion"]').length,gap:(pr&&ir)?Math.round(pr.top-ir.bottom):null,text:panel?panel.textContent.trim().slice(0,80):null};})()`);
  console.log(theme + ' recent-searches-panel:', JSON.stringify(histPanel));
  if (!histPanel || !histPanel.panel || histPanel.rows !== 3 || histPanel.suggestions < 4 || histPanel.gap === null || histPanel.gap < 0 || histPanel.gap > 80) failures.push(theme + ': recent searches panel bad ' + JSON.stringify(histPanel));
  // 3.4.0: حافظة مضغوطة: صف قصير، بلا ساعة، ترجمة بجانب الكلمة، مكرر مدمج
  const hist340 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="history-row"]')];const panel=document.querySelector('[data-testid="recent-searches"]');return {rows:rows.length,heights:rows.map(r=>Math.round(r.getBoundingClientRect().height)),clock:panel?panel.textContent.includes('🕘'):null,translations:document.querySelectorAll('[data-testid="history-translation"]').length,text:rows.map(r=>r.textContent.trim())};})()`);
  console.log(theme + ' history-compact-340:', JSON.stringify(hist340));
  if (!hist340 || hist340.rows !== 3 || hist340.heights.some(h=>h>56) || hist340.clock || hist340.translations < 1 || hist340.text.filter(t=>/betving/i.test(t)).length !== 1) failures.push(theme + ': history compact bad ' + JSON.stringify(hist340));
  // 3.4.1: تباين بطاقة حافظة البحث بالوضعين
  const histContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>+(((Math.max(lum(a),lum(b))+0.05)/(Math.min(lum(a),lum(b))+0.05))).toFixed(2);const panel=document.querySelector('[data-testid="recent-searches"]');if(!panel)return null;const bg=getComputedStyle(panel).backgroundColor;const chip=document.querySelector('[data-testid="history-chip"]');const clear=document.querySelector('[data-testid="history-clear"]');const sugg=document.querySelector('[data-testid="search-suggestion"]');const eff=el=>{if(!el)return bg;const b=getComputedStyle(el).backgroundColor;return (b&&b!=='rgba(0, 0, 0, 0)'&&b!=='transparent')?b:bg;};return {panel:ratio(getComputedStyle(panel).color,bg),chip:chip?ratio(getComputedStyle(chip).color,eff(chip)):null,clear:clear?ratio(getComputedStyle(clear).color,eff(clear)):null,suggestion:sugg?ratio(getComputedStyle(sugg).color,eff(sugg)):null};})()`);
  console.log(theme + ' history-contrast:', JSON.stringify(histContrast));
  if (!histContrast || ['panel','chip','clear','suggestion'].some(k=>!histContrast[k]||histContrast[k]<4.5)) failures.push(theme + ': history contrast below 4.5 ' + JSON.stringify(histContrast));
  await checkShot(`recent-searches-panel-${theme}`);
  await ev(`(()=>{const b=[...document.querySelectorAll('[data-testid="history-chip-remove"]')][0];b&&b.click();return !!b})()`);
  await sleep(500);
  const histAfterRemove = await ev(`document.querySelectorAll('[data-testid="history-row"]').length`);
  console.log(theme + ' recent-searches-after-remove:', JSON.stringify(histAfterRemove));
  if (histAfterRemove !== 2) failures.push(theme + ': history remove one failed ' + histAfterRemove);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'hus');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(5000);
  const histHiddenTyping = await ev(`!!document.querySelector('[data-testid="recent-searches"]')`);
  console.log(theme + ' recent-searches-hidden-typing:', JSON.stringify(histHiddenTyping));
  if (histHiddenTyping) failures.push(theme + ': recent searches panel did not hide on typing');
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'');inp.dispatchEvent(new Event('input',{bubbles:true}));inp.blur();inp.focus();inp.dispatchEvent(new FocusEvent("focusin",{bubbles:true}));return 1})()`);
  await sleep(700);
  await ev(`(()=>{const b=document.querySelector('[data-testid="history-clear"]');b&&b.click();return !!b})()`);
  await sleep(500);
  const histCleared = await ev(`(()=>({rows:document.querySelectorAll('[data-testid="history-row"]').length,suggestions:document.querySelectorAll('[data-testid="search-suggestion"]').length,panel:!!document.querySelector('[data-testid="recent-searches"]')}))()`);
  console.log(theme + ' recent-searches-cleared:', JSON.stringify(histCleared));
  if (!histCleared || histCleared.rows !== 0 || histCleared.suggestions < 4 || !histCleared.panel) failures.push(theme + ': history clear all / suggestions-only failed ' + JSON.stringify(histCleared));
  await checkShot(`recent-searches-cleared-${theme}`);
  await ev(`(()=>{const inp=document.getElementById('searchInput');inp&&inp.blur();return 1})()`);
  await sleep(500);
  const readFirst = await ev(`(()=>({chips:document.querySelectorAll('[data-testid="voice-read-first"],[data-testid="voice-lang-sv"],[data-testid="voice-lang-ar"]').length}))()`);
  console.log(theme + ' voice350-results:', JSON.stringify(readFirst));
  if (!readFirst || readFirst.chips !== 0) failures.push(theme + ': voice chips must leave results ' + JSON.stringify(readFirst));
  await ev(`(()=>{localStorage.setItem('snabba_voice_lang','sv-SE');const inp=document.querySelector('input[type="text"]');inp&&inp.scrollIntoView();const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'مدرسة');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(5000);
  const autoLang = await ev(`localStorage.getItem('snabba_voice_lang')`);
  console.log(theme + ' voice-lang-auto:', JSON.stringify(autoLang));
  if (autoLang !== 'ar-SA') failures.push(theme + ': typing Arabic did not auto-switch voice lang ' + JSON.stringify(autoLang));
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,''); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
  await settle(5000);
  await ev(`(()=>{document.querySelector('.app-dock-item[data-tab="situations"]').click();return 1})()`);
  await sleep(1200);
  await ev(`(()=>{const b=document.querySelector('[data-testid="situation-doctor"]'); b&&b.scrollIntoView(); b&&b.click(); return !!b})()`);
  await settle(5000);
  const sitWords = await ev(`[...document.querySelectorAll('[data-testid="situation-word"]')].map(b=>b.textContent.trim())`);
  if (!sitWords || sitWords.length !== 12) failures.push(theme + ': situation doctor words ' + JSON.stringify(sitWords));
  await checkShot(`situation-doctor-${theme}`);
  await ev(`(async()=>{document.querySelector('.app-dock-item[data-tab="search"]').click();for(let i=0;i<30&&!document.getElementById('searchInput');i++)await new Promise(r=>setTimeout(r,300));const inp=document.getElementById('searchInput');if(!inp)return 0;const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Kandidat');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  await ev(`(()=>{const c=document.querySelector('.smart-card'); c&&c.click(); return !!c})()`);
  await sleep(2000);
  const det = await ev(`(()=>({ex:(document.querySelector('[data-testid="example-sentence"]')||{}).textContent||'',rows:document.querySelectorAll('[data-testid="conjugation-table"] tr').length}))()`);
  console.log(theme + ' features326 details:', JSON.stringify(det));
  if (!det || !det.ex.includes('Kandidaten valdes') || det.rows < 4) failures.push(theme + ': example/conjugation missing ' + JSON.stringify(det));
  await checkShot(`word-example-table-${theme}`);
  // 3.3.3: مشاركة كلمة واحدة كنص من صفحتها، وضغط التنبيه يفتح أقدم كلمة
  const sharedWord = await ev(`(async()=>{window.__sharedWord=null;Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__sharedWord=o;}});const b=document.querySelector('[data-testid="share-word"]');if(!b)return null;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,600));return window.__sharedWord?window.__sharedWord.text:null;})()`);
  console.log(theme + ' share-word:', JSON.stringify(sharedWord && sharedWord.split(String.fromCharCode(10)).slice(0,2)));
  if (!sharedWord || !sharedWord.toLowerCase().includes('kandidat') || !sharedWord.includes('SnabbaLexin')) failures.push(theme + ': share word text bad ' + JSON.stringify(sharedWord));
  await checkShot(`share-word-${theme}`);
  await ev(`window.dispatchEvent(new CustomEvent('snabba-open-word',{detail:{word:'hus'}})); 1`);
  await sleep(1800);
  const reminderOpened333 = await ev(`(()=>{const h=document.querySelector('.details-word');return h?h.textContent.trim().toLowerCase():null;})()`);
  console.log(theme + ' reminder-open-word:', JSON.stringify(reminderOpened333));
  if (!reminderOpened333 || !reminderOpened333.includes('hus')) failures.push(theme + ': reminder open oldest word failed ' + JSON.stringify(reminderOpened333));
  await checkShot(`reminder-open-word-${theme}`);
  // 3.3.4: مشاركة كلمة بصورة بطاقة، وزر دراسة يفتح المراجعة
  const sharedImg = await ev(`(async()=>{window.__sharedImg=null;Object.defineProperty(navigator,'canShare',{configurable:true,value:(o)=>!!(o&&o.files&&o.files.length)});Object.defineProperty(navigator,'share',{configurable:true,value:async(o)=>{window.__sharedImg=o;}});const b=document.querySelector('[data-testid="share-word-image"]');if(!b)return null;b.scrollIntoView();b.click();await new Promise(r=>setTimeout(r,2000));if(!window.__sharedImg){b.click();await new Promise(r=>setTimeout(r,2000));}const f=window.__sharedImg&&window.__sharedImg.files&&window.__sharedImg.files[0];return f?{name:f.name,type:f.type,size:f.size,text:window.__sharedImg.text}:null;})()`);
  console.log(theme + ' share-word-image:', JSON.stringify(sharedImg));
  if (!sharedImg || sharedImg.type !== 'image/png' || sharedImg.size < 1000 || !sharedImg.text.includes('SnabbaLexin')) failures.push(theme + ': share word image bad ' + JSON.stringify(sharedImg));
  await checkShot(`share-word-image-${theme}`);
  const detSections = await ev(`(()=>{const secs=[...document.querySelectorAll('[data-testid^="details-section-"]')].map(e=>e.getAttribute('data-testid'));const bar=document.querySelector('[data-testid="details-action-bar"]');return {secs,bar:bar?bar.textContent.trim():null};})()`);
  console.log(theme + ' details-sections:', JSON.stringify(detSections));
  if (!detSections || !detSections.bar || !detSections.bar.includes('ادرس') || !detSections.bar.includes('مفضلة') || !detSections.bar.includes('شارك')) failures.push(theme + ': details action bar missing ' + JSON.stringify(detSections));
  await checkShot(`details-sections-${theme}`);
  // 3.3.7: حارس تباين كل أزرار التفاصيل لا الشريط السفلي وحده
  const detContrast = await ev(`(()=>{const lum=c=>{const m=String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);if(m.length<3)return 0;const f=v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)};return 0.2126*f(m[0])+0.7152*f(m[1])+0.0722*f(m[2])};const ratio=(a,b)=>{const x=lum(a),y=lum(b);return +(((Math.max(x,y)+0.05)/(Math.min(x,y)+0.05))).toFixed(2)};const parse=c=>String(c||'').split(/[^0-9.]+/).filter(Boolean).map(Number);const effBg=el=>{let n=el;while(n){const bg=getComputedStyle(n).backgroundColor;const p=parse(bg);if(p.length>=3&&(p.length<4||p[3]>0)){if(p.length<4||p[3]>=1)return bg;let m=n.parentElement;while(m){const mb=getComputedStyle(m).backgroundColor;const mp=parse(mb);if(mp.length>=3&&(mp.length<4||mp[3]>=1)){const a=p[3];return 'rgb('+[0,1,2].map(i=>Math.round(p[i]*a+mp[i]*(1-a))).join(',')+')';}m=m.parentElement;}}n=n.parentElement;}return 'rgb(255,255,255)';};const root=document.querySelector('.details-page-container')||document;const btns=[...root.querySelectorAll('button')].filter(b=>b.offsetParent!==null&&b.textContent.trim());return btns.map(b=>({t:b.textContent.trim().slice(0,24),ratio:ratio(getComputedStyle(b).color,effBg(b))}));})()`);
  console.log(theme + ' details-buttons-contrast:', JSON.stringify(detContrast));
  if (!detContrast || detContrast.length < 5 || detContrast.some(d=>d.ratio < 4.5)) failures.push(theme + ': details button contrast below 4.5 ' + JSON.stringify(detContrast && detContrast.filter(d=>d.ratio<4.5)));
  await checkShot(`details-buttons-contrast-${theme}`);
  // 3.3.7: تفاصيل معتمدة: شريط علوي نظيف، رقائق إجراءات صغيرة وسطاً، صف إجراءات سريعة بعرض الشاشة
  const det337 = await ev(`(()=>{const bar=document.querySelector('[data-testid="details-topbar"]');const back=document.querySelectorAll('[data-testid="details-back"]');const act=document.querySelector('[data-testid="details-action-bar"]');const chips=act?[...act.querySelectorAll('button')].map(b=>Math.round(b.getBoundingClientRect().width)):[];const ar=act?act.getBoundingClientRect():null;const quick=[...document.querySelectorAll('.details-quick-actions button')].map(b=>Math.round(b.getBoundingClientRect().width));const hero=document.querySelector('.details-hero');return {topbarTop:bar?Math.round(bar.getBoundingClientRect().top):null,backCount:back.length,chips,barCenterOff:ar?Math.round(Math.abs((ar.left+ar.width/2)-innerWidth/2)):null,quick,heroH:hero?Math.round(hero.getBoundingClientRect().height):null,vw:innerWidth};})()`);
  console.log(theme + ' details-approved:', JSON.stringify(det337));
  if (!det337 || det337.topbarTop === null || det337.topbarTop < 0 || det337.backCount !== 1 || det337.chips.length !== 3 || det337.chips.some(w=>w>150) || det337.barCenterOff > 24 || det337.quick.length !== 3 || det337.quick.some(w=>w<80) || det337.heroH > 280) failures.push(theme + ': approved details layout bad ' + JSON.stringify(det337));
  await checkShot(`details-approved-${theme}`);
  const det352 = await ev(`(()=>{const bar=document.querySelector('[data-testid="details-topbar"]');const btns=bar?[...bar.querySelectorAll('button')].map(b=>({h:Math.round(b.getBoundingClientRect().height),t:b.textContent.trim()})):[];const back=document.querySelector('[data-testid="details-back"] path');const dock=document.querySelector('.app-dock');const dr=dock?dock.getBoundingClientRect():null;const hero=document.querySelector('.details-hero');return {btns,backD:back?back.getAttribute('d'):null,heroH:hero?Math.round(hero.getBoundingClientRect().height):null,dockBottomGap:dr?Math.round(innerHeight-dr.bottom):null,sexologi:document.body.textContent.includes('Sexologi')};})()`);
  console.log(theme + ' details352:', JSON.stringify(det352));
  if (!det352 || det352.btns.some(b=>b.h!==44) || !String(det352.backD||'').includes('M5 12h14') || det352.heroH>170 || (det352.dockBottomGap!==null && det352.dockBottomGap>1)) failures.push(theme + ': details352 bad ' + JSON.stringify(det352));
  await checkShot(`details352-${theme}`);
  await ev(`(()=>{const tabs=[...document.querySelectorAll('.app-dock-item')];const s=tabs.find(b=>b.textContent.includes('بحث'));if(s)s.click();return !!s})()`);
  await sleep(900);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');if(!inp)return 0;const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Sexuell upphetsning');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const trunc353 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const inp=document.querySelector('[data-testid="search-input"]');const clipped=rows.slice(0,12).filter(r=>{const sv=r.querySelector('.compact-swedish');const ar=r.querySelector('.compact-arabic-text');return (sv&&sv.scrollWidth>sv.clientWidth+2)||(ar&&ar.scrollHeight>ar.clientHeight+2)}).length;const arLines=rows.slice(0,12).map(r=>{const ar=r.querySelector('.compact-arabic-text');if(!ar)return 0;const lh=parseFloat(getComputedStyle(ar).lineHeight)||20;return Math.round(ar.getBoundingClientRect().height/lh)});const dock=document.querySelector('.app-dock');const dr=dock?dock.getBoundingClientRect():null;return {rows:rows.length,phraseBadges:document.querySelectorAll('[data-testid="phrase-badge"]').length,clipped,maxArLines:Math.max(0,...arLines),first:rows[0]?rows[0].textContent.trim().slice(0,80):null,inputVal:inp?inp.value:null,inputFont:inp?getComputedStyle(inp).fontSize:null,dockBottomGap:dr?Math.round(innerHeight-dr.bottom):null};})()`);
  console.log(theme + ' trunc353:', JSON.stringify(trunc353));
  if (!trunc353 || trunc353.rows < 1 || trunc353.phraseBadges !== 0 || trunc353.clipped !== 0 || trunc353.maxArLines > 2 || (trunc353.dockBottomGap!==null && trunc353.dockBottomGap>1)) failures.push(theme + ': trunc353 bad ' + JSON.stringify(trunc353));
  await checkShot(`trunc353-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Ta rygg på');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const phrase354 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];return {rows:rows.length,first:rows.slice(0,5).map(r=>r.querySelector('.compact-swedish').textContent.trim()),ai:!!document.querySelector('[data-testid="ask-ai"]'),card:document.querySelector('[data-testid="phrase-ai-card"]')?document.querySelector('[data-testid="phrase-ai-card"]').textContent.slice(0,160):null};})()`);
  console.log(theme + ' phrase354:', JSON.stringify(phrase354));
  if (!phrase354 || phrase354.rows < 1 || !String(phrase354.first[0]||'').toLowerCase().includes('ta rygg på') || phrase354.ai || String(phrase354.card||'').includes('العودة إلى')) failures.push(theme + ': phrase354 bad ' + JSON.stringify(phrase354));
  await checkShot(`phrase354-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Mumma');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const fix355 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const inp=document.querySelector('[data-testid="search-input"]');return {first:rows[0]?rows[0].textContent.trim().slice(0,80):null,layout:rows[0]?rows[0].dataset.layout:null,longpress:rows[0]?rows[0].dataset.longpress:null,inputVal:inp?inp.value:null,inputFont:inp?getComputedStyle(inp).fontSize:null};})()`);
  console.log(theme + ' fix355:', JSON.stringify(fix355));
  if (!fix355 || !String(fix355.first||'').includes('Mumma') || !String(fix355.first||'').includes('مشروب') || fix355.longpress!=='speak') failures.push(theme + ': fix355 bad ' + JSON.stringify(fix355));
  await checkShot(`fix355-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Sexuell upphetsning');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const layout355 = await ev(`(()=>{const rows=[...document.querySelectorAll('[data-testid="result-row-compact"]')];const inp=document.querySelector('[data-testid="search-input"]');return {one:rows.filter(r=>r.dataset.layout==='one-line').length,two:rows.filter(r=>r.dataset.layout==='two-line').length,inputVal:inp?inp.value:null,inputFont:inp?getComputedStyle(inp).fontSize:null,inputClip:inp?inp.scrollWidth>inp.clientWidth+2:null};})()`);
  console.log(theme + ' layout355:', JSON.stringify(layout355));
  if (!layout355 || layout355.two<1 || layout355.inputClip) failures.push(theme + ': layout355 bad ' + JSON.stringify(layout355));
  await checkShot(`layout355-${theme}`);
  await ev(`(()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'xyzzy okänd fras');inp.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`);
  await settle(7000);
  const google355 = await ev(`(()=>{const g=document.querySelector('[data-testid="google-translate"]');const ai=document.querySelector('[data-testid="ask-ai"]');const card=document.querySelector('[data-testid="phrase-ai-card"]');return {href:g?g.href:null,ai:!!ai,cardH:card?Math.round(card.getBoundingClientRect().height):null,card:card?card.textContent.slice(0,400):null};})()`);
  console.log(theme + ' google355:', JSON.stringify(google355));
  if (!google355 || !String(google355.href||'').includes('translate.google.com') || !google355.ai || google355.cardH>200 || !String(google355.card||'').includes('قد تخطئ')) failures.push(theme + ': google355 bad ' + JSON.stringify(google355));
  await checkShot(`google355-${theme}`);
  const googleAi355 = await ev(`(async()=>{const open=document.querySelector('[data-testid="google-ai-open"]');if(open)open.click();await new Promise(r=>setTimeout(r,600));const scr=document.querySelector('[data-testid="google-ai-screen"]');const ta=document.querySelector('[data-testid="custom-ar-input"]');if(ta){const set=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set;set.call(ta,'ترجمة تجريبية محفوظة');ta.dispatchEvent(new Event('input',{bubbles:true}));}await new Promise(r=>setTimeout(r,300));const save=document.querySelector('[data-testid="custom-save"]');if(save)save.click();await new Promise(r=>setTimeout(r,500));const saved=document.querySelectorAll('[data-testid="custom-word-saved"]').length;const close=document.querySelector('[data-testid="google-ai-close"]');if(close)close.click();await new Promise(r=>setTimeout(r,500));return {open:!!open,screen:!!scr,saved,custom:!!document.querySelector('[data-testid="custom-word-result"]')};})()`);
  console.log(theme + ' googleAi355:', JSON.stringify(googleAi355));
  if (!googleAi355 || !googleAi355.open || !googleAi355.screen || googleAi355.saved<1 || !googleAi355.custom) failures.push(theme + ': googleAi355 bad ' + JSON.stringify(googleAi355));
  await checkShot(`googleAi355-${theme}`);
  const custom356 = await ev(`(async()=>{const inp=document.querySelector('input[type="text"]');const setI=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;setI.call(inp,'att ta hand om någon annan människa varje dag');inp.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,2500));const open=document.querySelector('[data-testid="google-ai-open"]');if(open)open.click();await new Promise(r=>setTimeout(r,600));const ta=document.querySelector('[data-testid="custom-ar-input"]');if(ta){const set=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set;set.call(ta,'أن يعتني الإنسان بإنسان آخر كل يوم في حياته');ta.dispatchEvent(new Event('input',{bubbles:true}));}await new Promise(r=>setTimeout(r,300));const save=document.querySelector('[data-testid="custom-save"]');if(save)save.click();await new Promise(r=>setTimeout(r,400));const toast=document.querySelector('.toast-item');const tr=toast?toast.getBoundingClientRect():null;const ir=inp.getBoundingClientRect();const notice362=document.querySelector('[data-testid="custom-save-notice"]');const toastOk=(!tr||tr.top>ir.bottom)&&!!notice362;const close=document.querySelector('[data-testid="google-ai-close"]');if(close)close.click();await new Promise(r=>setTimeout(r,600));const strip=document.querySelector('[data-testid="custom-word-result"]');const rects=s=>{const el=document.querySelector(s);if(!el)return[];const rg=document.createRange();rg.selectNodeContents(el);return[...rg.getClientRects()].map(x=>({l:x.left,r:x.right,t:x.top,b:x.bottom}));};const sv=rects('[data-testid="custom-word-sv"]'),ar=rects('[data-testid="custom-word-ar"]'),bd=rects('[data-testid="custom-word-badge"]');const hit=(a,b)=>a.some(x=>b.some(y=>Math.min(x.r,y.r)-Math.max(x.l,y.l)>1&&Math.min(x.b,y.b)-Math.max(x.t,y.t)>1));return {layout:strip?strip.dataset.layout:null,overlap:hit(sv,ar)||hit(sv,bd)||hit(ar,bd),scroll:strip?strip.scrollWidth>strip.clientWidth+2:null,toastOk,toastTop:tr?Math.round(tr.top):null,inputBottom:Math.round(ir.bottom)};})()`);
  console.log(theme + ' custom356:', JSON.stringify(custom356));
  if (!custom356 || custom356.layout!=='two-line' || custom356.overlap || custom356.scroll || !custom356.toastOk) failures.push(theme + ': custom356 bad ' + JSON.stringify(custom356));
  await checkShot(`custom356-${theme}`);
  const sort356 = await ev(`(async()=>{const sortBtn=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('ترتيب:'));if(sortBtn)sortBtn.click();await new Promise(r=>setTimeout(r,500));const auto=document.querySelector('[data-testid="sort-option-auto"]');if(auto)auto.click();await new Promise(r=>setTimeout(r,500));const setQ=async q=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,q);inp.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,2500));return [...document.querySelectorAll('[data-testid="result-row-compact"]')].slice(0,5).map(r=>r.textContent.trim().slice(0,60));};const sv=await setQ('Mumma');const svBtn=document.body.textContent.includes('ترتيب: السويدية');const ar=await setQ('مومياء');const btn=document.body.textContent.includes('ترتيب: العربية');return {sv,ar,btn,svBtn};})()`);
  console.log(theme + ' sort356:', JSON.stringify(sort356));
  if (!sort356 || !String(sort356.sv[0]||'').includes('Gumma') || !sort356.btn || !sort356.svBtn) failures.push(theme + ': sort356 bad ' + JSON.stringify(sort356));
  await checkShot(`sort356-${theme}`);
  const googleInside358 = await ev(`(async()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Mumma');inp.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,2500));const open=document.querySelector('[data-testid="google-ai-open"]');if(open)open.click();await new Promise(r=>setTimeout(r,600));const inside=document.querySelector('[data-testid="google-inside-open"]');if(inside)inside.click();await new Promise(r=>setTimeout(r,600));const scr=document.querySelector('[data-testid="google-ai-screen"]');const card=document.querySelector('[data-testid="google-inside-card"]');const ta=document.querySelector('[data-testid="custom-ar-input"]');const rows=document.querySelectorAll('[data-testid="google-inside-result-row"]').length;const local=!!document.querySelector('[data-testid="google-local-dictionary"]');const sr=scr?scr.getBoundingClientRect():null;const brand=document.querySelector('[data-testid="brand-capsule"]');const br=brand?brand.getBoundingClientRect():null;const topEl=br?document.elementFromPoint(br.left+br.width/2,br.top+br.height/2):null;const headerCovered=!!(scr&&topEl&&scr.contains(topEl));const dock=document.querySelector('.app-dock');const dr=dock?dock.getBoundingClientRect():null;return {open:!!open,inside:!!inside,screen:!!scr,card:!!card,ar:document.querySelector('[data-testid="google-inside-ar"]')?.textContent||'',ta:ta?ta.value:'',rows,local,top:sr?Math.round(sr.top):null,bottomGap:dr&&sr?Math.round(dr.top-sr.bottom):null,headerCovered,scrollH:scr?scr.scrollHeight:0,clientH:scr?scr.clientHeight:0,save:!!document.querySelector('[data-testid="custom-save"]'),edit:!!document.querySelector('[data-testid="custom-edit"]'),savedArW:(()=>{const e=document.querySelector('[data-testid="custom-saved-ar"]');return e?Math.round(e.getBoundingClientRect().width):0})(),linkColor:(()=>{const a=document.querySelector('[data-testid="google-translate-screen"]');return a?getComputedStyle(a).color:''})(),titleClip:(()=>{const t=document.querySelector('[data-testid="google-ai-title"]');if(!t)return true;const r=t.getBoundingClientRect();return r.right>innerWidth-8||r.left<0||t.scrollWidth>t.clientWidth+2})()};})()`);
  console.log(theme + ' googleInside358:', JSON.stringify(googleInside358));
  if (!googleInside358 || !googleInside358.open || !googleInside358.inside || !googleInside358.screen || !googleInside358.card || !String(googleInside358.ar).includes('مشروب') || !String(googleInside358.ta).includes('مشروب') || googleInside358.rows<1 || !googleInside358.local || googleInside358.top!==0 || !googleInside358.headerCovered || !googleInside358.save || !googleInside358.edit || googleInside358.savedArW<120 || googleInside358.linkColor!=='rgb(27, 127, 184)' || googleInside358.titleClip) failures.push(theme + ': googleInside358 bad ' + JSON.stringify(googleInside358));
  await checkShot(`googleInside358-${theme}`);
  const serverTranslate360 = await ev(`(async()=>{const inp=document.querySelector('[data-testid="google-ai-term"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'jag behöver hjälp med min ansökan');inp.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,800));const b=document.querySelector('[data-testid="google-inside-open"]');if(b)b.click();for(let i=0;i<24;i++){await new Promise(r=>setTimeout(r,500));const ar=document.querySelector('[data-testid="google-inside-ar"]')?.textContent||'';if(ar.includes('مساعدة'))return{ar,ta:document.querySelector('[data-testid="custom-ar-input"]')?.value||''};}return{ar:document.querySelector('[data-testid="google-inside-ar"]')?.textContent||'',ta:document.querySelector('[data-testid="custom-ar-input"]')?.value||''};})()`);
  console.log(theme + ' serverTranslate360:', JSON.stringify(serverTranslate360));
  if (!serverTranslate360 || !String(serverTranslate360.ar).includes('مساعدة') || !String(serverTranslate360.ta).includes('مساعدة')) failures.push(theme + ': serverTranslate360 bad ' + JSON.stringify(serverTranslate360));
  await checkShot(`serverTranslate360-${theme}`);
  // 3.6.1: حفظ فعلي بنقر حقيقي رغم فراغ حقل النص، ثم ظهوره في البحث
  const save361 = await ev(`(async()=>{const inp=document.querySelector('[data-testid="google-ai-term"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Mummia');inp.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,900));const b=document.querySelector('[data-testid="google-inside-open"]');if(b)b.click();for(let i=0;i<24;i++){await new Promise(r=>setTimeout(r,500));const ar=document.querySelector('[data-testid="google-inside-ar"]')?.textContent||'';if(ar.includes('مومياء'))break;}const ta=document.querySelector('[data-testid="custom-ar-input"]');if(ta){const setT=Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set;setT.call(ta,'');ta.dispatchEvent(new Event('input',{bubbles:true}));}await new Promise(r=>setTimeout(r,300));const save=document.querySelector('[data-testid="custom-save"]');if(save)save.click();await new Promise(r=>setTimeout(r,700));const notice=document.querySelector('[data-testid="custom-save-notice"]')?.textContent||'';const saved=[...document.querySelectorAll('[data-testid="custom-word-saved"]')].map(e=>e.textContent);const stored=JSON.parse(localStorage.getItem('snabba_custom_words')||'[]');const close=document.querySelector('[data-testid="google-ai-close"]');if(close)close.click();await new Promise(r=>setTimeout(r,900));const custom=[...document.querySelectorAll('[data-testid="custom-word-result"]')].map(e=>e.textContent);return{notice,saved:saved.join('|'),stored:stored.map(c=>c.sv+':'+c.ar).join('|'),custom:custom.join('|')};})()`);
  console.log(theme + ' save361:', JSON.stringify(save361));
  if (!save361 || !String(save361.notice).includes('حُفظت') || !String(save361.stored).includes('Mummia') || !String(save361.custom).includes('مومياء')) failures.push(theme + ': save361 bad ' + JSON.stringify(save361));
  await checkShot(`save361-${theme}`);
  // 3.6.1: بحث Mummia يقترح Mumie ونتائج قريبة وزر ترتيب كامل
  const fix361 = await ev(`(async()=>{await new Promise(r=>setTimeout(r,1500));const sugg=[...document.querySelectorAll('[data-testid="did-you-mean"] [data-testid="search-suggestion"]')].map(b=>b.textContent.trim());const rows=[...document.querySelectorAll('[data-testid^="result-row"]')].map(e=>e.textContent.trim().slice(0,60));const sb=document.querySelector('[data-testid="sort-button"]');const sr=sb?sb.getBoundingClientRect():null;return{sugg,rows:rows.slice(0,6),rowCount:rows.length,sortText:sb?sb.textContent.trim():'',sortClip:sb?(sr.left<0||sr.right>innerWidth||sb.scrollWidth>sb.clientWidth+2):true};})()`);
  console.log(theme + ' fix361:', JSON.stringify(fix361));
  if (!fix361 || !fix361.sugg.includes('Mumie') || fix361.rowCount<3 || !fix361.rows.join('|').includes('Mumie') || fix361.sortClip) failures.push(theme + ': fix361 bad ' + JSON.stringify(fix361));
  await checkShot(`fix361-${theme}`);
  // 3.6.1: صوتك واستمع يعملان بنقر حقيقي وبدء/إيقاف الاستماع بحالة عربية
  const pron361 = await ev(`(async()=>{const inp=document.querySelector('input[type="text"]');const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'Kardemumma');inp.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,2500));const el=[...document.querySelectorAll('.results-grid *')].find(e=>e.children.length===0&&e.textContent.trim().endsWith('Kardemumma'));if(el){const row=el.closest('[data-testid^="result-row"]');if(row)row.click();else el.click();}await new Promise(r=>setTimeout(r,1800));let listen=document.querySelector('[data-testid="pron-listen"]');if(!listen){const learn=document.querySelector('[data-testid="details-learn-tab"]');if(learn)learn.click();await new Promise(r=>setTimeout(r,900));listen=document.querySelector('[data-testid="pron-listen"]');}
  const ac=new (window.AudioContext||window.webkitAudioContext)();const dest=ac.createMediaStreamDestination();const osc=ac.createOscillator();osc.frequency.value=220;osc.connect(dest);osc.start();
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>dest.stream}});
  const status=()=>document.querySelector('[data-testid="pron-status"]')?.textContent.trim()||'';
  const wordCount=(document.body.textContent.match(/Kardemumma/g)||[]).length;
  if(listen)listen.click();await new Promise(r=>setTimeout(r,400));const listening=status();
  await new Promise(r=>setTimeout(r,2200));const afterListen=status();
  const voice=document.querySelector('[data-testid="pron-voice"]');if(voice)voice.click();await new Promise(r=>setTimeout(r,900));const recording=status();
  const circle=document.querySelector('[data-testid="pron-circle"]');if(circle)circle.click();await new Promise(r=>setTimeout(r,1800));const stopped=status();
  const voice2=document.querySelector('[data-testid="pron-voice"]');if(voice2)voice2.click();await new Promise(r=>setTimeout(r,700));const played=status();
  return{listen:!!listen,voice:!!voice,wordCount,listening,afterListen,recording,stopped,played};})()`);
  console.log(theme + ' pron361:', JSON.stringify(pron361));
  if (!pron361 || !pron361.listen || !pron361.voice || !String(pron361.listening).includes('يستمع') || !String(pron361.recording).includes('يسجّل') || String(pron361.stopped).includes('يسجّل')) failures.push(theme + ': pron361 bad ' + JSON.stringify(pron361));
  await checkShot(`pron361-${theme}`);
  await ev(`(()=>{const c=document.querySelector('[data-testid="google-ai-close"]');if(c)c.click();return !!c})()`);
  await sleep(500);

  // كلمة بنوع مجالي Bygg.: لا شارة مبهمة ولا بطاقة تحليل فارغة
  await ev(`window.dispatchEvent(new CustomEvent('snabba-open-word',{detail:{word:'Absorbator'}})); 1`);
  await sleep(1800);
  const bygg = await ev(`(()=>{const h=document.querySelector('.details-word');return {word:h?h.textContent.trim():null,badge:!!document.querySelector('[data-testid="details-type-badge"]'),analysis:!!document.querySelector('[data-testid="grammar-analysis"]'),bodyBygg:document.body.textContent.includes('Bygg')};})()`);
  console.log(theme + ' details-bygg:', JSON.stringify(bygg));
  if (!bygg || !String(bygg.word||'').toLowerCase().includes('absorbator') || bygg.badge || bygg.analysis ) failures.push(theme + ': Bygg badge/empty analysis present ' + JSON.stringify(bygg));
  await checkShot(`details-bygg-${theme}`);
  await ev(`window.dispatchEvent(new CustomEvent('snabba-study-oldest')); 1`);
  await sleep(1500);
  const studyOpened334 = await ev(`document.body.textContent.includes('Studera') && document.body.textContent.includes('مراجعة متباعدة')`);
  console.log(theme + ' reminder-study-open:', JSON.stringify(studyOpened334));
  if (!studyOpened334) failures.push(theme + ': reminder study action did not open review');
  await checkShot(`reminder-study-${theme}`);
  // 3.3.5: تأجيل التنبيه ساعة واحدة من زر إشعاره
  const snoozed335 = await ev(`(()=>{localStorage.removeItem('snabba_reminder_snooze_until');window.dispatchEvent(new CustomEvent('snabba-snooze-reminder'));const v=localStorage.getItem('snabba_reminder_snooze_until');return v?Math.round((new Date(v).getTime()-Date.now())/60000):null;})()`);
  console.log(theme + ' reminder-snooze-minutes:', JSON.stringify(snoozed335));
  if (!snoozed335 || snoozed335 < 55 || snoozed335 > 65) failures.push(theme + ': reminder snooze not one hour ' + JSON.stringify(snoozed335));
  await checkShot(`reminder-snooze-${theme}`);
  // 3.3.6: تأجيل التنبيه بمدد مختارة 15 دقيقة أو للغد
  const snoozeOpts = await ev(`(()=>{const out={};for(const opt of ['15m','tomorrow']){localStorage.removeItem('snabba_reminder_snooze_until');window.dispatchEvent(new CustomEvent('snabba-snooze-reminder',{detail:{option:opt}}));const v=localStorage.getItem('snabba_reminder_snooze_until');out[opt]=v?Math.round((new Date(v).getTime()-Date.now())/60000):null;}return out;})()`);
  console.log(theme + ' reminder-snooze-options-minutes:', JSON.stringify(snoozeOpts));
  if (!snoozeOpts || snoozeOpts['15m'] < 10 || snoozeOpts['15m'] > 20 || snoozeOpts.tomorrow < 1430 || snoozeOpts.tomorrow > 1450) failures.push(theme + ': reminder snooze options bad ' + JSON.stringify(snoozeOpts));
  await checkShot(`reminder-snooze-options-${theme}`);
  await ev(`location.reload(); 1`); await waitReady(20000);
  await ev(`location.reload(); 1`); await waitReady(20000);
  // أقسام الإعدادات أزرار حقيقية وتفتح كلها
  await clickTab('settings');
  const sectionBtns = await ev(`document.querySelectorAll('button[aria-expanded]').length`) || 0;
  if (sectionBtns < 7) failures.push(theme + ': settings sections not real buttons (' + sectionBtns + ')');
  await ev(`(()=>{document.querySelectorAll('button[aria-expanded="false"]').forEach(b=>b.click()); return 1})()`);
  await settle(5000);
  await ev(`(()=>{const b=[...document.querySelectorAll('button[aria-expanded]')].find(x=>x.textContent.includes('Ljud'));if(b&&b.getAttribute('aria-expanded')==='false')b.click();return !!b})()`);
  await sleep(900);
  const voiceSettings = await ev(`(async()=>{const sv=document.querySelector('[data-testid="voice-lang-sv"]'),ar=document.querySelector('[data-testid="voice-lang-ar"]'),rf=document.querySelector('[data-testid="voice-read-first"]');if(!sv||!ar||!rf)return {found:false};if(ar.getAttribute('aria-pressed')!=='true')ar.click();rf.click();await new Promise(r=>setTimeout(r,600));return {found:true,arPressed:document.querySelector('[data-testid="voice-lang-ar"]').getAttribute('aria-pressed'),readBefore:'x',readAfter:document.querySelector('[data-testid="voice-read-first"]').getAttribute('aria-pressed'),stored:localStorage.getItem('snabba_voice_lang'),readStored:localStorage.getItem('snabba_voice_read_first')};})()`);
  console.log(theme + ' voice350-settings:', JSON.stringify(voiceSettings));
  if (!voiceSettings || !voiceSettings.found || voiceSettings.arPressed !== 'true' || voiceSettings.readStored === null || voiceSettings.stored !== 'ar-SA') failures.push(theme + ': voice350 settings options bad ' + JSON.stringify(voiceSettings));
  await settle(5000);
  await ev(`(()=>{const b=[...document.querySelectorAll('button[aria-expanded]')].find(x=>x.textContent.includes('Inlärning')); if(b&&b.getAttribute('aria-expanded')==='false') b.click(); return !!b})()`);
  await sleep(700);
  const reminder = await ev(`(()=>{const d=document.querySelector('[data-testid="daily-reminder"]'); const c=d&&d.querySelector('input[type="checkbox"]'); const t=document.querySelector('[data-testid="reminder-time"]'); const ev2=document.querySelector('[data-testid="evening-reminder"]'); const ec=ev2&&ev2.querySelector('input[type="checkbox"]'); const et=document.querySelector('[data-testid="reminder-evening-time"]'); return d?{found:true,checked:c?c.checked:null,note:d.textContent.includes('مطفأ افتراضياً'),time:t?t.value:null,eveningChecked:ec?ec.checked:null,eveningTime:et?et.value:null}:null;})()`);
  console.log(theme + ' daily-reminder:', JSON.stringify(reminder));
  const reminderDays330 = await ev(`(()=>{const chips=[...document.querySelectorAll('[data-testid^="reminder-day-"]')]; return {count:chips.length, pressed:chips.filter(c=>c.getAttribute('aria-pressed')==='true').length};})()`);
  console.log(theme + ' reminder-days:', JSON.stringify(reminderDays330));
  if (!reminderDays330 || reminderDays330.count !== 7 || reminderDays330.pressed !== 7) failures.push(theme + ': reminder day chips ' + JSON.stringify(reminderDays330));
  // 3.3.1: «فقط إن وُجد مستحق» مطفأ افتراضياً، واختصارا أيام العمل ونهاية الأسبوع
  const onlyDue331 = await ev(`(()=>{const d=document.querySelector('[data-testid="reminder-only-due"]');const c=d&&d.querySelector('input[type="checkbox"]');return d?{found:true,checked:c?c.checked:null,note:d.textContent.includes('مطفأ افتراضياً')}:null;})()`);
  console.log(theme + ' reminder-only-due:', JSON.stringify(onlyDue331));
  if (!onlyDue331 || !onlyDue331.found || onlyDue331.checked !== false || !onlyDue331.note) failures.push(theme + ': reminder only-due missing/not off ' + JSON.stringify(onlyDue331));
  // 3.3.7: تأجيل التنبيه بوقت مختار من منتقي الوقت
  const snoozeAt337 = await ev(`(()=>{const inp=document.querySelector('[data-testid="snooze-time"]');const btn=document.querySelector('[data-testid="snooze-at-button"]');if(!inp||!btn)return null;const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set;set.call(inp,'18:30');inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));btn.scrollIntoView();btn.click();return {value:inp.value};})()`);
  await sleep(700);
  const snoozeAtState = await ev(`(()=>{const m=document.querySelector('[data-testid="snooze-at-msg"]');const v=localStorage.getItem('snabba_reminder_snooze_until');return {msg:m?m.textContent.trim():null,until:v,hour:v?new Date(v).getHours():null,minute:v?new Date(v).getMinutes():null};})()`);
  console.log(theme + ' reminder-snooze-at:', JSON.stringify({snoozeAt337,snoozeAtState}));
  if (!snoozeAtState || snoozeAtState.hour !== 18 || snoozeAtState.minute !== 30 || !String(snoozeAtState.msg||'').includes('18:30')) failures.push(theme + ': snooze at chosen time failed ' + JSON.stringify(snoozeAtState));
  await checkShot(`reminder-snooze-at-${theme}`);
  for (const [preset, pressed] of [['workdays', 5], ['weekend', 2], ['all', 7]]) {
    await ev(`(()=>{const b=document.querySelector('[data-testid="reminder-days-${preset}"]');b&&b.scrollIntoView();b&&b.click();return !!b})()`);
    await sleep(600);
    const presetState = await ev(`(()=>{const chips=[...document.querySelectorAll('[data-testid^="reminder-day-"]')].filter(c=>/^reminder-day-[0-9]$/.test(c.getAttribute('data-testid')));const b=document.querySelector('[data-testid="reminder-days-${preset}"]');return {pressed:chips.filter(c=>c.getAttribute('aria-pressed')==='true').length,presetPressed:b?b.getAttribute('aria-pressed'):null};})()`);
    console.log(theme + ' reminder-days-' + preset + ':', JSON.stringify(presetState));
    if (!presetState || presetState.pressed !== pressed || presetState.presetPressed !== 'true') failures.push(theme + ': reminder preset ' + preset + ' ' + JSON.stringify(presetState));
  }
  if (!reminder || !reminder.found || reminder.checked !== false || !reminder.note || !/^\d{2}:\d{2}$/.test(reminder.time || '') || reminder.eveningChecked !== false || !/^\d{2}:\d{2}$/.test(reminder.eveningTime || '')) failures.push(theme + ': daily/evening reminder missing/not off ' + JSON.stringify(reminder));
  // 3.3.8 إضافة: حقول البحث الاثنا عشر في معلومات بالعربية أولاً
  await ev(`(()=>{const b=[...document.querySelectorAll('button[aria-expanded]')].find(x=>x.textContent.includes('Information')||x.textContent.includes('معلومات'));if(b&&b.getAttribute('aria-expanded')==='false')b.click();return !!b})()`);
  await sleep(700);
  const fieldsInfo = await ev(`(()=>{const el=document.querySelector('[data-testid="search-fields-info"]');if(!el)return null;el.scrollIntoView();return {dir:el.getAttribute('dir'),text:el.textContent.replace(/\\s+/g,' ').trim()};})()`);
  console.log(theme + ' search-fields-info:', JSON.stringify(fieldsInfo));
  const sevenFields = ['الكلمة السويدية','التعريف السويدي','الصيغ والتصريف','الترجمة العربية ومعناها الموسع','جملة المثال السويدية وترجمتها العربية','الجذر العربي الثلاثي','المرادفات والأضداد','الكلمات المركبة المفككة','العبارات متعددة الكلمات','المصطلحات العامية','العبارات الإسلامية','قوائم المواقف'];
  if (!fieldsInfo || fieldsInfo.dir !== 'rtl' || sevenFields.some(f=>!fieldsInfo.text.includes(f))) failures.push(theme + ': twelve search fields info bad ' + JSON.stringify(fieldsInfo));
  // 3.3.9: تذكير بعبارة إسلامية من المفضلة مطفأ افتراضياً بوقت مختار وحد الويب مكتوب
  await ev(`(()=>{const b=[...document.querySelectorAll('button[aria-expanded]')].find(x=>x.textContent.includes('Inlärning'));if(b&&b.getAttribute('aria-expanded')==='false')b.click();return !!b})()`);
  await sleep(700);
  const islReminder = await ev(`(()=>{const d=document.querySelector('[data-testid="islamic-fav-reminder"]');const c=d&&d.querySelector('input[type="checkbox"]');const t=document.querySelector('[data-testid="islamic-fav-reminder-time"]');if(d)d.scrollIntoView();return d?{found:true,checked:c?c.checked:null,time:t?t.value:null,note:d.textContent.includes('مطفأ افتراضياً'),web:d.textContent.includes('على الويب يظهر عند فتح الصفحة')}:null;})()`);
  console.log(theme + ' islamic-fav-reminder:', JSON.stringify(islReminder));
  if (!islReminder || !islReminder.found || islReminder.checked !== false || !/^\d{2}:\d{2}$/.test(islReminder.time||'') || !islReminder.note || !islReminder.web) failures.push(theme + ': islamic fav reminder missing/not off ' + JSON.stringify(islReminder));
  await checkShot(`islamic-fav-reminder-${theme}`);
  await checkShot(`search-fields-info-${theme}`);
  await checkShot(`settings-open-${theme}`);
  await checkScrollEnd(`settings-open-${theme}`);
  // كل لعبة من الألعاب الـ19 بالوضعين
  await clickTab('games');
  const gameCount = await ev("document.querySelectorAll('.games-view-card').length") || 0;
  if (gameCount !== 19) failures.push(`${theme}: expected 19 games, found ${gameCount}`);
  for (let i = 0; i < gameCount; i++) {
    const opened = await ev(`(()=>{const c=document.querySelectorAll('.games-view-card')[${i}]; if(!c) return false; c.scrollIntoView(); c.click(); return true})()`);
    await sleep(1100);
    if (!opened) { failures.push(`game-${i + 1}-${theme}: card not found`); continue; }
    await checkShot(`game-${String(i + 1).padStart(2, '0')}-${theme}`);
    await checkScrollEnd(`game-${String(i + 1).padStart(2, '0')}-${theme}`);
    await clickTab('search'); await clickTab('games');
  }
  // شاشات التعلّم الفرعية الأربع
  await clickTab('learn');
  const learnNames = ['quran', 'asma', 'ordsprak', 'cognates'];
  for (let i = 0; i < learnNames.length; i++) {
    const opened = await ev(`(()=>{const c=document.querySelectorAll('.quick-btn')[${i}]; if(!c) return false; c.scrollIntoView(); c.click(); return true})()`);
    await sleep(1100);
    if (!opened) { failures.push(`learn-${learnNames[i]}-${theme}: quick button not found`); continue; }
    await checkShot(`learn-${learnNames[i]}-${theme}`);
    await checkScrollEnd(`learn-${learnNames[i]}-${theme}`);
    await clickTab('search'); await clickTab('learn');
  }
}
// آيباد (3.1.7): عمودان/ثلاثة وحد عرض وشريط سفلي مناسب، بلا قص أفقي
const IPAD_MEASURE = `(() => {
  const cols = sel => [...new Set([...document.querySelectorAll(sel)].slice(0, 12).map(e => Math.round(e.getBoundingClientRect().left)))].length;
  const dock = document.querySelector('.app-dock')?.getBoundingClientRect();
  return { vw: innerWidth, bodyW: Math.round(document.body.getBoundingClientRect().width),
    dockW: dock ? Math.round(dock.width) : 0,
    smartCols: cols('.smart-card'), gameCols: cols('.games-view-card'), lessonCols: cols('.lesson-card') };
})()`;
for (const theme of (CHANGED362 ? [] : ['light', 'dark'])) {
  await send('Emulation.setTouchEmulationEnabled', { enabled: false });
  await send('Emulation.clearDeviceMetricsOverride');
  await send('Emulation.setDeviceMetricsOverride', { width: 820, height: 1180, deviceScaleFactor: 1, mobile: true });
  await send('Page.navigate', { url: 'http://127.0.0.1:8907/' });
  await waitReady(20000);
  await ev("localStorage.setItem('theme','" + theme + "'); location.reload(); 1"); await waitReady(20000);
  for (const [orient, w, h] of [['portrait', 820, 1180], ['landscape', 1180, 820]]) {
    if (theme === 'dark' && orient === 'landscape') continue;
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
    await sleep(700);
    await clickTab('home');
    await checkShot(`ipad-${orient}-home-${theme}`);
    let m = await ev(IPAD_MEASURE);
    if (m.dockW < 560) failures.push(`ipad-${orient}-${theme}: dock too small ${m.dockW}`);
    if (m.bodyW < (orient === 'portrait' ? 800 : 1000)) failures.push(`ipad-${orient}-${theme}: content too narrow ${m.bodyW}`);
    await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,'hus'); inp.dispatchEvent(new Event('input',{bubbles:true})); return !!inp})()`);
    await settle(7000);
    await checkShot(`ipad-${orient}-search-${theme}`);
    m = await ev(IPAD_MEASURE);
    if (m.smartCols < 2) failures.push(`ipad-${orient}-${theme}: search not multi-column (${m.smartCols})`);
    await ev(`(()=>{const inp=document.querySelector('input[type="text"]'); const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set; set.call(inp,''); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1})()`);
    await sleep(600);
    await clickTab('games');
    await checkShot(`ipad-${orient}-games-${theme}`);
    m = await ev(IPAD_MEASURE);
    if (m.gameCols < 3) failures.push(`ipad-${orient}-${theme}: games columns ${m.gameCols}`);
    await clickTab('learn');
    await checkShot(`ipad-${orient}-learn-${theme}`);
    m = await ev(IPAD_MEASURE);
    if (m.lessonCols < 2) failures.push(`ipad-${orient}-${theme}: lessons not multi-column (${m.lessonCols})`);
    await clickTab('settings');
    await checkShot(`ipad-${orient}-settings-${theme}`);
  }
}
// فحص لمس UnblockMe أخيراً: محاكاة اللمس تشوّه منفذ الشاشات التالية
await send('Emulation.setDeviceMetricsOverride', { width: 430, height: 932, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: 'http://127.0.0.1:8907/' });
await waitReady(20000);
await ev("localStorage.setItem('theme','light'); location.reload(); 1"); await waitReady(20000);
await checkUnblockTouch('final');
ws.close(); chrome.kill(); server.close();
if (failures.length) { console.error('QUALITY GATE FAILED:\n' + failures.join('\n')); process.exit(1); }
console.log('quality gate passed, shots in quality-shots/');
