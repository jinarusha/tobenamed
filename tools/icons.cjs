// Paints the home-screen icons with the same pixel brush as the arcade menu.
// Requires Google Chrome and playwright-core:
//   npm install --prefix .context/tmp --no-save playwright-core
//   NODE_PATH=.context/tmp/node_modules node tools/icons.cjs
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const root = path.join(__dirname, '..');
const out = path.join(root, 'arcade', 'icons');
const art = fs.readFileSync(path.join(root, 'arcade', 'art.js'), 'utf8');
const brush = art.slice(art.indexOf('const ink'), art.indexOf('  function scenery'));

// [file, painted grid, output size, maskable]. Integer scales keep the pixels
// square. The maskable scene uses a larger grid so the car stays inside the
// circle that launchers keep.
const icons = [
  ['icon-512.png', 64, 512, false],
  ['icon-192.png', 64, 192, false],
  ['apple-touch-icon.png', 60, 180, false],
  ['maskable-512.png', 96, 512, true],
  ['favicon-32.png', 32, 32, false],
];

function paint(grid, maskable) {
  const scene = document.createElement('canvas');
  const g = grid;
  const { box, oval, gradient, glow, stars, cloud, mountain, pine, car, rand } = brush(scene, g, g);
  const horizon = Math.round(g * (maskable ? 0.6 : 0.62));
  const road = Math.round(g * (maskable ? 0.71 : 0.75));
  gradient(0, horizon + 2, '#494489', '#8062b0', '#dc81aa', '#ffa377', '#ffde91');
  stars(g * 0.5, g * 0.32);
  const sx = Math.round(g * 0.66),
    sy = Math.round(horizon - g * 0.12),
    sr = Math.max(3, Math.round(g * 0.13));
  glow(sx, sy, g * 0.42, '#ffb141');
  oval(sx, sy, sr, sr, '#fff5ad');
  for (let i = 0; i < 4; i++) box(sx - sr - 3, sy + 2 + i * 2, sr * 2 + 6, 1, '#ffac7190');
  if (g >= 60) {
    cloud(g * 0.18, g * 0.3, g * 0.32, '#d978a1', '#fa909a', '#ffc08a');
    cloud(g * 0.98, horizon - g * 0.05, g * 0.3, '#ff9d80', '#ffc180', '#ffdc90');
  }
  mountain(horizon - g * 0.04, g * 0.05, '#db7890', 5, 0.5);
  mountain(horizon, g * 0.06, '#a35d91', 3, 0.5);
  mountain(horizon + g * 0.05, g * 0.05, '#674d87', 4, 0.5);
  if (g >= 60)
    for (let i = 0; i < g * 0.6; i++) pine(rand(g), road - 2, 3 + rand(g * 0.1), '#27264c');
  box(0, road - 4, g, 3, '#423258');
  box(0, road - 4, g, 1, '#d47e80');
  box(0, road - 1, g, g, '#221f40');
  box(0, road, g, 1, '#ffa061');
  for (let i = 2; i < g; i += 14) box(i, road + Math.round((g - road) * 0.62), 8, 1, '#c58177');

  if (g >= 60) {
    // The car is 48 pixels wide with luggage on the roof.
    car(Math.round((g - 48) / 2), road - 21);
  } else {
    // Favicon: a simplified car that stays readable at 32 pixels.
    const x = 6,
      y = road - 10;
    box(x + 2, y, 13, 4, '#201c40');
    box(x + 3, y + 1, 11, 2, '#855077');
    box(x, y + 4, 21, 6, '#201c40');
    box(x + 1, y + 4, 19, 4, '#ed4a3e');
    box(x + 1, y + 4, 18, 1, '#ff925a');
    box(x + 18, y + 5, 2, 1, '#fffba2');
    box(x + 4, y - 2, 6, 2, '#faaa46');
    for (const dx of [4, 16]) {
      box(x + dx - 2, y + 8, 4, 3, '#201c40');
      box(x + dx - 1, y + 9, 1, 1, '#fff6d5');
    }
  }
  return scene;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  await page.setContent('<!doctype html><body></body>');
  await page.addScriptTag({ content: brush + '\nwindow.brush = brush;\nwindow.paint = ' + paint });
  fs.mkdirSync(out, { recursive: true });
  for (const [file, grid, size, maskable] of icons) {
    const data = await page.evaluate(
      ([grid, size, maskable]) => {
        const scene = paint(grid, maskable);
        const icon = document.createElement('canvas');
        icon.width = icon.height = size;
        const c = icon.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.drawImage(scene, 0, 0, size, size);
        return icon.toDataURL('image/png').split(',')[1];
      },
      [grid, size, maskable],
    );
    fs.writeFileSync(path.join(out, file), Buffer.from(data, 'base64'));
    console.log('wrote arcade/icons/' + file);
  }
  await browser.close();
})();
