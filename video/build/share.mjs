// Chatmule share pictures for social media: 1:1 (1080 x 1080), 4:5 (1080 x 1350) and 9:16 (1080 x 1920), one of each per headline.
// Usage: node build/share.mjs   (writes out/share/chatmule-<size>-<letter>.jpg and one overview sheet per size)
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, '../out/share');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const HEADLINES = { a: 'The internet’s hardest-working mule.', b: 'Good chats deserve a ride home.', c: 'Take your chats with you.', d: 'One chat. One very determined mule.', e: 'From chat to file.' };
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto('file://' + join(HERE, 'share.html'));
await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0));
for (const size of ['square', 'portrait', 'story']) {
  const files = [];
  for (const [k, text] of Object.entries(HEADLINES)) {
    const [w, h] = await page.evaluate(([n, t]) => layout(n, t), [size, text]);
    files.push(join(OUT, `chatmule-${size}-${k}.jpg`));
    await page.screenshot({ path: files.at(-1), type: 'jpeg', quality: 93, clip: { x: 0, y: 0, width: w, height: h } });
  }
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}]scale=432:-1[v${i}]`).join(';') + ';' + files.map((_, i) => `[v${i}]`).join('') + 'hstack=5', join(OUT, `overview-${size}.jpg`)]);
}
await browser.close();
