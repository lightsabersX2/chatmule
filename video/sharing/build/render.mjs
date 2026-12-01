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
await page.goto('file://' + join(HERE, 'film.html'));
await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0));
await page.evaluate(([w, l, e, lift]) => setup(w, l, e, lift), [words, lines, END, LIFT]);
const shot = async (t, path) => { await page.evaluate(x => draw(x), t); await page.screenshot({ path, type: 'jpeg', quality: 95 }); };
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
