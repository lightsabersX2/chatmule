'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const source = path.resolve(process.argv[2] || '.');
const release = process.argv[3] && path.resolve(process.argv[3]);
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'chatmule-quality-'));
let failures = 0;

function compare(label, actual, expected) {
  if (actual.equals(expected)) {
    console.log('PASS ' + label);
  } else {
    failures++;
    console.log('FAIL ' + label);
  }
}

function copyInputs(dest, directories) {
  fs.mkdirSync(dest, { recursive: true });
  for (const file of directories) {
    fs.cpSync(path.join(source, file), path.join(dest, file), { recursive: true });
  }
}

try {
  const bookmarklet = path.join(work, 'bookmarklet-build');
  copyInputs(bookmarklet, ['src', 'scripts']);
  execFileSync(process.execPath, [path.join(bookmarklet, 'scripts', 'build-bookmarklet.js')]);
  for (const file of ['bookmarklet/export-bookmarklet.js', 'bookmarklet/bookmarklet.url', 'bookmarklet.html']) {
    compare('tracked artifact matches fresh build: ' + file,
      fs.readFileSync(path.join(source, file)), fs.readFileSync(path.join(bookmarklet, file)));
  }

  const paths = ['LICENSE', 'manifest.json', 'icons', 'popup', 'options', 'viewer', 'src', 'scripts'];
  const version = JSON.parse(fs.readFileSync(path.join(source, 'manifest.json'), 'utf8')).version;
  const zipPath = path.join('dist', 'chatmule-' + version + '.zip');
  function build(name, timestamp) {
    const dest = path.join(work, name);
    copyInputs(dest, paths);
    const entries = fs.readdirSync(dest, { recursive: true }).sort((a, b) => b.length - a.length);
    for (const entry of entries) fs.utimesSync(path.join(dest, entry), timestamp, timestamp);
    execFileSync(process.execPath, [path.join(dest, 'scripts', 'package-store.js')]);
    return fs.readFileSync(path.join(dest, zipPath));
  }
  const first = build('fresh-a', new Date('2026-11-29T10:00:00Z'));
  const second = build('fresh-b', new Date('2026-11-30T10:00:00Z'));
  compare('ZIP bytes are stable across different checkout mtimes', first, second);

  if (release) {
    compare('release manifest matches audited source manifest',
      execFileSync('unzip', ['-p', release, 'manifest.json']), fs.readFileSync(path.join(source, 'manifest.json')));
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
process.exitCode = failures ? 1 : 0;
