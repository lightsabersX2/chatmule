'use strict';
// Builds the zip for the Chrome Web Store: only the files the extension runs.
// The website, tests, docs and scripts stay out. Run: node scripts/package-store.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const KEEP = ['manifest.json', 'LICENSE', 'icons', 'popup', 'options', 'viewer', 'src'];
const out = path.join(root, 'dist', 'chatmule-' + manifest.version + '.zip');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.rmSync(out, { force: true });
execFileSync('zip', ['-r', '-X', '-q', out].concat(KEEP, ['-x', '*.DS_Store', 'src/bookmarklet-ui.js']), { cwd: root, stdio: 'inherit' });
const listing = execFileSync('unzip', ['-Z1', out], { encoding: 'utf8' }).trim().split('\n');
console.log('Built ' + path.relative(root, out) + ' with ' + listing.length + ' entries, ' + Math.round(fs.statSync(out).size / 1024) + ' kB.');
