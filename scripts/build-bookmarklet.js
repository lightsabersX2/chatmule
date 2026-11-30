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

const page = fs.readFileSync(path.join(root, 'scripts/bookmarklet-page.template.html'), 'utf8')
  .replace('{{URL_TEXT}}', url)
  .replace('{{URL_HREF}}', url.replace(/&/g, '&amp;').replace(/"/g, '&quot;'))
  .replace('{{BYTES}}', String(Buffer.byteLength(url)));
const artifacts = [
  ['bookmarklet/export-bookmarklet.js', code + '\n'],
  ['bookmarklet/bookmarklet.url', url + '\n'],
  ['bookmarklet.html', page]
];
if (process.argv.includes('--check')) {
  for (const [file, contents] of artifacts) {
    if (fs.readFileSync(path.join(root, file), 'utf8') !== contents) throw new Error('Bookmarklet artifact differs: ' + file);
  }
  console.log('Bookmarklet artifacts match the current source.');
} else {
  fs.mkdirSync(path.join(root, 'bookmarklet'), { recursive: true });
  for (const [file, contents] of artifacts) fs.writeFileSync(path.join(root, file), contents);
  console.log('Bookmarklet built:', Buffer.byteLength(url), 'bytes as a URL');
}
