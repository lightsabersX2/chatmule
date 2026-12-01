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
const cues = JSON.parse(readFileSync(join(ROOT, 'audio/cues.json'), 'utf8')), FPS = 30, END = cues.end, LIFT = cues.lift;  // from sharing/build/mix.py
const V = join(ROOT, 'voice/takes/adam');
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
// --lowres runs only this check; --force renders anyway.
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
const bad = await lowres();
console.log(bad.length ? 'LOW-RES pictures (over ' + LIMIT + 'x for 0.3 s or more):\n  ' + bad.join('\n  ') : 'low-res check passed: no picture over ' + LIMIT + 'x');
if (process.argv.includes('--lowres')) { await browser.close(); process.exit(bad.length ? 1 : 0); }
if (bad.length && !process.argv.includes('--force')) { await browser.close(); process.exit(1); }
if (stills) {
  mkdirSync(join(ROOT, 'out/stills'), { recursive: true });
  for (const t of stills) await shot(t, join(ROOT, `out/stills/t${t.toFixed(2).padStart(5, '0')}.jpg`));
} else {
  mkdirSync(join(ROOT, 'frames'), { recursive: true }); mkdirSync(join(ROOT, 'out'), { recursive: true });
  const n = Math.round(END * FPS);
  const j = process.argv.indexOf('--from'), f0 = j > 0 ? Math.floor(Number(process.argv[j + 1]) * FPS) : 0;
  for (let f = f0; f < n; f++) await shot(f / FPS, join(ROOT, `frames/f${String(f).padStart(5, '0')}.jpg`));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(ROOT, 'frames/f%05d.jpg'), '-vf', 'scale=in_range=pc:out_range=tv,noise=c0s=5:c0f=t+u,format=yuv420p',
    '-c:v', 'libx264', '-crf', '17', '-tune', 'grain', '-pix_fmt', 'yuv420p', join(ROOT, 'out/chatmule-sharing-silent.mp4')]);
}
await browser.close();
