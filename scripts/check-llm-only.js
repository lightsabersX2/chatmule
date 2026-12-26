'use strict';
/*
 * Guard for the public extension: this folder may only read LLM chat pages.
 * Fails (exit 1) if any file name or any text in the project names a site that is out of scope,
 * or if src/sites holds a module that is not on the LLM list. Run by npm test.
 * The word is built from parts so this file does not contain it itself.
 */
const fs = require('fs');
const path = require('path');

const WORDS = new RegExp(['tin' + 'der', 'tn' + 'dr'].join('|'), 'i');
const LLM_MODULES = ['registry.js', 'chatgpt.js', 'claude.js', 'gemini.js', 'grok.js', 'google-ai.js'];
const SKIP = ['.git', 'node_modules'];
const root = path.join(__dirname, '..');

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.includes(e.name) || (dir === root && e.name === 'backlog' && e.isSymbolicLink())) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

const problems = [];
for (const f of walk(root, [])) {
  const rel = path.relative(root, f);
  if (WORDS.test(rel)) problems.push('file name: ' + rel);
  if (WORDS.test(fs.readFileSync(f).toString('latin1'))) problems.push('text in ' + rel);
}
for (const f of fs.readdirSync(path.join(root, 'src', 'sites'))) {
  if (!LLM_MODULES.includes(f)) problems.push('src/sites/' + f + ' is not an LLM site module');
}

if (problems.length) {
  console.error('SCOPE CHECK FAILED');
  problems.forEach((x) => console.error('  - ' + x));
  process.exit(1);
}
console.log('Scope check passed: only LLM site modules.');
