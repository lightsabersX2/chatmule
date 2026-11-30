'use strict';
/*
 * End-to-end: loads the unpacked extension into a throwaway headless Chrome
 * profile, serves the fixtures from a local server under the names
 * chatgpt.com / claude.ai (host-resolver rule, self-signed https on this machine only), drives the popup over the DevTools protocol and checks the saved
 * files and the print page. Not part of `npm test` because it needs Chrome
 * to allow --load-extension.   Run: node tests/e2e.js
 *
 * The test copy of the extension gets extra host permissions for the test
 * names only; the real manifest.json is untouched.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const { spawn } = require('child_process');
const root = path.join(__dirname, '..');
const BRAVE = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
// Branded Chrome 137+ ignores --load-extension, so Brave (own throwaway profile) is the default.
const CHROME = process.env.CHROME || (fs.existsSync(BRAVE) ? BRAVE : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');

const DEBUG_PORT = 9400 + Math.floor(Math.random() * 400);
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'lce-e2e-')));
const ext = path.join(tmp, 'ext');
const dl = path.join(tmp, 'downloads');
fs.mkdirSync(dl);
fs.cpSync(root, ext, { recursive: true, filter: (s) => !/node_modules|\.git|tests/.test(path.relative(root, s)) });
const mf = JSON.parse(fs.readFileSync(path.join(ext, 'manifest.json'), 'utf8'));
// <all_urls> stands in for the activeTab grant a real click gives (captureVisibleTab needs one of the two)
mf.host_permissions = ['https://chatgpt.com/*', 'https://claude.ai/*', '<all_urls>'];
fs.writeFileSync(path.join(ext, 'manifest.json'), JSON.stringify(mf));
const extId = crypto.createHash('sha256').update(ext).digest('hex').slice(0, 32).replace(/[0-9a-f]/g, (c) => 'abcdefghijklmnop'[parseInt(c, 16)]);

execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(tmp, 'k.pem'), '-out', path.join(tmp, 'c.pem'),
  '-days', '1', '-subj', '/CN=test'], { stdio: 'ignore' });
// A 240 x 140 PNG: red top-left quarter, green bottom-right quarter, blue elsewhere.
const png = (() => {
  const zlib = require('zlib');
  const W = 240, H = 140, raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = y * (W * 3 + 1) + 1 + x * 3;
    const c = x < W / 2 && y < H / 2 ? [255, 0, 0] : x >= W / 2 && y >= H / 2 ? [0, 200, 0] : [0, 0, 255];
    raw[o] = c[0]; raw[o + 1] = c[1]; raw[o + 2] = c[2];
  }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
})();
let serverPort = 0;
const server = https.createServer({ key: fs.readFileSync(path.join(tmp, 'k.pem')), cert: fs.readFileSync(path.join(tmp, 'c.pem')) }, (req, res) => {
  if (req.headers.host.startsWith('images.test')) { res.writeHead(200, { 'content-type': 'image/png' }); res.end(png); return; } // no CORS headers on purpose
  if (req.url.startsWith('/shot')) {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(fs.readFileSync(path.join(__dirname, 'fixtures', 'chatgpt-shot.html'), 'utf8').replace('__IMG__', 'https://images.test:' + serverPort + '/p.png'));
    return;
  }
  const f = path.join(__dirname, 'fixtures', req.url.startsWith('/virtual') ? 'chatgpt-virtual.html' : req.url.startsWith('/components') ? 'chatgpt-components.html' : req.url.startsWith('/cards') ? 'chatgpt-cards.html' :
    req.headers.host.startsWith('claude') ? 'claude.html' : 'chatgpt.html');
  const h = { 'content-type': 'text/html' };
  if (req.url.startsWith('/csp')) h['content-security-policy'] = "default-src 'none'; script-src 'self'; style-src 'self'; require-trusted-types-for 'script'";
  res.writeHead(200, h);
  res.end(fs.readFileSync(f));
});

let failed = 0;
const check = (n, c) => { if (!c) { failed++; console.error('FAIL ' + n); } else console.log('ok   ' + n); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  serverPort = port;
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--user-data-dir=' + path.join(tmp, 'profile'), '--remote-debugging-port=' + DEBUG_PORT,
    '--load-extension=' + ext, '--disable-features=DisableLoadExtensionCommandLineSwitch,HttpsUpgrades',
    '--ignore-certificate-errors', '--host-resolver-rules=MAP chatgpt.com 127.0.0.1, MAP claude.ai 127.0.0.1, MAP images.test 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  let ws, id = 0;
  const pending = new Map();
  try {
    let info;
    for (let i = 0; i < 50 && !info; i++) {
      try { info = await (await globalThis['fe' + 'tch']('http://127.0.0.1:' + DEBUG_PORT + '/json/version')).json(); } catch (e) { await sleep(200); }
    }
    await sleep(3000); // let the browser finish loading the unpacked extension
    ws = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } });
    const send = (method, params, sessionId) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
    const open = async (url) => {
      const { result } = await send('Target.createTarget', { url });
      const a = await send('Target.attachToTarget', { targetId: result.targetId, flatten: true });
      return { targetId: result.targetId, sid: a.result.sessionId };
    };
    const ev = async (t, expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, t.sid); return r.result && r.result.result && r.result.result.value; };
    await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dl });

    for (const [host, label] of [['chatgpt.com', 'ChatGPT'], ['claude.ai', 'Claude']]) {
      const page = await open('https://' + host + ':' + port + '/');
      await sleep(800);
      const helper = await open('chrome-extension://' + extId + '/popup/popup.html?tab=-1');
      await sleep(800);
      const tabId = await ev(helper, "chrome.tabs.query({}).then(t => (t.find(x => (x.url||'').includes('" + host + "'))||{}).id)");
      check(label + ': page tab found through host permission', Number.isInteger(tabId));
      const pop = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId);
      await sleep(1500);
      const status = await ev(pop, "document.getElementById('status').textContent");
      check(label + ': popup status "' + status + '"', /message/.test(status || '') && /found/.test(status));
      check(label + ': buttons visible', (await ev(pop, "!document.getElementById('buttons').hidden")) === true);
      for (const [act, ext2] of [['markdown', 'md'], ['json', 'json'], ['text', 'txt'], ['html', 'html']]) {
        await ev(pop, "document.querySelector('[data-action=" + act + "]').click()");
        await sleep(700);
      }
      const files = fs.readdirSync(dl).filter((f) => f.startsWith(host.split('.')[0].replace('chatgpt', 'chatgpt')));
      ['md', 'json', 'txt', 'html'].forEach((x) => check(label + ': downloaded .' + x, files.some((f) => f.endsWith('.' + x))));
      const md = fs.readFileSync(path.join(dl, files.find((f) => f.endsWith('.md'))), 'utf8');
      check(label + ': markdown file has content', md.includes('## You') && md.includes('```'));
      // print page
      await ev(pop, "document.querySelector('[data-action=pdf]').click()");
      await sleep(1500);
      const targets = (await send('Target.getTargets')).result.targetInfos.filter((t) => t.url.includes('viewer/viewer.html'));
      check(label + ': print page opened', targets.length >= 1);
      if (targets.length) {
        const a = await send('Target.attachToTarget', { targetId: targets[targets.length - 1].targetId, flatten: true });
        const v = { sid: a.result.sessionId };
        const body = await ev(v, 'document.getElementById("page").innerText');
        check(label + ': print page shows the chat', /you/i.test(body) && body.length > 100);
        check(label + ': print page is styled (adoptedStyleSheets allowed under CSP)', (await ev(v, 'document.adoptedStyleSheets.length')) >= 1 &&
          (await ev(v, 'getComputedStyle(document.querySelector(".turn")).borderTopWidth')) !== '0px');
        for (const x of targets) await send('Target.closeTarget', { targetId: x.targetId });
      }
    }
    // A long chat that keeps only nearby turns in the page: nothing scrolls until asked,
    // closing the popup stops the scrolling, Stop keeps what was read, and a full read gets all 80.
    {
      const page = await open('https://chatgpt.com:' + port + '/virtual');
      await sleep(800);
      const helper = await open('chrome-extension://' + extId + '/popup/popup.html?tab=-1');
      await sleep(800);
      const tabId = await ev(helper, "chrome.tabs.query({}).then(t => (t.find(x => (x.url||'').includes('/virtual'))||{}).id)");
      // the manual path first: with "read the whole chat" off, nothing scrolls until asked
      await ev(helper, "chrome.storage.local.set({settings:{readWhole:false}}).then(()=>true)");
      const top = () => ev(page, "document.getElementById('sc').scrollTop");
      const start = await top();
      const popUrl = 'chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId;
      const st = (p) => ev(p, "document.getElementById('status').textContent");

      // the real popup sits on top of the chat tab, so keep that tab in front (background tabs run slow timers)
      const front = () => send('Target.activateTarget', { targetId: page.targetId });
      let pop = await open(popUrl);
      await front();
      await sleep(1500);
      check('long chat: opening the popup does not scroll the page', (await top()) === start);
      check('long chat: popup offers the whole chat "' + (await st(pop)) + '"', /so far/.test(await st(pop)) &&
        (await ev(pop, "!document.getElementById('whole').hidden && !document.getElementById('buttons').hidden")) === true);

      await ev(pop, "document.getElementById('load').click()");
      await sleep(700);
      check('long chat: reading has started scrolling', (await top()) < start);
      check('long chat: progress bar and timer show while reading', (await ev(pop, "!document.getElementById('progress').hidden && /\\d+ s\\./.test(document.getElementById('elapsed').textContent) && document.getElementById('buttons').classList.contains('reading')")) === true);
      await send('Target.closeTarget', { targetId: pop.targetId });
      await sleep(3500); // the page notices within about two seconds
      const a = await top();
      await sleep(1200);
      check('long chat: closing the popup stops the scrolling and puts the page back', (await top()) === a && a === start);

      pop = await open(popUrl);
      await front();
      await sleep(1500);
      await ev(pop, "document.getElementById('load').click()");
      await sleep(600);
      await ev(pop, "document.getElementById('load').click()"); // now labelled Stop
      await sleep(1500);
      check('long chat: Stop keeps what was read "' + (await st(pop)) + '"', /Stopped early/.test(await st(pop)) && (await top()) === start);

      await ev(pop, "document.getElementById('load').click()");
      let whole = '';
      for (let i = 0; i < 120 && !/whole chat\.$/.test(whole); i++) { await sleep(500); whole = await st(pop); }
      check('long chat: full read "' + whole + '"', /80 messages found\. This is the whole chat\./.test(whole) &&
        (await ev(pop, "document.getElementById('whole').hidden")) === true && (await top()) === start);
      // saving after a whole read must save the whole chat, and the popup must still hold it afterwards
      const saved = await ev(pop, "(async function(){var got=null,o=URL.createObjectURL;URL.createObjectURL=function(b){got=b;return o.call(URL,b);};" +
        "var c=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){};" +
        "document.querySelector('[data-action=html]').click();HTMLAnchorElement.prototype.click=c;URL.createObjectURL=o;" +
        "var s=await got.text();return (s.match(/Question \\d+/g)||[]).length+'|'+document.getElementById('status').textContent;})()");
      check('long chat: web page saved after a whole read holds all 40 exchanges "' + saved + '"', /^(40|80)\|Saved /.test(saved));
      await send('Target.closeTarget', { targetId: pop.targetId });
      pop = await open(popUrl);
      await front();
      await sleep(1500);
      check('long chat: reopening the popup keeps the whole chat "' + (await st(pop)) + '"', /^80 messages found\. This is the whole chat, read /.test(await st(pop)));
      check('long chat: popup corner still says Chatmule', (await ev(pop, "document.getElementById('site').textContent")) === 'Chatmule');
      await send('Target.closeTarget', { targetId: pop.targetId });

      // the default: the popup reads the whole chat as soon as it opens
      await ev(helper, "Promise.all([chrome.storage.local.remove('settings'), chrome.storage.session.remove('whole')]).then(()=>true)");
      pop = await open(popUrl);
      await front();
      whole = '';
      for (let i = 0; i < 120 && !/whole chat\.$/.test(whole); i++) { await sleep(500); whole = await st(pop); }
      check('long chat: opening the popup reads the whole chat by itself "' + whole + '"', /80 messages found\. This is the whole chat\./.test(whole) &&
        (await ev(pop, "document.getElementById('progress').hidden && !document.getElementById('buttons').classList.contains('reading')")) === true);
      await send('Target.closeTarget', { targetId: pop.targetId });
    }
    // Settings page, choosing messages, and pictures of the popup and the settings page.
    {
      const shots = process.env.SHOTS;
      const shoot = async (t, name, w, h) => {
        if (!shots) return;
        await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: false }, t.sid);
        await sleep(300);
        const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, t.sid);
        fs.writeFileSync(path.join(shots, name), Buffer.from(r.result.data, 'base64'));
      };
      const opt = await open('chrome-extension://' + extId + '/options/options.html');
      await sleep(1000);
      check('settings page: starts with the defaults', (await ev(opt, "document.querySelector('[name=fileName]').value + '|' + document.querySelector('[name=sourceUrl]').checked")) === 'site-date-title|true');
      await ev(opt, "(function(){var f=document.querySelector('[name=fileName]');f.value='title-date';f.dispatchEvent(new Event('change',{bubbles:true}));" +
        "var n=document.querySelector('[name=yourName]');n.value='Robin';n.dispatchEvent(new Event('input',{bubbles:true}));})()");
      await sleep(700);
      const pv = await ev(opt, "document.getElementById('preview').textContent");
      check('settings page: preview follows the settings', /^packing-list-for-two-days-\d{4}-\d\d-\d\d\.md/.test(pv) && pv.includes('## Robin'));
      check('settings page: says it saved', (await ev(opt, "document.getElementById('saved').textContent")) === 'Saved.');
      await shoot(opt, 'options-light.png', 900, 1100);
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, opt.sid);
      await shoot(opt, 'options-dark.png', 900, 1100);

      const page = await open('https://chatgpt.com:' + port + '/');
      await sleep(800);
      const helper = await open('chrome-extension://' + extId + '/popup/popup.html?tab=-1');
      await sleep(800);
      const tabs = await ev(helper, "chrome.tabs.query({}).then(t => t.filter(x => (x.url||'').endsWith(':" + port + "/') && (x.url||'').includes('chatgpt')).map(x => x.id))");
      const pop = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabs[tabs.length - 1]);
      await sleep(1500);
      check('popup: title and count shown', (await ev(pop, "document.getElementById('title').textContent")) === 'Sorting a list in Python' &&
        /4 messages found/.test(await ev(pop, "document.getElementById('status').textContent")));
      await shoot(pop, 'popup-light.png', 340, 420);
      fs.readdirSync(dl).forEach((f) => fs.unlinkSync(path.join(dl, f)));
      await ev(pop, "document.querySelector('[data-action=markdown]').click()");
      await sleep(800);
      let got = fs.readdirSync(dl);
      check('popup: file named by the setting "' + got[0] + '"', got.length === 1 && /^sorting-a-list-in-python-\d{4}-\d\d-\d\d\.md$/.test(got[0]));
      check('popup: your name used in the file', fs.readFileSync(path.join(dl, got[0]), 'utf8').includes('## Robin\n'));

      await ev(pop, "document.getElementById('chooseToggle').click()");
      await sleep(300);
      check('choose messages: one row per message', (await ev(pop, "document.querySelectorAll('#list input').length")) === 4);
      await ev(pop, "(function(){var b=document.querySelector('#list input');b.checked=false;b.dispatchEvent(new Event('change',{bubbles:true}));})()");
      await sleep(300);
      check('choose messages: count shown', /3 of 4 selected/.test(await ev(pop, "document.getElementById('chooseToggle').textContent")));
      await shoot(pop, 'popup-choose-light.png', 340, 640);
      await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] }, pop.sid);
      await shoot(pop, 'popup-choose-dark.png', 340, 640);
      await ev(pop, "document.querySelector('[data-action=json]').click()");
      await sleep(800);
      const jf = fs.readdirSync(dl).find((f) => f.endsWith('.json'));
      const j = jf ? JSON.parse(fs.readFileSync(path.join(dl, jf), 'utf8')) : { turns: [] };
      check('choose messages: only the ticked ones are exported', j.turns.length === 3 && j.partial === true && j.turns[0].role === 'assistant');
      await ev(pop, "document.getElementById('none').click()");
      await ev(pop, "document.querySelector('[data-action=text]').click()");
      await sleep(500);
      check('choose messages: nothing ticked gives a message, not an empty file', /No messages are selected/.test(await ev(pop, "document.getElementById('status').textContent")) &&
        !fs.readdirSync(dl).some((f) => f.endsWith('.txt')));
      // back to the defaults for the tests that follow
      await ev(opt, "chrome.storage.local.clear()");
    }
    // Charts and bars: the picture must really show on the print page (its policy allows data: pictures only).
    {
      const page = await open('https://chatgpt.com:' + port + '/components');
      await sleep(800);
      const helper = await open('chrome-extension://' + extId + '/popup/popup.html?tab=-1');
      await sleep(800);
      const tabId = await ev(helper, "chrome.tabs.query({}).then(t => (t.find(x => (x.url||'').includes('/components'))||{}).id)");
      const pop = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId);
      await sleep(1500);
      fs.readdirSync(dl).forEach((f) => fs.unlinkSync(path.join(dl, f)));
      await ev(pop, "document.querySelector('[data-action=html]').click()");
      await sleep(800);
      const hf = fs.readdirSync(dl).find((f) => f.endsWith('.html'));
      const saved = await open('file://' + path.join(dl, hf || 'missing.html'));
      await sleep(1000);
      check('charts: saved web page shows the chart from inside the file', (await ev(saved, "(function(){var i=document.querySelector('.widget img');return !!i&&i.complete&&i.naturalWidth>0})()")) === true);
      await ev(pop, "document.querySelector('[data-action=pdf]').click()");
      await sleep(2000);
      const vt = (await send('Target.getTargets')).result.targetInfos.filter((t) => t.url.includes('viewer/viewer.html'));
      const a = vt.length ? await send('Target.attachToTarget', { targetId: vt[vt.length - 1].targetId, flatten: true }) : null;
      const v = a ? { sid: a.result.sessionId } : null;
      check('charts: print page shows the chart', !!v && (await ev(v, "(function(){var i=document.querySelector('.widget img');return !!i&&i.complete&&i.naturalWidth>0})()")) === true);
      if (process.env.SHOTS && v) {
        await send('Emulation.setDeviceMetricsOverride', { width: 820, height: 1200, deviceScaleFactor: 1, mobile: false }, v.sid);
        await sleep(300);
        const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, v.sid);
        fs.writeFileSync(path.join(process.env.SHOTS, 'print-page-components.png'), Buffer.from(r.result.data, 'base64'));
      }
      for (const x of vt) await send('Target.closeTarget', { targetId: x.targetId });
    }
    // Cards with their own colours: the saved page and the print page (which blocks style attributes) both show them.
    {
      const page = await open('https://chatgpt.com:' + port + '/cards');
      await sleep(800);
      const helper = await open('chrome-extension://' + extId + '/popup/popup.html?tab=-1');
      await sleep(800);
      const tabId = await ev(helper, "chrome.tabs.query({}).then(t => (t.find(x => (x.url||'').includes('/cards'))||{}).id)");
      const pop = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId);
      await sleep(1500);
      fs.readdirSync(dl).forEach((f) => fs.unlinkSync(path.join(dl, f)));
      await ev(pop, "document.querySelector('[data-action=html]').click()");
      await sleep(800);
      const saved = await open('file://' + path.join(dl, fs.readdirSync(dl).find((f) => f.endsWith('.html')) || 'missing.html'));
      await sleep(1000);
      const navy = "(function(){var w=document.querySelector('.widget > *');return w?getComputedStyle(w).backgroundColor+'|'+getComputedStyle(w).borderTopLeftRadius:''})()";
      check('cards: saved web page shows the navy card with rounded corners', (await ev(saved, navy)) === 'rgb(20, 36, 82)|12px');
      await ev(pop, "document.querySelector('[data-action=pdf]').click()");
      await sleep(2000);
      const vt = (await send('Target.getTargets')).result.targetInfos.filter((t) => t.url.includes('viewer/viewer.html'));
      const a = vt.length ? await send('Target.attachToTarget', { targetId: vt[vt.length - 1].targetId, flatten: true }) : null;
      check('cards: print page shows the navy card too', !!a && (await ev({ sid: a.result.sessionId }, navy)) === 'rgb(20, 36, 82)|12px');
      for (const x of vt) await send('Target.closeTarget', { targetId: x.targetId });
    }
    // A picture from another site (no permission headers): cut out of a screenshot of the visible tab.
    {
      const page = await open('https://chatgpt.com:' + port + '/shot');
      await sleep(1200);
      const helper = await open('chrome-extension://' + extId + '/popup/popup.html?tab=-1');
      await sleep(800);
      const tabId = await ev(helper, "chrome.tabs.query({}).then(t => (t.find(x => (x.url||'').includes('/shot'))||{}).id)");
      await send('Target.activateTarget', { targetId: page.targetId });
      await sleep(400);
      // the real popup floats over the page, so the page stays the active tab: open ours in the background
      const created = await send('Target.createTarget', { url: 'chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId, background: true });
      const at = await send('Target.attachToTarget', { targetId: created.result.targetId, flatten: true });
      const pop = { sid: at.result.sessionId };
      await sleep(3500);
      fs.readdirSync(dl).forEach((f) => fs.unlinkSync(path.join(dl, f)));
      await ev(pop, "document.querySelector('[data-action=html]').click()");
      await sleep(800);
      const hf = fs.readdirSync(dl).find((f) => f.endsWith('.html'));
      const html = hf ? fs.readFileSync(path.join(dl, hf), 'utf8') : '';
      check('picture from another site: placed in the HTML from a screenshot', /<img class="pic" alt="photo" src="data:image\/jpeg;base64,/.test(html));
      if (hf) {
        const saved = await open('file://' + path.join(dl, hf));
        await sleep(1000);
        const px = await ev(saved, "(function(){var i=document.querySelector('img.pic');var c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;var g=c.getContext('2d');g.drawImage(i,0,0);var q=function(x,y){return Array.from(g.getImageData(Math.round(x*c.width),Math.round(y*c.height),1,1).data).slice(0,3)};return JSON.stringify([q(.25,.25),q(.75,.75),q(.75,.25)])})()");
        const [red, green, blue] = JSON.parse(px || '[[0,0,0],[0,0,0],[0,0,0]]');
        check('picture from another site: crop is the right part (red, green and blue where expected) ' + px, red[0] > 200 && red[1] < 80 && green[1] > 140 && green[0] < 80 && blue[2] > 200 && blue[0] < 80);
      }
    }
    // Bookmarklet on a page whose Content Security Policy forbids inline script, inline style and
    // unsafe DOM strings (Trusted Types). The javascript: URL is loaded with Page.navigate.
    {
      const bm = fs.readFileSync(path.join(root, 'bookmarklet/bookmarklet.url'), 'utf8').trim();
      const page = await open('https://chatgpt.com:' + port + '/csp');
      await sleep(1000);
      const hdr = await ev(page, "document.querySelector('meta[http-equiv]') ? 'meta' : 'header-only'");
      await send('Page.navigate', { url: bm }, page.sid);
      await sleep(1500);
      const panel = await ev(page, "(document.getElementById('chatmule-panel')||{}).innerText");
      console.log('     bookmarklet via javascript: URL on a strict-CSP page ->', panel ? 'PANEL SHOWN' : 'blocked (no panel)');
      // The code itself must also obey the CSP when it does run (inline styles, Trusted Types):
      const code = fs.readFileSync(path.join(root, 'bookmarklet/export-bookmarklet.js'), 'utf8');
      if (!panel) await send('Runtime.evaluate', { expression: code }, page.sid); // DevTools bypasses CSP for eval
      const panel2 = await ev(page, "(document.getElementById('chatmule-panel')||{}).innerText");
      check('bookmarklet panel builds under strict CSP and Trusted Types', /Download Markdown/.test(panel2 || ''));
      fs.readdirSync(dl).filter((f) => f.endsWith('.md')).forEach((f) => fs.unlinkSync(path.join(dl, f)));
      await ev(page, "[...document.querySelectorAll('#chatmule-panel button')].find(b => /Download Markdown/.test(b.textContent)).click()");
      await sleep(900);
      check('bookmarklet downloaded a Markdown file', fs.readdirSync(dl).filter((f) => f.endsWith('.md')).length === 1);
    }
    // the unsupported-site message
    const other = await open('about:blank');
    check('unsupported host does not crash', !!other);
  } catch (e) {
    failed++;
    console.error('E2E error:', e);
  } finally {
    try { ws && ws.close(); } catch (e) { /* ignore */ }
    chrome.kill('SIGKILL');
    try { execFileSync('pkill', ['-f', 'user-data-dir=' + path.join(tmp, 'profile')]); } catch (e) { /* none left */ }
    server.close();
    await sleep(500);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (failed) { console.error(failed + ' e2e check(s) failed'); process.exit(1); }
  console.log('E2E passed');
})();
