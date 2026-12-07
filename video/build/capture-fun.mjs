// Captures the real Chatmule website demo for the launch film. Usage: node build/capture.mjs
// Writes capture/<name>.png (540 px wide viewport at 2x, so 1080 px wide).
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const pw = process.env.PLAYWRIGHT || 'playwright'  // set PLAYWRIGHT to a Playwright install if it is not in node_modules;
const { chromium } = createRequire(import.meta.url)(pw);
const SITE = process.env.SITE || 'http://localhost:8761/index.html';
const OUT = process.env.OUT || 'capture-fun';  // film 3: OUT=capture-fun3 SITE=<local copy with the tabs chat>
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
for (const demo of ['', 'md', 'html', 'pdf', 'obsidian', 'json', 'txt']) {
  await page.goto(SITE + (demo ? `?demo=${demo}` : ''), { waitUntil: 'networkidle' });
  await page.waitForTimeout(4500);
  const name = demo || 'start';
  if (!demo) await page.screenshot({ path: join(HERE, `../${OUT}/page-top.png`) });
  await page.locator('#demo').screenshot({ path: join(HERE, `../${OUT}/demo-${name}.png`) });
  for (const sel of ['#demo .pop', '#demo .demo-stage > :first-child']) {
    const el = page.locator(sel).first();
    if (await el.count()) await el.screenshot({ path: join(HERE, `../${OUT}/${sel.includes('pop') ? 'pop' : 'window'}-${name}.png`) });
  }
}
await page.goto(SITE, { waitUntil: 'networkidle' });
await page.screenshot({ path: join(HERE, `../${OUT}/page-full.png`), fullPage: true });
await browser.close();
