'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '../..');
const { version } = require('../../manifest.json');
const archive = path.join(root, 'dist', 'chatmule-' + version + '.zip');
const unpacked = fs.mkdtempSync(path.join(os.tmpdir(), 'chatmule-artifact-'));

function node(script, ...args) {
  execFileSync(process.execPath, [path.join(root, script), ...args], { cwd: root, stdio: 'inherit' });
}

try {
  assert.equal(version, require('../../package.json').version);
  node('scripts/build-bookmarklet.js', '--check');
  node('scripts/package-store.js');
  const files = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n');
  assert.equal(files.length, new Set(files).size, 'ZIP entries are unique');
  for (const file of files) {
    assert.match(file, /^(LICENSE|manifest\.json|(icons|popup|options|viewer|src)\/[\w./-]+)$/);
    assert.ok(!file.split('/').includes('..'));
  }
  execFileSync('unzip', ['-q', archive, '-d', unpacked]);
  for (const file of files) {
    assert.deepEqual(fs.readFileSync(path.join(root, file)), fs.readFileSync(path.join(unpacked, file)), file);
  }
  assert.ok(!files.includes('src/bookmarklet-ui.js'));
  assert.ok(!fs.readFileSync(path.join(unpacked, 'popup/popup.js'), 'utf8').includes("get('tab')"));
  node('tests/audit/regression.cjs', root, archive);
  node('tests/audit/coverage-browser.cjs', unpacked);
  node('tests/audit/partial-output.cjs', unpacked);
  if (process.env.CHATMULE_TOOLBAR_TEST === '1') node('tests/audit/toolbar.cjs', unpacked);
} finally {
  fs.rmSync(unpacked, { recursive: true, force: true });
}
