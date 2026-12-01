'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');
const { createServer } = require('node:https');
const { createHash } = require('node:crypto');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');

async function main() {
  const bundle = await fs.realpath(process.argv[2]);
  const fixture = await fs.readFile(path.join(__dirname, '../fixtures/chatgpt.html'), 'utf8');
  const work = await fs.mkdtemp(path.join(os.tmpdir(), 'chatmule-toolbar-'));
  const screenshotDir = process.env.CHATMULE_ACCEPTANCE_SHOTS;
  if (screenshotDir) await fs.mkdir(screenshotDir, { recursive: true });
  const parser = path.join(work, 'commonmark');
  execFileSync('xcrun', ['clang', path.join(__dirname, 'commonmark.c'), '-lcmark-gfm', '-o', parser]);
  const pages = new Map();
  let resourceRequests = 0;
  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZcAAAAASUVORK5CYII=', 'base64');

  const key = path.join(work, 'key.pem'), cert = path.join(work, 'cert.pem');
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=test'], { stdio: 'ignore' });
  const server = createServer({ key: await fs.readFile(key), cert: await fs.readFile(cert) }, (request, response) => {
    if (request.url === '/passive-resource.png') {
      resourceRequests++;
      response.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' });
      response.end(pixel);
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(pages.get(request.url) || fixture);
  });
  const ext = createHash('sha256').update(bundle).digest('hex').slice(0, 32)
    .replace(/[0-9a-f]/g, hex => 'abcdefghijklmnop'[parseInt(hex, 16)]);
  const toolbar = path.join(work, 'toolbar');
  execFileSync('swiftc', [path.join(__dirname, 'toolbar.swift'), '-o', toolbar]);
  const profile = path.join(work, 'profile');
  await fs.mkdir(path.join(profile, 'Default'), { recursive: true });
  await fs.writeFile(path.join(profile, 'Default', 'Preferences'), JSON.stringify({ extensions: { pinned_extensions: [ext] } }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const chat = 'https://chatgpt.com:' + server.address().port + '/c/synthetic';
  const brave = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
  const child = spawn(brave, ['--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--ignore-certificate-errors', '--disable-sync', '--no-proxy-server', '--disable-features=DisableLoadExtensionCommandLineSwitch,HttpsUpgrades', '--window-position=' + (process.env.CHATMULE_TEST_WINDOW || '-1450,250'),
    '--window-size=900,700', '--host-resolver-rules=MAP chatgpt.com 127.0.0.1, MAP * ~NOTFOUND',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, '--load-extension=' + bundle, chat], { stdio: 'ignore' });
  let ws;
  try {
    let debug;
    for (let attempt = 0; attempt < 75 && !debug; attempt++) {
      debug = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8').catch(() => null);
      if (!debug) await delay(100);
    }
    assert.ok(debug, 'DevTools did not start');
    const [port, endpoint] = debug.trim().split('\n');
    ws = new WebSocket('ws://127.0.0.1:' + port + endpoint);
    await once(ws, 'open');
    let serial = 0;
    const pending = new Map();
    ws.addEventListener('message', event => {
      const reply = JSON.parse(event.data), task = pending.get(reply.id);
      if (!task) return;
      pending.delete(reply.id);
      clearTimeout(task.timer);
      if (reply.error) task.reject(new Error(reply.error.message));
      else task.resolve(reply.result);
    });
    function send(method, params, sessionId) {
      return new Promise((resolve, reject) => {
        const id = ++serial;
        const timer = setTimeout(() => { pending.delete(id); reject(new Error('DevTools timeout: ' + method)); }, 5000);
        pending.set(id, { resolve, reject, timer });
        ws.send(JSON.stringify({ id, method, params, sessionId }));
      });
    }
    await delay(2200);
    const initial = (await send('Target.getTargets')).targetInfos;
    if (!initial.some(t => t.url === chat)) await send('Target.createTarget', { url: chat });
    await delay(1200);
    const tabs = (await send('Target.getTargets')).targetInfos;
    console.log('Isolated browser targets:', tabs.map(t => [t.type, t.url]));
    const helper = await send('Target.createTarget', {url: 'chrome://extensions/', background: true});
    await delay(700);
    const {sessionId: control} = await send('Target.attachToTarget', {targetId: helper.targetId, flatten:true});
    const info = await send('Runtime.evaluate', {expression:'chrome.developerPrivate.getExtensionsInfo({includeDisabled:true,includeTerminated:true}).then(x=>x.map(i=>[i.id,i.name,i.state]))',awaitPromise:true,returnByValue:true},control);
    console.log('Isolated extensions:', JSON.stringify(info.result.value || info.exceptionDetails));
    assert.ok(info.result.value.some(item => item[0] === ext && item[2] === 'ENABLED'));
    const pin = await send('Runtime.evaluate', {expression:'chrome.developerPrivate.updateExtensionConfiguration({extensionId:'+JSON.stringify(ext)+',pinnedToToolbar:true})',awaitPromise:true,returnByValue:true},control);
    assert.ok(!pin.exceptionDetails, JSON.stringify(pin.exceptionDetails));


    assert.ok(tabs.some(t => t.url === chat), 'synthetic conversation did not load');
    await send('Target.closeTarget', {targetId: helper.targetId});
    await send('Target.activateTarget', {targetId:tabs.find(t=>t.url===chat).targetId});
    await delay(600);
    console.log(execFileSync(toolbar, [String(child.pid)], { encoding: 'utf8' }).trim());
    let popup;
    for (let i = 0; i < 30 && !popup; i++) {
      popup = (await send('Target.getTargets')).targetInfos.find(t => t.url === 'chrome-extension://' + ext + '/popup/popup.html');
      if (!popup) await delay(200);
    }
    assert.ok(popup, 'no actual toolbar popup target');
    const { sessionId } = await send('Target.attachToTarget', { targetId: popup.targetId, flatten: true });
    const evaluate = async expression => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      assert.ok(!exceptionDetails, 'popup evaluation failed');
      return result.value;
    };
    await delay(750);
    const status = await evaluate('document.getElementById("status").textContent');
    assert.match(status, /4 messages found/);
    const granted = await evaluate('chrome.permissions.getAll()');
    assert.deepEqual(granted.permissions.sort(), ['activeTab', 'scripting', 'storage']);
    assert.deepEqual(granted.origins, []);
    console.log('PASS real toolbar popup read 4 synthetic messages with production permissions:', status);
    const header = await evaluate(`(() => {
      const label = document.getElementById('site');
      const range = document.createRange();
      range.selectNodeContents(label);
      const text = range.getBoundingClientRect();
      const bounds = label.getBoundingClientRect();
      const author = document.querySelector('.top > a');
      range.selectNodeContents(author);
      const link = range.getBoundingClientRect();
      return { word: label.textContent, fits: text.width <= bounds.width + 1 &&
        text.right <= link.left && link.right <= innerWidth && range.getClientRects().length === 1 &&
        [...document.querySelectorAll('#buttons button')].every(button => button.getBoundingClientRect().right <= innerWidth + 1) };
    })()`);
    assert.deepEqual(header, { word: 'Chatmule', fits: true });
    console.log('PASS full Chatmule wordmark and circuitgarden.dev fit on one row in the native toolbar popup');

    const themes = [];
    for (const scheme of ['light', 'dark']) {
      await send('Emulation.setEmulatedMedia', { media: 'screen', features: [{ name: 'prefers-color-scheme', value: scheme }] }, sessionId);
      await delay(250);
      const theme = await evaluate(`({ dark: matchMedia('(prefers-color-scheme: dark)').matches,
        background: getComputedStyle(document.body).backgroundColor })`);
      assert.equal(theme.dark, scheme === 'dark');
      assert.equal(theme.background, scheme === 'light' ? 'rgb(244, 230, 200)' : 'rgb(70, 99, 91)');
      const capture = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
      const bytes = Buffer.from(capture.data, 'base64');
      themes.push(bytes);
      if (screenshotDir) await fs.writeFile(path.join(screenshotDir, 'toolbar-' + scheme + '.png'), bytes);
      if (process.argv[3] && scheme === 'light') await fs.writeFile(process.argv[3], bytes);
    }
    assert.ok(!themes[0].equals(themes[1]));
    console.log('PASS native popup light and dark screenshots have different background colors and PNG bytes');

    const pdfButton = await evaluate(`(() => {
      const r = document.querySelector('[data-action=pdf]').getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    })()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...pdfButton }, sessionId);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...pdfButton }, sessionId);
    let viewer;
    for (let i = 0; i < 30 && !viewer; i++) {
      viewer = (await send('Target.getTargets')).targetInfos.find(t => t.url.startsWith('chrome-extension://' + ext + '/viewer/viewer.html#'));
      if (!viewer) await delay(200);
    }
    assert.ok(viewer, 'PDF action did not open a preview from the native toolbar popup');
    const { sessionId: viewerSession } = await send('Target.attachToTarget', { targetId: viewer.targetId, flatten: true });
    let text;
    for (let i = 0; i < 30 && !/Sorting a list in Python/.test(text || ''); i++) {
      const rendered = await send('Runtime.evaluate', { expression: 'document.getElementById("page")?.innerText', returnByValue: true }, viewerSession);
      text = rendered.result.value;
      if (!/Sorting a list in Python/.test(text || '')) await delay(200);
    }
    assert.match(text, /Sorting a list in Python/);
    assert.match(text, /Coverage:/);
    const printed = await send('Page.printToPDF', {}, viewerSession);
    const pdf = Buffer.from(printed.data, 'base64');
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    if (screenshotDir) await fs.writeFile(path.join(screenshotDir, 'toolbar-synthetic.pdf'), pdf);
    console.log('PASS PDF clicked in the native popup, correct tab-bound preview rendered and browser printed PDF bytes');

    // Verify actual CommonMark structure, then mount it with an observed synthetic resource.
    require(path.join(bundle, 'src/core/render.js'));
    const format = globalThis.ChatExport.format;
    const href = 'https://chatgpt.com:' + server.address().port + '/passive-resource.png';
    const plain = s => ({ t: 'text', s });
    const link = { t: 'a', href, c: [plain('Illustration')] };
    const model = { siteId: 'chatgpt', siteName: 'ChatGPT', exportedAt: '2026-01-01T00:00:00Z',
      turns: [{ role: 'assistant', blocks: [
        { t: 'p', c: [plain('!'), { t: 'i', c: [] }, link] },
        { t: 'p', c: [plain('!'), { t: 'img', src: href, alt: 'Illustration' }] }
      ] }] };
    async function readPage(route, expression) {
      const { targetId } = await send('Target.createTarget', { url: 'https://chatgpt.com:' + server.address().port + route });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      try {
        for (let i = 0; i < 30; i++) {
          const result = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && location.pathname === ' +
            JSON.stringify(route) + ' ? ' + expression + ' : null', returnByValue: true }, sessionId);
          if (result.result.value !== null && result.result.value !== undefined) return result.result.value;
          await delay(100);
        }
        throw new Error('Synthetic page did not render: ' + route);
      } finally { await send('Target.closeTarget', { targetId }); }
    }
    for (const name of ['markdown', 'obsidian']) {
      const md = format[name](model).replace(/^---\n[\s\S]*?\n---\n/, '');
      const html = execFileSync(parser, [], { input: md, encoding: 'utf8' });
      pages.set('/passive-' + name, html);
      const rendered = await readPage('/passive-' + name,
        '({ images: document.images.length, links: Array.from(document.querySelectorAll("p a"), a => [a.getAttribute("href"), a.parentNode.textContent]) })');
      assert.deepEqual(rendered, { images: 0, links: [[href, '!Illustration'], [href, '!Image: Illustration']] });
      assert.equal(resourceRequests, 0, name + ' preview silently loaded the linked asset');
      console.log('PASS ' + name + ': CommonMark renders literal punctuation plus passive links and the browser made no asset request');
    }
    pages.set('/resource-control', '<img src="' + href + '" alt="Synthetic positive control">');
    await readPage('/resource-control', 'document.images[0].complete');
    assert.equal(resourceRequests, 1, 'positive control must reach the observed local resource');
    console.log('PASS resource monitor recorded the synthetic positive control');

    // Opt in only with a verified disposable Obsidian vault open and disposable clipboard content.
    const vaultPath = process.env.CHATMULE_OBSIDIAN_TEST_VAULT;
    if (vaultPath) {
      const vault = await fs.realpath(vaultPath);
      const obsidianPid = process.env.CHATMULE_OBSIDIAN_TEST_PID;
      function assertIsolatedObsidian() {
        assert.match(obsidianPid || '', /^\d+$/, 'The isolated Obsidian PID is required');
        assert.equal(execFileSync('pgrep', ['-x', 'Obsidian'], { encoding: 'utf8' }).trim(),
          obsidianPid, 'Only the disposable Obsidian instance may be running');
      }
      assertIsolatedObsidian();
      assert.match(vault, /\/chatmule-obsidian\.[^/]+\/Chatmule Synthetic Acceptance$/);
      assert.ok((await fs.stat(path.join(vault, '.obsidian'))).isDirectory());
      const folder = 'Chatmule Test Exports';
      const optionsUrl = 'chrome-extension://' + ext + '/options/options.html';
      const options = await send('Target.createTarget', { url: optionsUrl, background: true });
      const { sessionId: optionsSession } = await send('Target.attachToTarget', { targetId: options.targetId, flatten: true });
      await delay(500);
      const settings = { obsidianVault: path.basename(vault), obsidianFolder: folder, sourceUrl: false };
      const stored = await send('Runtime.evaluate', { expression: 'chrome.storage.local.set(' +
        JSON.stringify({ settings }) + ').then(() => true)', awaitPromise: true, returnByValue: true }, optionsSession);
      assert.equal(stored.result.value, true);
      await send('Target.closeTarget', { targetId: options.targetId });
      await send('Target.activateTarget', { targetId: tabs.find(t => t.url === chat).targetId });
      await delay(500);
      execFileSync(toolbar, [String(child.pid)]);
      let notePopup;
      for (let i = 0; i < 30 && !notePopup; i++) {
        notePopup = (await send('Target.getTargets')).targetInfos.find(t => t.url === 'chrome-extension://' + ext + '/popup/popup.html');
        if (!notePopup) await delay(200);
      }
      assert.ok(notePopup, 'no native popup for Obsidian');
      const { sessionId: noteSession } = await send('Target.attachToTarget', { targetId: notePopup.targetId, flatten: true });
      await delay(600);
      const button = await send('Runtime.evaluate', { expression: `(() => {
        const button = document.querySelector('[data-action=obsidian]');
        if (button.disabled || !document.hasFocus()) return null;
        const r = button.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      })()`, returnByValue: true }, noteSession);
      assert.ok(button.result.value, 'Obsidian action is not available in a focused native popup');
      assertIsolatedObsidian();
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', { type, button: 'left', clickCount: 1, ...button.result.value }, noteSession);
      }
      const exportDir = path.join(vault, folder);
      let notes = [], approved = false;
      for (let i = 0; i < 40 && !notes.length; i++) {
        await delay(250);
        notes = (await fs.readdir(exportDir).catch(() => [])).filter(name => name.endsWith('.md'));
        if (!notes.length && !approved) {
          try { execFileSync(toolbar, [String(child.pid), 'obsidian'], { stdio: 'ignore' }); approved = true; } catch {}
        }
      }
      assert.equal(notes.length, 1, 'Expected one real note in the disposable Obsidian vault');
      const saved = await fs.readFile(path.join(exportDir, notes[0]), 'utf8');
      assert.match(saved, /^type: chat-export$/m);
      assert.match(saved, /How do I sort a list of dicts/);
      assert.match(saved, /Coverage:/);
      assert.doesNotMatch(saved, /^source-url:/m);
      if (screenshotDir) await fs.writeFile(path.join(screenshotDir, 'obsidian-synthetic-note.md'), saved);
      console.log('PASS actual Obsidian clipboard and URI handoff wrote the expected note in the disposable vault with source address omitted');
    }


  } finally {
    if (ws) ws.close();
    if (child.exitCode === null && child.signalCode === null) {
      child.kill();
      await Promise.race([once(child, 'exit'), delay(5000)]);
    }
    server.close();
    await fs.rm(work, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
