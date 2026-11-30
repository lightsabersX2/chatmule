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
  const key = path.join(work, 'key.pem'), cert = path.join(work, 'cert.pem');
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=test'], { stdio: 'ignore' });
  const server = createServer({ key: await fs.readFile(key), cert: await fs.readFile(cert) }, (request, response) => {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end(fixture);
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
    if (process.argv[3]) {
      const capture = await send('Page.captureScreenshot', { format: 'png' }, sessionId);
      await fs.writeFile(process.argv[3], Buffer.from(capture.data, 'base64'));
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
