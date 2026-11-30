// Chatmule share pictures for social media: 1:1 (1080 x 1080), 4:5 (1080 x 1350) and 9:16 (1080 x 1920). Usage: node build/share.mjs
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const pw = process.env.PLAYWRIGHT || 'playwright'  // set PLAYWRIGHT to a Playwright install if it is not in node_modules;
const { chromium } = createRequire(import.meta.url)(pw);
mkdirSync(join(HERE, '../out/share'), { recursive: true });
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto('file://' + join(HERE, 'share.html'));
await page.waitForFunction(() => [...document.images].every(im => im.complete && im.naturalWidth > 0));
for (const name of ['square', 'portrait', 'story']) {
  const [w, h] = await page.evaluate(n => layout(n), name);
  await page.screenshot({ path: join(HERE, `../out/share/chatmule-share-${name}.jpg`), type: 'jpeg', quality: 93, clip: { x: 0, y: 0, width: w, height: h } });
}
await browser.close();
