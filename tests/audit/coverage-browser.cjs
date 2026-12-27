'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');

const release = path.resolve(process.argv[2]);
const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chatmule-coverage-'));

try {
  const sources = ['src/core/render.js', 'src/core/dom.js', 'src/sites/registry.js', 'src/sites/chatgpt.js', 'src/inject.js'];
  const page = path.join(temp, 'coverage.html');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><title>Synthetic delayed conversation</title>
<div id="scroll" style="height:100px;overflow:auto"><div id="turns" style="height:500px"></div></div>
<pre id="result">pending</pre>
${sources.map(file => '<script src="' + pathToFileURL(path.join(release, file)) + '"></script>').join('\n')}
<script>
const turns = document.getElementById('turns');
function append(number) {
  const turn = document.createElement('div');
  turn.setAttribute('data-content-search-turn-key', 'fixture-' + number);
  const message = document.createElement('div');
  message.setAttribute('data-user-message-bubble', '');
  message.textContent = 'Synthetic message ' + number;
  turn.appendChild(message);
  turns.appendChild(turn);
}
append(4);
const delayed = setInterval(() => {
  if (document.getElementById('scroll').clientHeight < 1000) return;
  clearInterval(delayed);
  append(3);
  setTimeout(() => { append(2); append(1); }, 10000);
}, 25);
ChatExport.extractConversationAsync(document, { hostname: 'chatgpt.com', href: 'https://chatgpt.com/c/synthetic' })
  .then(result => {
    const count = result.model?.turns.flatMap(turn => turn.blocks).length;
    const partial = result.model?.partial === true;
    document.getElementById('result').textContent = JSON.stringify({ count, expected: 4, partial });
  });
</script>`);
  const result = spawnSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND',
    '--allow-file-access-from-files', '--user-data-dir=' + path.join(temp, 'profile'),
    '--virtual-time-budget=30000', '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', timeout: 30000 });
  const resultText = /<pre id="result">([^<]+)<\/pre>/.exec(result.stdout || '')?.[1];
  if (!resultText || resultText === 'pending') throw new Error('Browser fixture did not finish');
  const output = JSON.parse(resultText);
  const passes = output.count === output.expected && output.partial;
  console.log((passes ? 'PASS' : 'FAIL') + ' delayed history is collected and platform coverage stays unverified ' + JSON.stringify(output));
  process.exitCode = passes ? 0 : 1;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
