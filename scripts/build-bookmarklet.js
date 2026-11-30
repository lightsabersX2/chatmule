'use strict';
// Joins the same source files the extension uses into one bookmarklet and
// writes bookmarklet/export-bookmarklet.js (readable), bookmarklet/bookmarklet.url
// and bookmarklet.html. Run: node scripts/build-bookmarklet.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const FILES = [
  'src/core/render.js', 'src/core/dom.js', 'src/sites/registry.js',
  'src/sites/chatgpt.js', 'src/sites/claude.js', 'src/sites/gemini.js', 'src/sites/grok.js', 'src/sites/google-ai.js',
  'src/inject.js', 'src/bookmarklet-ui.js'
];

function squeeze(src) {
  return src
    .replace(/^\s*\/\*[\s\S]*?\*\//, '')            // leading header comment
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'))
    .join('\n');
}

const body = FILES.map((f) => squeeze(fs.readFileSync(path.join(root, f), 'utf8'))).join('\n');
// A private object replaces globalThis, so the page never sees our variables.
const code = '(function(globalThis){\n' + body + '\n})({});';
const url = 'javascript:' + encodeURIComponent(code);

fs.mkdirSync(path.join(root, 'bookmarklet'), { recursive: true });
fs.writeFileSync(path.join(root, 'bookmarklet/export-bookmarklet.js'), code + '\n');
fs.writeFileSync(path.join(root, 'bookmarklet/bookmarklet.url'), url + '\n');

const page = fs.readFileSync(path.join(root, 'scripts/bookmarklet-page.template.html'), 'utf8')
  .replace('{{URL_TEXT}}', url)
  .replace('{{URL_HREF}}', url.replace(/&/g, '&amp;').replace(/"/g, '&quot;'))
  .replace('{{BYTES}}', String(Buffer.byteLength(url)));
fs.writeFileSync(path.join(root, 'bookmarklet.html'), page);
console.log('bookmarklet built:', Buffer.byteLength(url), 'bytes as a URL');
