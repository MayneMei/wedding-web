// node run.cjs <terrain.png> <out.webp> [S] [quality]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [, , src, dst, S = '7', q = '0.82'] = process.argv;
// Tree trunks (bottom centre) in terrain pixels; r = canopy radius, h = pine height.
const TREES = [
  ['round', 120, 20, 17], ['round', 228, 63, 16], ['pine', 216, 96, 12, 30], ['round', 199, 124, 17], ['pine', 224, 140, 11, 28],
  ['round', 237, 160, 15], ['round', 225, 196, 17], ['pine', 212, 232, 12, 30], ['round', 227, 270, 17], ['pine', 236, 312, 11, 28],
  ['round', 210, 336, 17], ['round', 163, 394, 18],
  ['round', 14, 108, 17], ['pine', 9, 153, 12, 30], ['round', 32, 170, 17], ['round', 4, 196, 15], ['pine', 6, 249, 12, 30],
  ['round', 6, 300, 16], ['pine', 23, 328, 12, 30], ['round', 10, 414, 16], ['pine', 42, 416, 12, 30],
].map(([kind, x, y, r, h = 0]) => ({ kind, x, y, r, h }));
const FENCES = [{ x0: 16, x1: 68, y: 17 }, { x0: 204, x1: 240, y: 19 }, { x0: -3, x1: 37, y: 386 }, { x0: 198, x1: 240, y: 409 }];
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  p.on('console', (m) => console.log('page:', m.text()));
  await p.setContent('<html><body></body></html>');
  await p.evaluate(([t, trees, fences]) => { window.TERRAIN = t; window.TREES = trees; window.FENCES = fences; },
    ['data:image/png;base64,' + fs.readFileSync(src).toString('base64'), TREES, FENCES]);
  await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'paint.js'), 'utf8') });
  const url = await p.evaluate(([s, q]) => paint({ S: +s, quality: +q }), [S, q]);
  fs.writeFileSync(dst, Buffer.from(url.split(',')[1], 'base64'));
  console.log('wrote', dst, fs.statSync(dst).size);
  await b.close();
})();
