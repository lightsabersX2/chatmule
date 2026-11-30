'use strict';
/*
 * Fails (exit code 1) if the shipped code could talk to the network, run
 * dynamic code, or asks for more permission than planned.
 *
 *   node scripts/check-no-network.js
 *
 * Scanned: manifest.json, src/, popup/, viewer/, options/, bookmarklet/, bookmarklet.html.
 * Not scanned: tests/ and scripts/ (they are never loaded by the browser).
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const FORBIDDEN = [
  [/\bfetch\s*\(/, 'fetch('],
  [/XMLHttpRequest/, 'XMLHttpRequest'],
  [/sendBeacon/, 'sendBeacon'],
  [/WebSocket/, 'WebSocket'],
  [/EventSource/, 'EventSource'],
  [/\beval\s*\(/, 'eval('],
  [/new\s+Function\b/, 'new Function'],
  [/\bimportScripts\s*\(/, 'importScripts('],
  [/\bimport\s*\(/, 'dynamic import('],
  [/new\s+Image\s*\(/, 'new Image('],
  [/createElement\(\s*['"`](script|iframe|link|img|embed|object)['"`]/i, 'createElement of script/iframe/link/img'],
  [/<(script|iframe|link|img|embed|object)\b[^>]*\b(src|href)\s*=\s*["']?(https?:)?\/\//i, 'remote src/href in markup'],
  [/@import\b/, '@import'],
  [/url\(\s*["']?https?:/i, 'remote url() in CSS']
];

// Hosts that may appear after http:// or https://. Everything else fails.
const ALLOWED_HOSTS = ['chatgpt.com', 'claude.ai', 'gemini.google.com', 'grok.com'];
// Justified exceptions: { file: 'relative/path', host: 'example.com', why: '...' }
const EXCEPTIONS = [
  { file: 'popup/popup.html', host: 'circuitgarden.dev', why: 'a link to the maker that the person may click; the extension itself requests nothing' },
  { file: 'options/options.html', host: 'circuitgarden.dev', why: 'the same link on the settings page' }
];

const ALLOWED_PERMISSIONS = ['activeTab', 'scripting', 'storage'];

function scan(text, name) {
  const problems = [];
  for (const [re, label] of FORBIDDEN) {
    if (re.test(text)) problems.push(name + ': contains ' + label);
  }
  const urlRe = /\bhttps?:\/\/([A-Za-z0-9.\-]+)/gi;
  let m;
  while ((m = urlRe.exec(text))) {
    const host = m[1].toLowerCase();
    const ok = ALLOWED_HOSTS.includes(host) || EXCEPTIONS.some((e) => e.file === name.replace(' (decoded)', '') && e.host === host);
    if (!ok) problems.push(name + ': URL to host not on the allowlist: ' + host);
  }
  return problems;
}

function scanFile(text, name) {
  let problems = scan(text, name);
  if (/\.(url|html)$/.test(name) || /%[0-9A-F]{2}/.test(text)) {
    // The bookmarklet is stored percent-encoded: scan what it decodes to as well.
    try { problems = problems.concat(scan(decodeURIComponent(text), name + ' (decoded)')); } catch (e) { /* not encoded */ }
  }
  return problems;
}

function manifestProblems(manifest) {
  const p = [];
  const perms = manifest.permissions || [];
  perms.forEach((x) => { if (!ALLOWED_PERMISSIONS.includes(x)) p.push('manifest: permission not allowed: ' + x); });
  if (manifest.host_permissions && manifest.host_permissions.length) p.push('manifest: host_permissions must be empty (activeTab is enough)');
  if (manifest.optional_host_permissions && manifest.optional_host_permissions.length) p.push('manifest: optional_host_permissions must be empty');
  if (manifest.content_scripts) p.push('manifest: content_scripts must not be declared (code is injected on click only)');
  if (manifest.background) p.push('manifest: no background worker expected');
  if (manifest.externally_connectable) p.push('manifest: externally_connectable must not be set');
  if (manifest.update_url) p.push('manifest: update_url must not be set');
  const csp = (manifest.content_security_policy || {}).extension_pages || '';
  if (!/connect-src 'none'/.test(csp)) p.push("manifest: CSP must contain connect-src 'none'");
  if (/unsafe-eval|unsafe-inline|https?:|\*/.test(csp)) p.push('manifest: CSP must not allow unsafe-eval, unsafe-inline, wildcards or remote sources');
  if (manifest.manifest_version !== 3) p.push('manifest: must be Manifest V3');
  return p;
}

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(js|html|css|json|url)$/.test(e.name)) out.push(full);
  }
  return out;
}

function run() {
  let files = [];
  ['src', 'popup', 'viewer', 'options', 'bookmarklet'].forEach((d) => { if (fs.existsSync(path.join(root, d))) walk(path.join(root, d), files); });
  files.push(path.join(root, 'manifest.json'), path.join(root, 'bookmarklet.html'));
  let problems = [];
  for (const f of files) {
    const rel = path.relative(root, f);
    problems = problems.concat(scanFile(fs.readFileSync(f, 'utf8'), rel));
  }
  problems = problems.concat(manifestProblems(JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'))));
  if (problems.length) {
    console.error('NO-NETWORK CHECK FAILED');
    problems.forEach((x) => console.error('  - ' + x));
    process.exit(1);
  }
  console.log('No-network check passed: ' + files.length + ' files scanned, permissions ' + JSON.stringify(ALLOWED_PERMISSIONS) + ' only.');
}

module.exports = { scan, scanFile, manifestProblems };
if (require.main === module) run();
