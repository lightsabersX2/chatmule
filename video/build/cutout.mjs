// Removes the white ground around a drawing: white that is connected to the picture's edge becomes transparent, white inside the drawing stays.
// Usage: node build/cutout.mjs <in.png> <out.png> [threshold 0-255, default 236]
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const pw = process.env.PLAYWRIGHT || 'playwright'  // set PLAYWRIGHT to a Playwright install if it is not in node_modules;
const { chromium } = createRequire(import.meta.url)(pw);
const [src, dst, thr = '236'] = process.argv.slice(2);
const browser = await chromium.launch(), page = await browser.newPage();
const data = await page.evaluate(async ([b64, thr]) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
  const c = document.createElement('canvas'), w = c.width = im.width, h = c.height = im.height, x = c.getContext('2d');
  x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h), q = [];
  const white = i => Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) >= thr;
  for (let i = 0; i < w; i++) q.push(i, (h - 1) * w + i);
  for (let j = 0; j < h; j++) q.push(j * w, j * w + w - 1);
  while (q.length) { const i = q.pop(); if (seen[i] || !white(i)) continue; seen[i] = 1;
    const cx = i % w; if (cx > 0) q.push(i - 1); if (cx < w - 1) q.push(i + 1); if (i >= w) q.push(i - w); if (i < w * (h - 1)) q.push(i + w); }
  // Soften the edge: a kept pixel beside removed ones fades by how many of its eight neighbours are gone.
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i;
    if (seen[k]) { p[k * 4 + 3] = 0; continue; }
    let n = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= w || b >= h || seen[b * w + a]) n++; }
    if (n) p[k * 4 + 3] = Math.round(255 * (1 - n / 12)); }
  x.putImageData(d, 0, 0); return c.toDataURL('image/png').split(',')[1];
}, [readFileSync(src).toString('base64'), Number(thr)]);
writeFileSync(dst, Buffer.from(data, 'base64')); await browser.close();
