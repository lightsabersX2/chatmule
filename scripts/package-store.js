'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { manifestProblems } = require('./check-no-network.js');
const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const problems = manifestProblems(manifest);
if (problems.length) throw new Error(problems.join('\n'));

const files = [
  'LICENSE', 'manifest.json', 'icons/icon.svg', 'icons/icon16.png', 'icons/icon32.png',
  'icons/icon48.png', 'icons/icon128.png', 'icons/mark.svg', 'icons/wordmark.png',
  'popup/popup.css', 'popup/popup.html', 'popup/popup.js',
  'options/options.css', 'options/options.html', 'options/options.js',
  'viewer/viewer.css', 'viewer/viewer.html', 'viewer/viewer.js',
  'src/core/dom.js', 'src/core/render.js', 'src/core/settings.js', 'src/inject.js',
  'src/sites/chatgpt.js', 'src/sites/claude.js', 'src/sites/gemini.js', 'src/sites/google-ai.js',
  'src/sites/grok.js', 'src/sites/registry.js'
].sort();
const out = path.join(root, 'dist', 'chatmule-' + manifest.version + '.zip');
const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'chatmule-package-'));
const timestamp = new Date('2000-01-01T00:00:00Z');

try {
  for (const file of files) {
    const source = path.join(root, file);
    if (!fs.lstatSync(source).isFile() || fs.realpathSync(source) !== path.join(fs.realpathSync(root), file)) {
      throw new Error('Expected a regular release file: ' + file);
    }
    const target = path.join(staging, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(source, target);
    fs.chmodSync(target, 0o644);
    fs.utimesSync(target, timestamp, timestamp);
  }
  const archive = path.join(staging, 'package.zip');
  execFileSync('zip', ['-q', '-X', '-D', '-0', archive, '-@'], {
    cwd: staging, input: files.join('\n') + '\n',
    env: { ...process.env, TZ: 'UTC', ZIPOPT: '', LC_ALL: 'C' }
  });
  const entries = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n');
  if (entries.join('\n') !== files.join('\n')) throw new Error('Unexpected ZIP entries or ordering');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const tempOut = out + '.' + process.pid + '.tmp';
  try {
    fs.copyFileSync(archive, tempOut);
    fs.renameSync(tempOut, out);
  } finally { fs.rmSync(tempOut, { force: true }); }
  console.log(path.relative(root, out) + ' · ' + files.length + ' files · SHA-256 ' +
    crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex'));
} finally {
  fs.rmSync(staging, { recursive: true, force: true });
}
