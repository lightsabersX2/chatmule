// Chatmule film 2 (sharing a chat), 1080 x 1920 at 30 fps. Every frame is draw(t) in build/film.html, screenshotted with Playwright.
// Usage: node sharing/build/render.mjs [--stills t1,t2,...] [--from seconds]
// Stills go to out/stills/, a full render to frames/ and out/chatmule-launch-silent.mp4. --from renders only the frames from that time on
// and keeps the earlier ones, for a change late in the film.
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..');  // ROOT is the sharing folder
const pw = process.env.PLAYWRIGHT || 'playwright'  // set PLAYWRIGHT to a Playwright install if it is not in node_modules;
const { chromium } = createRequire(import.meta.url)(pw);
const cues = JSON.parse(readFileSync(join(ROOT, process.env.CUES || 'audio/cues.json'), 'utf8')), FPS = 30, END = cues.end, LIFT = cues.lift;  // from sharing/build/mix.py
const V = join(ROOT, process.env.VOICE || 'voice/takes/adam');  // VOICE=voice/takes/adam/film3 renders film 3
const words = JSON.parse(readFileSync(join(V, 'words.json'), 'utf8')), lines = JSON.parse(readFileSync(join(V, 'lines.json'), 'utf8'));
const i = process.argv.indexOf('--stills'), stills = i > 0 ? process.argv[i + 1].split(',').map(Number) : null;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto('file://' + join(HERE, process.env.FILM || 'film.html'));  // FILM=<file in build/> renders another version, e.g. for the low-res test
await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0));
await page.evaluate(([w, l, e, lift]) => setup(w, l, e, lift), [words, lines, END, LIFT]);
const shot = async (t, path) => { await page.evaluate(x => draw(x), t); await page.screenshot({ path, type: 'jpeg', quality: 95 }); };
// Low-res gate (Adam, 2026-12-01: the sunset crop was upscaled 2.46x and looked soft). Every 0.1 s, each visible, unblurred picture's
// on-screen width is divided by its own pixel width; above LIMIT for 0.3 s or longer (a fast punch-in is allowed) stops the render.
// --check (or --lowres) runs only the checks; --force renders anyway.
const LIMIT = 1.5;
async function lowres() {
  const runs = {}, bad = [];
  for (let t = 0; t < END; t += 0.1) {
    const hits = await page.evaluate(([x, lim]) => { draw(x); const out = [];
      for (const im of document.images) {
        const r = im.getBoundingClientRect(); if (!im.naturalWidth || r.right < 0 || r.left > 1080 || r.bottom < 0 || r.top > 1920) continue;
        let o = 1, blur = false; for (let e = im; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e);
          o *= +cs.opacity; if (cs.visibility === 'hidden' || cs.display === 'none') o = 0; if (/blur\(([1-9])/.test(cs.filter)) blur = true; }
        if (o < 0.05 || blur) continue;
        const k = r.width / im.naturalWidth; if (k > lim) out.push([im.getAttribute('src'), +k.toFixed(2)]);
      } return out; }, [t, LIMIT]);
    const now = new Set(hits.map(h => h[0]));
    for (const [src, k] of hits) { runs[src] = (runs[src] || 0) + 1; if (runs[src] === 3) bad.push(`${src} at ${(t - 0.2).toFixed(1)} s: ${k}x`); }
    for (const src of Object.keys(runs)) if (!now.has(src)) runs[src] = 0;
  }
  return bad;
}
// Safe-zone gate (Adam, 2026-12-01). Every subject marked in film.html (SUBJECTS) must sit at least 85 % inside the area Reels and TikTok
// leave free (x 60 to 1020, y 220 to 1500, minus the button column right of x 960 below y 900), and a face or story object may not sit
// more than 15 % under the caption line (y 1225 to 1355) while a caption shows. Checked every 0.1 s while its picture is fully on screen and sharp.
async function safezone() {
  const runs = {}, bad = [];
  for (let t = 0; t < END; t += 0.1) {
    const hits = await page.evaluate(x => { draw(x); const out = [], cap = +getComputedStyle(document.getElementById('cap')).opacity > 0.3 && document.getElementById('cap').textContent;
      const safe = (px, py) => px >= 60 && px <= 1020 && py >= 220 && py <= 1500 && !(px > 960 && py > 900);
      for (const m of document.querySelectorAll('.subj')) {
        let o = 1, blur = false; for (let e = m.parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e);
          o *= +cs.opacity; if (cs.visibility === 'hidden') o = 0; if (/blur\(([1-9])/.test(cs.filter)) blur = true; }
        if (o < 0.9 || blur) continue;
        if (m.dataset.when && !window.subjectDue(m.dataset.when, x)) continue;
        const r = m.getBoundingClientRect(); let inside = 0, under = 0;
        for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { const px = r.left + (i + 0.5) * r.width / 10, py = r.top + (j + 0.5) * r.height / 10;
          if (safe(px, py)) inside++; if (cap && py >= 1225 && py <= 1355) under++; }
        if (inside < 85) out.push([m.dataset.pic + ' ' + m.dataset.name, `${inside}% inside the safe zone`]);
        else if (under > 15) out.push([m.dataset.pic + ' ' + m.dataset.name, `${under}% under the caption`]);
      } return out; }, t);
    const now = new Set(hits.map(h => h[0]));
    for (const [k, why] of hits) { runs[k] = (runs[k] || 0) + 1; if (runs[k] === 3) bad.push(`${k} at ${(t - 0.2).toFixed(1)} s: ${why}`); }
    for (const k of Object.keys(runs)) if (!now.has(k)) runs[k] = 0;
  }
  return bad;
}
// Edge gate (Adam, 2026-12-01: a picture moved up without scaling showed the page background as a blue band). Every picture fully on
// screen must cover the whole 1080 x 1920 frame.
async function edges() {
  const runs = {}, bad = [];
  for (let t = 0; t < END; t += 0.1) {
    const hits = await page.evaluate(x => { draw(x); const out = [];
      for (const p of document.querySelectorAll('.scene > .pic')) {
        let o = 1; for (let e = p; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); o *= +cs.opacity; if (cs.visibility === 'hidden') o = 0; }
        if (o < 0.9) continue;
        if (getComputedStyle(p).display === 'none') continue;
        const r = p.getBoundingClientRect(), gap = Math.max(r.left, r.top, 1080 - r.right, 1920 - r.bottom);
        if (gap > 1) out.push([p.id, `${Math.round(gap)} px of frame uncovered`]);
      } return out; }, t);
    const now = new Set(hits.map(h => h[0]));
    for (const [k, why] of hits) { runs[k] = (runs[k] || 0) + 1; if (runs[k] === 2) bad.push(`${k} at ${(t - 0.1).toFixed(1)} s: ${why}`); }
    for (const k of Object.keys(runs)) if (!now.has(k)) runs[k] = 0;
  }
  return bad;
}
// Blink gate (Adam, 2026-12-07: the lid did not cover the whole eye at 0:08). At every frame where a lid is fully down, no light eye-white may be left
// inside the eye's box widened by 15 %; the fur-coloured lid and its dark line are not white. Checked on a screenshot of that frame.
async function blinks() {
  const bad = [], seen = new Set(), peak = {};
  for (let f = 0; f < END * FPS; f++) {
    const t = f / FPS;
    const eyes = await page.evaluate(x => { draw(x); const out = [];
      document.querySelectorAll('.eye').forEach((e, i) => { const l = e.firstChild, r = e.getBoundingClientRect(); let o = 1;
        for (let n = e; n && n !== document.body; n = n.parentElement) { const cs = getComputedStyle(n); o *= +cs.opacity; if (cs.visibility === 'hidden' || cs.display === 'none') o = 0; }
        const hh = parseFloat(l.style.height) || 0; out.push([i, r.left, r.top, r.width, r.height, hh, o]); });
      return out; }, t);
    for (const [i, x, y, w, h, hh, o] of eyes) {
      if (o <= 0.5) continue;
      if (hh > 0) peak[i] = Math.max(peak[i] || 0, hh);
      else if (peak[i]) { if (peak[i] < 99.5) bad.push(`eye ${i} before ${t.toFixed(2)} s: the lid stops at ${peak[i].toFixed(0)}% and never closes`); peak[i] = 0; }
      if (hh < 99.5) continue;
      const clip = { x: Math.max(0, x - w * 0.15), y: Math.max(0, y - h * 0.15), width: Math.min(1080, w * 1.3), height: Math.min(1920, h * 1.3) };
      const b64 = (await page.screenshot({ clip, type: 'png' })).toString('base64');
      const white = await page.evaluate(async d => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
        const p = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < p.length; k += 4) if (Math.min(p[k], p[k + 1], p[k + 2]) > 225) n++; return n / (p.length / 4); }, b64);
      if (white > 0.004 && !seen.has(i)) { seen.add(i); bad.push(`eye ${i} at ${t.toFixed(2)} s: ${(white * 100).toFixed(1)}% white left inside a closed lid`); }
    }
  }
  return bad;
}
const open = await edges();
console.log(open.length ? 'EDGE faults:\n  ' + open.join('\n  ') : 'edge check passed');
const blinkBad = await blinks();
console.log(blinkBad.length ? 'BLINK faults:\n  ' + blinkBad.join('\n  ') : 'blink check passed');
const unsafe = (await safezone()).concat(open, blinkBad);
console.log(unsafe.length ? 'SAFE-ZONE faults (0.3 s or more):\n  ' + unsafe.join('\n  ') : 'safe-zone check passed');
const lowList = await lowres(), bad = lowList.concat(unsafe);
console.log(lowList.length ? 'LOW-RES pictures (over ' + LIMIT + 'x for 0.3 s or more):\n  ' + lowList.join('\n  ') : 'low-res check passed: no picture over ' + LIMIT + 'x');
if (process.argv.includes('--lowres') || process.argv.includes('--check')) { await browser.close(); process.exit(bad.length ? 1 : 0); }
if (bad.length && !process.argv.includes('--force')) { await browser.close(); process.exit(1); }
if (stills) {
  mkdirSync(join(ROOT, 'out/stills'), { recursive: true });
  for (const t of stills) await shot(t, join(ROOT, `out/stills/${process.env.STILLS || ''}t${t.toFixed(2).padStart(5, '0')}.jpg`));
} else {
  const FR = join(ROOT, process.env.FRAMES || 'frames'); mkdirSync(FR, { recursive: true }); mkdirSync(join(ROOT, 'out'), { recursive: true });
  const n = Math.round(END * FPS);
  const j = process.argv.indexOf('--from'), f0 = j > 0 ? Math.floor(Number(process.argv[j + 1]) * FPS) : 0;
  for (let f = f0; f < n; f++) await shot(f / FPS, join(FR, `f${String(f).padStart(5, '0')}.jpg`));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(FR, 'f%05d.jpg'), '-vf', 'scale=in_range=pc:out_range=tv,noise=c0s=5:c0f=t+u,format=yuv420p',
    '-c:v', 'libx264', '-crf', '17', '-tune', 'grain', '-pix_fmt', 'yuv420p', join(ROOT, 'out', process.env.OUT || 'chatmule-sharing-silent.mp4')]);
}
await browser.close();
