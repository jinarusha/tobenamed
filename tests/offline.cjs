// Serves the arcade over http, lets it save itself, then plays every game
// with the network off. Also checks updates and the add-to-home-screen card.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const build = require('../tools/offline.cjs');

const root = path.resolve(__dirname, '..');
// Match the GitHub Pages project path. Absolute links to the host root
// would work on localhost at / and break when published.
const base = '/tobenamed';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};
const games = ['scenery-hop', 'backseat-beat', 'one-more-drop', 'rain-lens', 'rain-lens-astra'];

function serve() {
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (!pathname.startsWith(base + '/')) return response.writeHead(404).end();
    let file = pathname.slice(base.length);
    if (file.endsWith('/')) file += 'index.html';
    const full = path.join(root, file);
    if (!full.startsWith(root) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      response.writeHead(404).end();
      return;
    }
    let body = fs.readFileSync(full);
    // Pretend a new version was published.
    if (file === '/sw.js' && server.version) body = body.toString().replace(/VERSION = '\w+'/, `VERSION = '${server.version}'`);
    response.writeHead(200, { 'content-type': types[path.extname(full)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    response.end(body);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function verify(browser, origin, server) {
  const { source, next, files } = build();
  assert.equal(source, next, 'sw.js is out of date. Run: node tools/offline.cjs');

  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(origin + '/');
  assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), origin + '/');
  const cached = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((done) => navigator.serviceWorker.addEventListener('controllerchange', done, { once: true }));
    const keys = await caches.keys();
    return { keys, count: (await (await caches.open(keys[0])).keys()).length };
  });
  assert.equal(cached.keys.length, 1);
  assert.equal(cached.count, files.length);

  const manifest = await page.evaluate(async () => {
    const href = document.querySelector('link[rel=manifest]').href;
    const data = await (await fetch(href)).json();
    const icons = await Promise.all(
      data.icons.map(async (icon) => {
        const image = new Image();
        image.src = new URL(icon.src, href).href;
        await image.decode();
        return [icon.sizes, image.naturalWidth + 'x' + image.naturalHeight];
      }),
    );
    return { data, icons };
  });
  for (const [sizes, actual] of manifest.icons) assert.equal(actual, sizes);
  assert.equal(manifest.data.start_url, './');
  assert.equal(new URL(manifest.data.scope, origin + '/').href, origin + '/');
  assert.equal(new URL(manifest.data.shortcuts[0].url, origin + '/').href, origin + '/#long-drive');
  const cdp = await context.newCDPSession(page);
  // Test windows are private, where Chrome never offers to install anything.
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  const blocking = installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito');
  assert.deepEqual(blocking, [], 'Chrome should be able to install the arcade');

  // No signal from here on.
  const failed = [];
  page.on('requestfailed', (request) => failed.push(request.url()));
  await context.setOffline(true);
  await page.reload();
  await page.locator('#games').waitFor();
  assert.equal(await page.evaluate(() => document.fonts.check('24px Jersey')), true);

  for (const game of games) {
    await page.evaluate((game) => (location.hash = 'daydream/' + game), game);
    await page.locator('#window-seat').waitFor();
    await page.waitForTimeout(400);
    await page.locator('#view').tap({ position: { x: 190, y: 300 } });
    await page.waitForTimeout(200);
    await page.evaluate(() => (location.hash = ''));
    await page.locator('#menu').waitFor();
  }
  await page.evaluate(() => (location.hash = 'long-drive'));
  await page.locator('#window-seat').waitFor();
  await page.evaluate(() => (location.hash = ''));

  await page.locator('#classic').tap();
  for (const game of games) {
    await page.evaluate((game) => (location.hash = game), game);
    const frame = page.frameLocator('iframe');
    await frame.locator('main, #app').first().waitFor();
    const [styles, ...size] = await page
      .locator('iframe')
      .evaluate((f) => [f.contentDocument.styleSheets.length, f.offsetWidth, f.offsetHeight]);
    assert.ok(styles > 0, game + ' should load its styles offline');
    assert.deepEqual(size, [390, 844], game + ' should fill the screen');
    await page.evaluate(() => (location.hash = ''));
  }
  await page.locator('#gentle').tap();

  // Games opened on their own, and a page that was never saved.
  const direct = await page.goto(origin + '/scenery-hop/');
  assert.equal(direct.status(), 200);
  assert.match(await page.title(), /Scenery Hop/);
  await page.goto(origin + '/somewhere/else');
  await page.locator('#games').waitFor();
  assert.deepEqual(failed.filter((url) => !url.includes('/somewhere/')), []);

  // A new version installs in the background and takes over at the next launch.
  await context.setOffline(false);
  server.version = 'next-version';
  await page.goto(origin + '/');
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration.update();
    const waiting = () => registration.waiting;
    for (let i = 0; i < 100 && !waiting(); i++) await new Promise((r) => setTimeout(r, 100));
  });
  await page.reload();
  await page.waitForFunction(async () => (await caches.keys()).join() === 'backseat-arcade-next-version');
  await page.locator('#games').waitFor();

  // Add to home screen where the browser offers it.
  assert.equal(await page.locator('#install').isHidden(), true);
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = () => (window.prompted = true);
    event.userChoice = Promise.resolve({ outcome: 'accepted' });
    dispatchEvent(event);
  });
  await page.locator('#install').tap();
  await page.locator('#install-card').waitFor();
  assert.equal(await page.locator('#install-steps').isHidden(), true);
  await page.locator('#offline-status.ready').waitFor();
  const chosen = await page.locator('[data-game].active').getAttribute('data-game');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('[data-game].active').getAttribute('data-game'), chosen, 'Arrows in the card should not pick a game');
  await page.screenshot({ path: path.join(root, '.context/tmp/offline-card-android.png') });
  await page.locator('#install-now').tap();
  assert.equal(await page.evaluate(() => window.prompted), true);
  assert.equal(await page.locator('#install-card').isVisible(), false);
  assert.equal(await page.locator('#install').isHidden(), true);
  assert.deepEqual(errors, []);
  await context.close();

  // iPhone and iPad have no prompt, so the card shows the Share menu steps.
  const ios = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  });
  const phone = await ios.newPage();
  phone.on('pageerror', (error) => errors.push(error.message));
  await phone.goto(origin + '/');
  await phone.locator('#install').waitFor();
  await phone.screenshot({ path: path.join(root, '.context/tmp/offline-menu-ios.png') });
  await phone.locator('#install').tap();
  await phone.locator('#install-steps').waitFor();
  assert.equal(await phone.locator('#install-now').isHidden(), true);
  await phone.locator('#offline-status.ready').waitFor();
  await phone.screenshot({ path: path.join(root, '.context/tmp/offline-card-ios.png') });
  await phone.getByRole('button', { name: 'Not now' }).tap();
  assert.equal(await phone.locator('#install-card').isVisible(), false);
  assert.deepEqual(errors, []);
  await ios.close();
  console.log(`Saved ${files.length} files, then played all five games, Long Drive and Classic offline.`);
}

(async () => {
  const server = await serve();
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
  try {
    await verify(browser, 'http://127.0.0.1:' + server.address().port + base, server);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
