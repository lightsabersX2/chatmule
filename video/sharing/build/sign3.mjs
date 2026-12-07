// Cuts the hanging sign out of painting E so it can swing: art/sign-E-plate.png (sky where it hung) and art/sign-E-hang.png (chains and board).
//   PLAYWRIGHT=<playwright dir> node sharing/build/sign3.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const ART = fileURLToPath(new URL('../art/', import.meta.url));
const browser = await chromium.launch(), page = await browser.newPage();
const out = await page.evaluate(async url => {
  const im = new Image(); im.src = url; await im.decode();
  const W = im.width, H = im.height, canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  // Traced on a 3x enlargement of the crop at (540, 420).
  const Z = pts => pts.map(([x, y]) => [540 + x / 3, 420 + y / 3]);
  const SHAPES = [
    Z([[214,630],[1024,630],[1043,686],[1096,712],[1096,1004],[1052,1026],[1028,1090],[203,1104],[176,1044],[115,1016],[113,714],[176,688],[196,640]]),
    Z([[292,496],[372,496],[372,640],[292,640]]), Z([[846,496],[928,496],[928,640],[846,640]])];
  const mask = (grow, blur) => { const c = canvas(W, H), g = c.getContext('2d'); g.filter = `blur(${blur}px)`; g.fillStyle = g.strokeStyle = '#000'; g.lineWidth = grow * 2; g.lineJoin = 'round';
    for (const p of SHAPES) { g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill(); if (grow) g.stroke(); } return g.getImageData(0, 0, W, H).data; };
  const c = canvas(W, H), g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const src = g.getImageData(0, 0, W, H), plate = g.getImageData(0, 0, W, H), wide = mask(4, 0), soft = mask(0, 0.7);
  const at = (x, y) => (y * W + x) * 4, mean = [0, 0, 0];
  for (let y = 430; y < 490; y++) for (let x = 600; x < 660; x++) for (let k = 0; k < 3; k++) mean[k] += src.data[at(x, y) + k] / 3600;
  for (let y = 586; y < H; y++) {  // from 586 down, so the beam stays
    const sky = [0, 1, 2].map(k => { const v = []; for (let x = 908; x < 916; x++) v.push(src.data[at(x, y) + k]); return v.sort((a, b) => a - b)[4]; });
    for (let x = 0; x < W; x++) if (wide[at(x, y) + 3] > 20) for (let k = 0; k < 3; k++)  // sky just right of the board, row by row, with the grain of the sky above the beam
      plate.data[at(x, y) + k] = sky[k] + src.data[at(600 + x % 60, 430 + (y + (x * 7) % 3) % 60) + k] - mean[k];
  }
  g.putImageData(plate, 0, 0); const a = c.toDataURL('image/png');
  for (let i = 3; i < src.data.length; i += 4) src.data[i] = soft[i];
  g.putImageData(src, 0, 0);
  const h = canvas(332, 205); h.getContext('2d').drawImage(c, 576, 585, 332, 205, 0, 0, 332, 205);
  return [a, h.toDataURL('image/png')];
}, 'data:image/png;base64,' + readFileSync(ART + 'chatmule-film2-E-stagecoach-stop.png').toString('base64'));
out.forEach((u, i) => writeFileSync(ART + ['sign-E-plate.png', 'sign-E-hang.png'][i], Buffer.from(u.split(',')[1], 'base64')));
await browser.close();
