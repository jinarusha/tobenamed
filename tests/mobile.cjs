// Real touch events, including flicks off a control and rotation mid-game.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const games = ['scenery-hop', 'backseat-beat', 'one-more-drop', 'rain-lens', 'rain-lens-astra'];
const phone = { width: 390, height: 844 },
  wide = { width: 844, height: 390 };

async function checkControls(frame, context) {
  const problems = await frame.evaluate(() => {
    const errors = [];
    for (const button of document.querySelectorAll('button')) {
      const b = button.getBoundingClientRect();
      if (!b.width || !b.height || getComputedStyle(button).visibility === 'hidden') continue;
      const name = button.id || button.dataset.game || button.title || button.className;
      if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
        errors.push(name + ' outside the screen');
      if (b.width < 43.9 || b.height < 43.9) errors.push(name + ' too small');
      if (!button.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)))
        errors.push(name + ' covered');
    }
    const labels = [...document.querySelectorAll('[title],[aria-label]')].map(
      (el) => el.title + ' ' + el.ariaLabel,
    );
    if (
      /\b(spacebar|space|keyboard|arrow keys)\b|\((?:Esc|[A-Z])\)/i.test(
        [document.body.innerText, ...labels].join('\n'),
      )
    )
      errors.push('keyboard prompt');
    return errors;
  });
  assert.deepEqual(problems, [], context + ' ' + problems.join(', '));
}

async function verify(browser) {
  const page = await browser.newPage({ viewport: phone, hasTouch: true, isMobile: true });
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(5500);
  await page.addInitScript(() => {
    let now = 1000,
      id = 0;
    const queue = new Map();
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => {
      queue.set(++id, fn);
      return id;
    };
    window.cancelAnimationFrame = (k) => queue.delete(k);
    window.tick = (seconds) => {
      for (const end = now + seconds * 1000; now < end;) {
        now = Math.min(end, now + 40);
        const calls = [...queue.values()];
        queue.clear();
        for (const fn of calls) fn(now);
      }
    };
  });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
  await page.evaluate(() => {
    const draw = Road.landscape;
    Road.landscape = (d) => {
      if (d.canvas.id === 'view') window.ride = d;
      draw(d);
    };
  });
  const tick = (s = 0.08) => page.evaluate((t) => tick(t), s);
  const tap = (selector) => page.locator(selector).tap();
  const open = async (id) => {
    await tap('[data-game="' + id + '"]');
    await page.locator('#view').waitFor();
    await tick();
  };
  const exit = async () => {
    await tap('#drive-home');
    await page.locator('#menu').waitFor();
  };
  const rotate = async (viewport) => {
    await page.setViewportSize(viewport);
    await page.waitForFunction(
      () => ride.w === ride.canvas.clientWidth && ride.h === ride.canvas.clientHeight,
      null,
      { polling: 25 },
    );
    await tick();
  };
  const swipe = async (element, x1 = 0.8, y1 = 0.5, x2 = 0.2, y2 = 0.5) => {
    const b = await element.boundingBox();
    const send = (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x == null ? [] : [{ x: b.x + b.width * x, y: b.y + b.height * y }],
      });
    await send('touchStart', x1, y1);
    await send('touchMove', (x1 + x2) / 2, (y1 + y2) / 2);
    await send('touchMove', x2, y2);
    await send('touchEnd');
  };
  const view = page.locator('#view');
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [375, 667],
    [667, 375],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await checkControls(page, 'menu ' + width);
    await open('scenery-hop');
    await checkControls(page, 'ride ' + width);
    assert.equal(await page.evaluate(() => ride.interval), 60);
    assert.ok(await page.locator('#star-chart').isHidden());
    await exit();
  }

  await page.setViewportSize(phone);
  await open('scenery-hop');
  await view.tap();
  await tick(1.1);
  await rotate(wide);
  assert.ok(await page.evaluate(() => ride.game.step === 1 && !ride.paused));
  await tap('#camera');
  await swipe(page.locator('#station'));
  assert.ok(await page.evaluate(() => ride.index === 1 && ride.game.step === 1 && !ride.paused));
  await tick(1.1);
  assert.ok(await page.evaluate(() => !ride.fade), 'Manual changes should still feel immediate');
  await tap('#camera');
  await tap('#last-print');
  await rotate(phone);
  assert.ok(await page.evaluate(() => ride.paused));
  await swipe(page.locator('#photo-view'));
  assert.equal(await page.locator('#photo-number').textContent(), '2 / 2');
  await tap('#album-close');
  await exit();

  await open('backseat-beat');
  const pane = await view.boundingBox();
  const fingers = [0, 4].map((i, id) => ({
    x: pane.x + pane.width * 0.86,
    y: pane.y + pane.height * (0.82 - 0.12 * i),
    id,
  }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const chord = await page.evaluate(() => ({
    bells: ride.game.taps.map((t) => t.pitch),
    echoes: new Set(ride.game.taps.map((t) => t.echo)).size,
    voices: new Set(ride.audio.history.filter((n) => n.at === ride.viewTime).map((n) => n.pitch)).size,
  }));
  assert.deepEqual(chord, { bells: [0, 4], echoes: 1, voices: 2 });
  await tick(0.2);
  await swipe(view, 0.72, 0.84, 0.72, 0.19);
  await tick(0.6);
  const pitches = () => page.evaluate(() => ride.game.taps.slice(-6).map((n) => n.pitch));
  assert.deepEqual(await pitches(), [0, 1, 2, 3, 4, 5]);
  await rotate(wide);
  await swipe(view, 0.12, 0.83, 0.89, 0.83);
  await tick(0.6);
  assert.deepEqual(await pitches(), [0, 1, 2, 3, 4, 5]);
  await exit();

  await open('one-more-drop');
  await swipe(view, 0.25, 0.4, 0.77, 0.64);
  await tick(0.5);
  assert.ok(await page.evaluate(() => ride.game.x > 0.7 && ride.game.y < 0.62));
  await rotate(phone);
  assert.ok(await page.evaluate(() => ride.game.x > 0.7));
  await tick(12);
  const flower = await page.evaluate(() => {
    const f = ride.game.flowers.find((f) => f.tx && ride.elapsed - f.at > 1.5);
    const b = ride.canvas.getBoundingClientRect();
    return [b.x + f.tx, b.y + f.top];
  });
  await page.touchscreen.tap(...flower);
  assert.ok(await page.evaluate(() => ride.game.flowers.some((f) => f.touch === ride.elapsed)));
  await rotate(wide);
  assert.ok(await page.evaluate(() => ride.game.flowers.every((f) => f.u === (f.i + 0.5) / ride.game.slots)));
  await rotate(phone);
  await exit();
  await open('rain-lens');
  await view.tap();
  await rotate(wide);
  assert.ok(
    await page.evaluate(() => {
      const b = ride.game.bubbles[0];
      return b && Math.abs(b.w * ride.w - b.h * ride.h) < 0.1;
    }),
  );
  await exit();
  await open('rain-lens-astra');
  await checkControls(page, 'Coast Rush landscape');
  await view.tap();
  await rotate(phone);
  assert.ok(await page.evaluate(() => ride.game.count > 0));
  await checkControls(page, 'Coast Rush portrait');
  await tap('#star-chart');
  const paused = await page.evaluate(() => ride.elapsed);
  await rotate(wide);
  assert.equal(await page.evaluate(() => ride.elapsed), paused);
  await page.locator('#drive-stars button').filter({ hasText: 'Moon' }).tap();
  const stars = await page.evaluate(() => {
    const b = ride.canvas.getBoundingClientRect();
    return CoastDaydream.pictures[ride.game.picture].map((p) => {
      const [x, y] = ride.game.position(ride, p);
      return { x: b.x + x, y: b.y + y };
    });
  });
  for (const [i, star] of stars.entries())
    await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [star] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await tick(0.2);
  assert.ok(await page.evaluate(() => ride.game.done && !ride.held));
  await rotate(phone);
  await exit();

  await tap('#classic');
  for (const id of games) {
    await tap('[data-game="' + id + '"]');
    const f = page.frameLocator('iframe');
    await f.locator('#start,#begin').waitFor();
    const game = page.frames().find((f) => f.parentFrame());
    const route = f.locator('.tour-current');
    await checkControls(game, id + ' home');
    const old = await route.innerText();
    await swipe(route);
    assert.notEqual(await route.innerText(), old, id);
    assert.ok(await f.locator('.tour-dialog').isHidden());
    await f.locator('#start,#begin').tap();
    await game.evaluate(() => tick(0.16));
    await checkControls(game, id + ' portrait');
    await page.setViewportSize({ width: 768, height: 1024 });
    await checkControls(game, id + ' tablet portrait');
    await page.setViewportSize(wide);
    await f.locator('[data-state="paused"]').waitFor();
    await checkControls(game, id + ' paused');
    await f.locator('#resume').tap();
    await game.evaluate(() => tick(0.08));
    await checkControls(game, id + ' landscape');
    if (id === 'one-more-drop') {
      const pane = f.locator('#scene');
      await swipe(pane, 0.52, 0.5, 0.52, 0.81);
      await game.evaluate(() => tick(1.6));
      assert.equal(await f.locator('#mass').textContent(), '1');
    }
    await page.setViewportSize({ width: 1024, height: 768 });
    await checkControls(game, id + ' tablet landscape');
    await page.setViewportSize(phone);
    await f.locator('[data-state="paused"]').waitFor();
    await f.locator('#resume').tap();
    await f.getByTitle('Back to games').tap();
    await page.locator('#menu').waitFor();
  }
  assert.deepEqual(errors, []);
  console.log('Passed touch, swipes, controls and mid-ride rotation across all five games.');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
  try {
    await verify(browser);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
