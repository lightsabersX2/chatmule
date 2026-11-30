#!/usr/bin/env node
'use strict';
/*
 * Keeps exported chats in ONE folder, with a record of what is there and when
 * it arrived, so no old copy of a sensitive chat lives on the Mac unnoticed.
 *
 *   chat-exports sweep            move new exports from ~/Downloads into ~/ChatExports and log them
 *   chat-exports list             show everything saved: name, size, when saved, age, and anything unlogged
 *   chat-exports purge --older-than 30        show what would be deleted (dry run)
 *   chat-exports purge --older-than 30 --yes  delete it (files and ledger lines stay in the log as "deleted")
 *   chat-exports purge --all [--yes]          same, for every export
 *
 * Folder: ~/ChatExports (override with CHAT_EXPORTS_DIR). It is not inside iCloud Drive,
 * Documents or any repository. Only files named like the extension's output
 * (chatgpt|claude|gemini|grok-YYYY-MM-DD-title.md|json|txt|html) are ever moved or deleted.
 * It uses no network and no dependencies.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const DEST = process.env.CHAT_EXPORTS_DIR || path.join(os.homedir(), 'ChatExports');
const INBOX = process.env.CHAT_EXPORTS_INBOX || path.join(os.homedir(), 'Downloads');
const LEDGER = path.join(DEST, 'LEDGER.tsv');
const NAME = /^(chatgpt|claude|gemini|grok)-\d{4}-\d{2}-\d{2}-.+\.(md|json|txt|html)$/;

function ensure() {
  fs.mkdirSync(DEST, { recursive: true, mode: 0o700 });
  fs.chmodSync(DEST, 0o700);
  if (!fs.existsSync(LEDGER)) fs.writeFileSync(LEDGER, 'when\taction\tfile\tbytes\tsha256\tfrom\n', { mode: 0o600 });
}
function log(action, file, bytes, sha, from) {
  fs.appendFileSync(LEDGER, [new Date().toISOString(), action, file, bytes, sha, from || ''].join('\t') + '\n');
}
function sha(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 16); }
function exportsIn(dir) { return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => NAME.test(f)) : []; }
function kb(n) { return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB'; }
function stamp(d) { return d.toLocaleString('sv-SE', { hour12: false }).replace('T', ' '); }
function ageDays(d) { return Math.floor((Date.now() - d.getTime()) / 86400000); }

function sweep() {
  ensure();
  const found = exportsIn(INBOX);
  if (!found.length) { console.log('Nothing new in ' + INBOX + '.'); return list(); }
  found.forEach((f) => {
    const from = path.join(INBOX, f);
    let to = path.join(DEST, f);
    if (fs.existsSync(to)) { // never overwrite: keep both, and say so
      const t = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
      to = path.join(DEST, f.replace(/(\.[a-z]+)$/, '-' + t + '$1'));
    }
    fs.renameSync(from, to);
    fs.chmodSync(to, 0o600);
    const st = fs.statSync(to);
    log('moved', path.basename(to), st.size, sha(to), from);
    console.log('moved  ' + path.basename(to) + '  (' + kb(st.size) + ')  from ' + INBOX);
  });
  list();
}

function list() {
  ensure();
  const files = exportsIn(DEST).map((f) => ({ f, st: fs.statSync(path.join(DEST, f)) }))
    .sort((a, b) => b.st.mtime - a.st.mtime);
  const logged = new Set(fs.readFileSync(LEDGER, 'utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t')[2]));
  console.log('\nSaved chats in ' + DEST + ' (' + files.length + ' file' + (files.length === 1 ? '' : 's') + '):');
  if (!files.length) console.log('  none');
  files.forEach(({ f, st }) => {
    console.log('  ' + stamp(st.mtime) + '  ' + String(ageDays(st.mtime)).padStart(3) + ' d  ' + kb(st.size).padStart(9) + '  ' + f + (logged.has(f) ? '' : '   <-- not in the ledger'));
  });
  const stray = exportsIn(INBOX);
  if (stray.length) console.log('\nStill in ' + INBOX + ' (run "chat-exports sweep"): ' + stray.join(', '));
  console.log('\nLedger: ' + LEDGER + '. Delete old ones with: chat-exports purge --older-than 30');
}

function purge(args) {
  ensure();
  const all = args.includes('--all');
  const i = args.indexOf('--older-than');
  const days = i >= 0 ? parseInt(args[i + 1], 10) : NaN;
  if (!all && !(days >= 0)) { console.error('Use --older-than <days> or --all.'); process.exit(2); }
  const yes = args.includes('--yes');
  const victims = exportsIn(DEST).map((f) => ({ f, p: path.join(DEST, f), st: fs.statSync(path.join(DEST, f)) }))
    .filter((x) => all || ageDays(x.st.mtime) >= days);
  if (!victims.length) { console.log('Nothing to delete.'); return; }
  victims.forEach((x) => console.log((yes ? 'deleting ' : 'would delete ') + x.f + '  (' + stamp(x.st.mtime) + ', ' + kb(x.st.size) + ')'));
  if (!yes) { console.log('\nDry run. Add --yes to delete.'); return; }
  victims.forEach((x) => { log('deleted', x.f, x.st.size, sha(x.p), ''); fs.unlinkSync(x.p); });
  console.log('Deleted ' + victims.length + '.');
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'sweep') sweep();
else if (cmd === 'list') list();
else if (cmd === 'purge') purge(rest);
else { console.error('Usage: chat-exports sweep | list | purge --older-than <days> [--yes] | purge --all [--yes]'); process.exit(2); }
