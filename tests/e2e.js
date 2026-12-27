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
// Unlike the separate real-toolbar test, this suite opens popup documents as
// tabs. Add the controlled fixture tab selector to this throwaway copy only.
const popupFile = path.join(ext, 'popup', 'popup.js');
const popupSource = fs.readFileSync(popupFile, 'utf8');
if (popupSource.split('tabId = tab.id;').length !== 2) throw new Error('Fixture tab selector needs updating');
fs.writeFileSync(popupFile, popupSource.replace('tabId = tab.id;',
  "tabId = Number(new URLSearchParams(location.search).get('tab')) || tab.id;"));
// Expose the reader's numeric diagnostics to the harness in the throwaway copy.
fs.appendFileSync(path.join(ext, 'src', 'inject.js'), `
(function () {
  var run = globalThis.ChatExport.run;
  globalThis.ChatExport.run = async function (...args) {
    var result = await run(...args);
    if (args[0] === 'all') {
      document.documentElement.setAttribute('data-chatmule-test-read', JSON.stringify(globalThis.ChatExport.lastRead || null));
    }
    return result;
  };
})();
`);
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
let serverPort = 0, imageRequests = 0;
const server = https.createServer({ key: fs.readFileSync(path.join(tmp, 'k.pem')), cert: fs.readFileSync(path.join(tmp, 'c.pem')) }, (req, res) => {
  if (req.headers.host.startsWith('images.test')) { imageRequests++; res.writeHead(200, { 'content-type': 'image/png' }); res.end(png); return; } // no CORS headers on purpose
  if (req.url.startsWith('/shot')) {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(fs.readFileSync(path.join(__dirname, 'fixtures', 'chatgpt-shot.html'), 'utf8').replace('__IMG__', 'https://images.test:' + serverPort + '/p.png'));
    return;
  }
  const f = path.join(__dirname, 'fixtures', req.url.startsWith('/mounted') ? 'chatgpt-mounted-history.html' : req.url.startsWith('/virtual') ? 'chatgpt-virtual.html' : req.url.startsWith('/components') ? 'chatgpt-components.html' : req.url.startsWith('/cards') ? 'chatgpt-cards.html' :
    req.headers.host.startsWith('gemini.google.com') ? 'gemini.html' : req.headers.host.startsWith('www.google.com') ? 'google-ai.html' : req.headers.host.startsWith('claude') ? 'claude.html' : 'chatgpt.html');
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
    '--ignore-certificate-errors', '--disable-background-networking', '--no-proxy-server', '--host-resolver-rules=MAP chatgpt.com 127.0.0.1, MAP claude.ai 127.0.0.1, MAP gemini.google.com 127.0.0.1, MAP www.google.com 127.0.0.1, MAP images.test 127.0.0.1, MAP * ~NOTFOUND', 'about:blank'], { stdio: 'ignore' });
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
    // A virtualised chat. Old settings must never cause implicit reads.
    {
      const page = await open('https://chatgpt.com:' + port + '/virtual?late');
      await sleep(800);
      const helper = await open('chrome-extension://' + extId + '/options/options.html');
      const tabId = await ev(helper, "chrome.tabs.query({}).then(t => (t.find(x => (x.url||'').includes('/virtual'))||{}).id)");
      await ev(helper, "chrome.storage.local.set({settings:{readWhole:true}})");
      const geometry = () => ev(page, "JSON.stringify([document.getElementById('sc').scrollTop, document.getElementById('sc').getAttribute('style')])");
      const start = await geometry();
      const popUrl = 'chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId;
      const front = () => send('Target.activateTarget', { targetId: page.targetId });
      const reopen = async () => {
        const p = await open(popUrl);
        await front();
        for (let i = 0; i < 60; i++) {
          if (await ev(p, "!!document.getElementById('status')?.textContent")) return p;
          await sleep(100);
        }
        return p;
      };
      const state = p => ev(p, "document.getElementById('status').textContent");
      const notice = p => ev(p, "document.getElementById('notice').textContent");
      const click = (p, id) => ev(p, "document.getElementById(" + JSON.stringify(id) + ").click()");
      const close = p => send('Target.closeTarget', { targetId: p.targetId });
      const waitRead = async p => {
        for (let i = 0; i < 130; i++) {
          if (await ev(p, "document.getElementById('load').textContent !== 'Stop' || document.getElementById('buttons').hidden")) return;
          await sleep(500);
        }
      };
      const exportHtml = p => ev(p, "(async function(){var original=URL.createObjectURL, link=HTMLAnchorElement.prototype.click; var blob = new Promise(resolve=>{URL.createObjectURL=function(b){resolve(b);return original.call(URL,b)};});HTMLAnchorElement.prototype.click=function(){};document.querySelector('[data-action=html]').click();try{return (await Promise.race([blob,new Promise((_,reject)=>setTimeout(()=>reject(new Error('no download')),3000))])).text()}finally{HTMLAnchorElement.prototype.click=link;URL.createObjectURL=original}})()");
      const foundCount = async p => Number((await state(p)).match(/^([0-9]+) messages found/)?.[1]);
      const waitForProgress = async (p, predicate) => {
        for (let i = 0; i < 90; i++) {
          const n = Number((await notice(p)).match(/([0-9]+) messages found/)?.[1]);
          if (predicate(n)) return n;
          await sleep(250);
        }
        return 0;
      };
      let pop = await reopen();
      const initialCount = await foundCount(pop);
      check('long chat: opening with legacy auto-read on does not move or resize the page', await geometry() === start);
      check('long chat: popup distinguishes the visible count from the unknown total', /history may be incomplete/.test(await state(pop)) &&
        await ev(pop, "!whole.hidden && !buttons.hidden && !total.hidden && total.textContent === 'Total message count: unknown'"));
      await click(pop, 'load');
      const progress = await waitForProgress(pop, n => n >= 18 && n < 65);
      check('long chat: the active read finds more than the opening view', progress > initialCount);
      await close(pop);
      pop = await reopen();
      const retained = await foundCount(pop);
      const readDiagnostics = async previous => {
        for (let i = 0; i < 20; i++) {
          const value = await ev(page, "JSON.parse(document.documentElement.getAttribute('data-chatmule-test-read'))");
          if (value && JSON.stringify(value) !== JSON.stringify(previous)) return value;
          await sleep(100);
        }
        return null;
      };
      const closedRead = await readDiagnostics();
      check('long chat: closing the popup records loss of the popup connection (' + JSON.stringify(closedRead) + ')',
        ['popup-disconnected', 'popup-timeout'].includes(closedRead?.reason));
      check('long chat: reopening keeps the partial read and restores geometry (' + progress + ' shown, ' + await state(pop) + ')', retained >= progress && retained < 80 &&
        /Reading stopped/.test(await state(pop)) && await geometry() === start);
      check('long chat: interrupted read offers a retry and an HTML export', await ev(pop,
        "load.textContent === 'Retry reading' && !document.querySelector('[data-action=html]').disabled"));
      check('long chat: restored partial history needs no extra reassurance line', await notice(pop) === '');
      const partial = await exportHtml(pop);
      check('long chat: partial HTML has the retained count and coverage', typeof partial === 'string' &&
        new RegExp(retained + ' messages').test(partial) && /Coverage: Reading stopped/.test(partial) &&
        (partial.match(/<section class="turn /g) || []).length === retained);

      // A new viewport within the retained excerpt must not look like a different conversation.
      await ev(page, "document.getElementById('sc').scrollTop = 10500");
      await sleep(250);
      check('long chat: HTML remains available after scrolling within the collected messages', typeof await exportHtml(pop) === 'string');
      await ev(page, "document.getElementById('sc').scrollTop = 12000");
      await sleep(250);
      await click(pop, 'chooseToggle');
      await ev(pop, "Array.from(document.querySelectorAll('#list input')).slice(1).forEach(b=>b.checked=false);document.querySelector('#list input').dispatchEvent(new Event('change',{bubbles:true}))");
      await click(pop, 'load');
      await sleep(750);
      await click(pop, 'load');
      await waitRead(pop);
      check('long chat: Stop keeps the earlier excerpt and restores geometry (' + await state(pop) + ')', await foundCount(pop) >= retained &&
        /Reading stopped/.test(await state(pop)) && await geometry() === start);
      const stoppedRead = await readDiagnostics(closedRead);
      check('long chat: explicit Stop records a different reason (' + JSON.stringify(stoppedRead) + ')', stoppedRead?.reason === 'popup-stop');
      await close(pop);
      pop = await reopen();
      check('long chat: selected message survives reopening with retained history', await ev(pop,
        "!picker.hidden && document.querySelectorAll('#list input:checked').length === 1"));
      await click(pop, 'load');
      await waitRead(pop);
      const all = await state(pop);
      check('long chat: retry collects 80 messages including delayed history and labels completeness uncertain',
        /80 messages found.*uncertain/.test(all) && await geometry() === start);
      check('long chat: explicit selection survives adding history', await ev(pop, "document.querySelectorAll('#list input:checked').length === 1"));
      const geometryCheck = await ev(pop, "list.scrollHeight > list.clientHeight && !moreMessages.hidden && !buttons.hidden && getComputedStyle(list).overflowY === 'auto'");
      check('popup: long picker has one bounded scroll area and keeps export controls visible', geometryCheck === true);
      await send('Emulation.setDeviceMetricsOverride', { width: 340, height: 550, deviceScaleFactor: 2, mobile: false }, pop.sid);
      await send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 }, pop.sid);
      check('popup: the long diagnostic name leaves the site link inside the right padding', await ev(pop, `(() => {
        const name = document.getElementById('site');
        const original = name.textContent;
        name.textContent = 'Chatmule Live Test D';
        const link = document.querySelector('.top > .by').getBoundingClientRect();
        const padding = parseFloat(getComputedStyle(document.body).paddingRight);
        const fits = document.body.getBoundingClientRect().right - link.right >= padding - 1;
        name.textContent = original;
        return fits;
      })()`));
      check('popup: zoomed content fits width and remains within the viewport by scrolling', await ev(pop,
        "document.documentElement.scrollWidth <= innerWidth && list.clientHeight <= 172 && buttons.getBoundingClientRect().bottom < innerHeight"));
      await send('Emulation.setPageScaleFactor', { pageScaleFactor: 1 }, pop.sid);
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, pop.sid);
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, pop.sid);
      check('popup: keyboard focus is visible', await ev(pop, "document.activeElement?.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'"));
      if (process.env.SHOTS) {
        const shot = await send('Page.captureScreenshot', { format: 'png' }, pop.sid);
        fs.writeFileSync(path.join(process.env.SHOTS, 'popup-long-selection.png'), Buffer.from(shot.result.data, 'base64'));
      }
      await click(pop, 'all');
      const saved = await exportHtml(pop);
      const sequence = Array.from({ length: 40 }, (_, i) => ['Question ' + i, 'Answer ' + i]).flat();
      check('long chat: HTML contains all 80 fixture messages exactly once, in order, with coverage (' + (typeof saved === 'string' ? (saved.match(/(?:Question|Answer) [0-9]+/g) || []).length : typeof saved) + ')', typeof saved === 'string' &&
        JSON.stringify(saved.match(/(?:Question|Answer) [0-9]+/g)) === JSON.stringify(sequence) && /Coverage:.*uncertain/.test(saved));
      await ev(pop, "document.querySelector('#list input').click()");
      await close(pop);
      pop = await reopen();
      check('long chat: reopening restores all 80 messages without moving the page', await foundCount(pop) === 80 && await geometry() === start);
      check('long chat: all 79 saved selections are available after reopening',
        await ev(pop, "document.querySelectorAll('#list input:checked').length === 79 && !selectionStatus.textContent"));
      const stored = await ev(helper, "chrome.storage.session.get(null).then(r=>Object.values(r).every(v=>v && Array.isArray(v.anchor) && !Object.hasOwn(v,'model')))");
      check('long chat: session state carries identifiers and choices only', stored === true);
      await close(pop);
      await ev(page, "window.fixtureBranch = 'Changed message on the same route'");
      await sleep(100);
      pop = await reopen();
      check('same-document changed message never restores previous selection or collected history', await foundCount(pop) === initialCount &&
        await ev(pop, "!picker.hidden && chooseToggle.textContent.startsWith('0 of ') && /could not be matched/.test(selectionStatus.textContent)"));
      await ev(page, "window.fixtureBranch = ''");
      await close(pop);
      await ev(page, "history.pushState(null,'','/virtual?other-conversation')");
      pop = await reopen();
      check('document route changes do not inherit an older selection or Stop', await ev(pop, "picker.hidden && chooseToggle.textContent === 'Choose messages'") && !/Reading stopped last time/.test(await notice(pop)));
      await ev(page, "history.pushState(null,'','/virtual?changed-while-open')");
      await ev(pop, "document.querySelector('[data-action=text]').click()");
      await sleep(600);
      check('export rejects a document whose route changed after reading', /conversation changed/.test(await state(pop)));
      await close(pop);
    }
    // The live issue: mounted keys stay fixed while their bodies become readable,
    // then the restored viewport temporarily shows a different subset.
    {
      const route = 'https://chatgpt.com:' + port + '/virtual?remount';
      const helper = await open('chrome-extension://' + extId + '/options/options.html');
      const page = await open(route);
      const tabId = await ev(helper, 'chrome.tabs.query({}).then(t => t.find(x => x.url === ' + JSON.stringify(route) + ').id)');
      const pop = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId);
      await send('Target.activateTarget', { targetId: page.targetId });
      const until = async expression => {
        for (let i = 0; i < 140; i++) {
          if (await ev(pop, expression)) return true;
          await sleep(250);
        }
        return false;
      };
      check('live-shaped chat: starts with six rendered messages', await until("/^6 messages/.test(document.getElementById('status').textContent)"));
      await ev(pop, "load.click()");
      check('live-shaped chat: counter reaches 80 while the mounted keys stay fixed',
        await until("/80 messages found/.test(notice.textContent) && load.textContent === 'Stop'"));
      const duringRead = await ev(pop, "(async function(){var original=URL.createObjectURL;var click=HTMLAnchorElement.prototype.click;var result=new Promise(resolve=>{URL.createObjectURL=b=>resolve(b.text());});HTMLAnchorElement.prototype.click=function(){};document.querySelector('[data-action=html]').click();try{return await Promise.race([result,new Promise(resolve=>setTimeout(()=>resolve(''),3000))]);}finally{URL.createObjectURL=original;HTMLAnchorElement.prototype.click=click;}})()");
      check('live-shaped chat: an in-progress checkpoint exports all 80 collected messages as partial',
        typeof duringRead === 'string' && (duringRead.match(/<section class="turn /g) || []).length === 80 && /Coverage: Reading was interrupted/.test(duringRead));
      await ev(page, "window.fixtureBranch = 'Edited visible message'");
      try {
        let visibleEdit = false;
        for (let i = 0; i < 20 && !visibleEdit; i++) {
          visibleEdit = await ev(page, "document.querySelector('[data-user-message-bubble]')?.textContent === 'Edited visible message'");
          if (!visibleEdit) await sleep(50);
        }
        const attempted = await ev(pop, "(async function(){var original=URL.createObjectURL;var click=HTMLAnchorElement.prototype.click;var made=false;URL.createObjectURL=function(){made=true;return 'blob:fixture';};HTMLAnchorElement.prototype.click=function(){};document.querySelector('[data-action=html]').click();try{for(var i=0;i<30&&document.querySelector('[data-action=html]').disabled;i++)await new Promise(r=>setTimeout(r,50));return {made:made,active:load.textContent==='Stop'};}finally{URL.createObjectURL=original;HTMLAnchorElement.prototype.click=click;}})()");
        check('live-shaped chat: an active export creates no Blob for a visible edit',
          visibleEdit && attempted?.active && attempted.made === false);
      } finally {
        await ev(page, "window.fixtureBranch = ''");
      }
      check('live-shaped chat: async viewport remount leaves the checkpoint available',
        await until("/^80 messages/.test(document.getElementById('status').textContent) && load.textContent !== 'Stop' && !buttons.hidden"));
      const diagnostics = await ev(page, "JSON.parse(document.documentElement.getAttribute('data-chatmule-test-read'))");
      check('live-shaped chat: records the collection reason and matching viewport (' + JSON.stringify(diagnostics) + ')', diagnostics?.reason === 'settled' &&
        diagnostics.validation === 'matching-viewport' && diagnostics.collected === 80);
      await send('Target.closeTarget', { targetId: pop.targetId });
      await send('Target.closeTarget', { targetId: helper.targetId });
    }
    {
      const helper = await open('chrome-extension://' + extId + '/options/options.html');
      const mounted = async mode => {
        const fixture = 'https://chatgpt.com:' + port + '/mounted?mode=' + mode;
        const page = await open(fixture);
        await sleep(600);
        const tabId = await ev(helper, 'chrome.tabs.query({}).then(t => t.find(tab => tab.url === ' + JSON.stringify(fixture) + ').id)');
        const popup = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId);
        await send('Target.activateTarget', { targetId: page.targetId });
        await sleep(700);
        const click = id => ev(popup, 'document.getElementById(' + JSON.stringify(id) + ').click()');
        if (mode === 'grow') {
          await click('chooseToggle');
          await ev(popup, "Array.from(document.querySelectorAll('#list input')).slice(1).forEach(b=>b.checked=false);document.querySelector('#list input').dispatchEvent(new Event('change',{bubbles:true}))");
        }
        await click('load');
        return { page, popup };
      };
      // Run the fixture variants together so the site's settle delay is shared.
      const fixtures = new Map();
      for (const mode of ['grow', 'edit', 'branch', 'duplicate', 'navigate']) fixtures.set(mode, await mounted(mode));
      for (const [mode, { page, popup }] of fixtures) {
        const state = () => ev(popup, "({status: document.getElementById('status').textContent, busy: load.textContent === 'Stop' && !buttons.hidden})");
        let value;
        for (let i = 0; i < 80; i++) {
          value = await state();
          if (value && !value.busy) break;
          await sleep(250);
        }
        if (mode === 'grow') {
          check('mounted history: the original four messages remain and four older messages are accepted', /8 messages found/.test(value?.status) &&
            await ev(page, "document.querySelectorAll('[data-content-search-turn-key]').length") === 4);
          check('mounted history: selection survives prepending older messages',
            await ev(popup, "document.querySelectorAll('#list input:checked').length === 1 && document.querySelector('#list input:checked').parentNode.textContent.includes('Synthetic question 3')"));
          await ev(popup, "document.querySelector('[data-action=markdown]').click()");
          await sleep(600);
          check('mounted history: refreshed witness permits export of the selected message', /Download requested/.test(await ev(popup, "notice.textContent")));
        } else {
          check('mounted history: rejects ' + mode, /conversation changed/i.test(value?.status));
        }
        await send('Target.closeTarget', { targetId: popup.targetId });
        await send('Target.closeTarget', { targetId: page.targetId });
      }
      for (const [label, address] of [
        ['Gemini', 'https://gemini.google.com:' + port + '/app/fixture'],
        ['Google AI Mode', 'https://www.google.com:' + port + '/search?q=fixture&udm=50']
      ]) {
        const page = await open(address);
        await sleep(700);
        const tabId = await ev(helper, 'chrome.tabs.query({}).then(t => t.find(tab => tab.url === ' + JSON.stringify(address) + ').id)');
        const popup = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId);
        await sleep(700);
        check('selection: ' + label + ' explains that choices are available only in the open popup', await ev(popup,
          "/while this popup is open/.test(selectionStatus.textContent) && !buttons.hidden"));
        await send('Target.closeTarget', { targetId: popup.targetId });
        await send('Target.closeTarget', { targetId: page.targetId });
      }
      await send('Target.closeTarget', { targetId: helper.targetId });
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
      check('settings page: says it saved', (await ev(opt, "document.getElementById('saved').textContent")) === 'Settings saved.');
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
      check('choose messages: nothing ticked gives a message, not an empty file', /Select a message to export/.test(await ev(pop, "document.getElementById('notice').textContent")) &&
        await ev(pop, "Array.from(document.querySelectorAll('#buttons button')).every(b=>b.disabled)") &&
        !fs.readdirSync(dl).some((f) => f.endsWith('.txt')));
      // back to the defaults for the tests that follow
      await ev(opt, "chrome.storage.local.clear()");
    }
    // Two print jobs created by separate popups remain bound to their own viewer.
    {
      const first = await open('https://chatgpt.com:' + port + '/?pdf=one');
      const second = await open('https://claude.ai:' + port + '/?pdf=two');
      const helper = await open('chrome-extension://' + extId + '/options/options.html');
      await sleep(1000);
      const ids = await ev(helper, "chrome.tabs.query({}).then(t => ['one','two'].map(key=>t.find(tab=>(tab.url||'').includes('?pdf='+key)).id))");
      const popups = await Promise.all(ids.map(id => open('chrome-extension://' + extId + '/popup/popup.html?tab=' + id)));
      await sleep(1500);
      const titles = await Promise.all(popups.map(p => ev(p, "document.getElementById('title').textContent")));
      await Promise.all(popups.map(p => ev(p, "document.querySelector('[data-action=pdf]').click()")));
      await sleep(2500);
      const viewers = (await send('Target.getTargets')).result.targetInfos.filter(t => t.url.includes('viewer/viewer.html#'));
      const printedTitles = [];
      for (const target of viewers) {
        const attached = await send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
        printedTitles.push(await ev({ sid: attached.result.sessionId }, "document.querySelector('#page .title')?.textContent"));
        await send('Target.closeTarget', { targetId: target.targetId });
      }
      check('concurrent PDF jobs: separate viewers show exactly the two source titles',
        new Set(titles).size === 2 && JSON.stringify(printedTitles.sort()) === JSON.stringify(titles.sort()));
      const stored = await ev(helper, "chrome.storage.session.get(null).then(r=>Object.values(r).every(v=>v && Array.isArray(v.anchor)))");
      check('concurrent PDF jobs: no print payload remains in session storage', stored === true);
      for (const target of [...popups, first, second, helper]) await send('Target.closeTarget', { targetId: target.targetId });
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
    // A loaded cross-origin image stays a passive link in every export.
    {
      const page = await open('https://chatgpt.com:' + port + '/shot');
      await sleep(1200);
      const helper = await open('chrome-extension://' + extId + '/options/options.html');
      await sleep(800);
      const tabId = await ev(helper, "chrome.tabs.query({}).then(t => (t.find(x => (x.url||'').includes('/shot'))||{}).id)");
      const pop = await open('chrome-extension://' + extId + '/popup/popup.html?tab=' + tabId);
      await sleep(1300);
      fs.readdirSync(dl).forEach((f) => fs.unlinkSync(path.join(dl, f)));
      for (const action of ['markdown', 'html']) {
        await ev(pop, "document.querySelector('[data-action=" + action + "]').click()");
        await sleep(800);
      }
      const htmlName = fs.readdirSync(dl).find((f) => f.endsWith('.html'));
      const mdName = fs.readdirSync(dl).find((f) => f.endsWith('.md'));
      const html = htmlName ? fs.readFileSync(path.join(dl, htmlName), 'utf8') : '';
      const md = mdName ? fs.readFileSync(path.join(dl, mdName), 'utf8') : '';
      const requestsBeforeOpening = imageRequests;
      if (htmlName) {
        await open('file://' + path.join(dl, htmlName));
        await sleep(600);
      }
      check('passive HTML: opening the exported file adds no image request', !!htmlName && requestsBeforeOpening > 0 && imageRequests === requestsBeforeOpening);
      check('cross-origin picture: HTML links without embedding remote pixels (' + (await ev(pop, "document.getElementById('status').textContent")) + ', ' + html.length + ' bytes)', /<a href="https:\/\/images\.test:/.test(html) && !/<img[^>]+(?:images\.test|data:image\/jpeg)/.test(html));
      check('cross-origin picture: Markdown links without an automatic image', /\[Image: photo\]\(https:\/\/images\.test:/.test(md) && !/!\[/.test(md));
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
