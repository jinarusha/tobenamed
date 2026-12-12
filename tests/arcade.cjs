// Browser integration check. See README for the optional Playwright dependency.
const { chromium, webkit } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const hop = require('../scenery-hop/core');
const sprints = require('../rain-lens-astra/courses');
const beat = require('../backseat-beat/core');
const drop = require('../one-more-drop/core');
const games = ['scenery-hop', 'backseat-beat', 'one-more-drop', 'rain-lens', 'rain-lens-astra'];

async function verify(browser) {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 1024, height: 700 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(6000);
  // Drive the real event listeners and rendering loop with a deterministic clock.
  await page.addInitScript(() => {
    if (window === parent) return;
    let now = 1000,
      queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => queue.push(fn);
    window.tick = (seconds, limit = 0.05) => {
      const until = now + 1000 * seconds;
      while (now < until) {
        now = Math.min(now + limit * 1000, until);
        const pending = queue;
        queue = [];
        for (const fn of pending) fn(now);
      }
    };
    window.key = (code, down = true) =>
      document.body.dispatchEvent(
        new KeyboardEvent(down ? 'keydown' : 'keyup', {
          bubbles: true,
          code,
          key: code === 'Space' ? ' ' : code,
        }),
      );
  });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
  await page.locator('#classic').click();
  await page.keyboard.press('m');
  for (const id of games) {
    await page.locator('[data-game="' + id + '"]').click();
    const frame = page.frameLocator('iframe');
    await frame.locator('#sound[aria-pressed=false]').waitFor();
    if (id === 'rain-lens') await frame.locator('#mode').click();
    await frame.locator('.tour-current').tap();
    const cards = frame.locator('.tour-cards .tour-route');
    const total = await cards.count();
    if (id === 'rain-lens' || id === 'backseat-beat')
      assert.equal(await frame.locator('.tour-cards button:disabled').count(), 2);
    if (await cards.nth(1).isEnabled()) {
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowLeft');
    } else await page.keyboard.press('Escape');
    await frame.locator('#begin,#start').tap();
    await page.keyboard.press('p');
    await frame.locator('#paused').waitFor();
    await frame.locator('#resume').click();
    const game = page.frames().find((f) => f.parentFrame());
    await game.evaluate(() => {
      const draw = ScenicBackdrop.prototype.draw;
      window.transitions = new Set();
      ScenicBackdrop.prototype.draw = function (ctx, first, elapsed, interval, reduced, paint) {
        draw.call(this, ctx, first, elapsed, interval, reduced, (view) => {
          paint(view);
          if (view !== first && this.previous) transitions.add(first.name);
        });
      };
    });
    if (id === 'scenery-hop') {
      assert.equal(total, hop.routes.length);
      for (const [index, route] of hop.routes.entries()) {
        if (index) await frame.locator('#next').tap();
        await game.evaluate((count) => {
          for (let i = 0; i < count; i++) {
            for (let j = 0; j < 75 && document.getElementById('cue').textContent !== 'Perfect! Hop now'; j++)
              tick(0.04);
            key('Space');
            tick(0.55);
          }
          tick(1);
        }, route.order.length);
        if (index === 0) assert.equal(await frame.locator('#final-score').textContent(), '3,300');
        assert.equal(
          await frame.locator('#final-perfect').textContent(),
          String(route.order.length),
          route.name,
        );
      }
    }
    if (id === 'backseat-beat') {
      assert.equal(total, beat.routes.length);
      await game.evaluate(() => key('Space'));
      assert.equal(await frame.locator('#hearts').getAttribute('aria-label'), '3 hearts remaining');
      const played = new Set();
      for (let index = 0; index < total; index++) {
        if (index) await frame.locator('#next').tap();
        const label = await frame.locator('#route-label').textContent();
        const theme = beat.routes.findIndex((r) => label.includes(r.name.toUpperCase()));
        assert.ok(theme >= 0 && !played.has(theme), label);
        played.add(theme);
        const times = beat.course(739 + index * 97, false, theme).map((l) => l.at);
        await game.evaluate((times) => {
          let previous = 0;
          for (const at of times) {
            tick(at - previous, 0.25);
            key('Space');
            previous = at;
          }
          tick(60.1 - previous, 0.25);
        }, times);
        assert.equal(await frame.locator('#final-perfect').textContent(), String(times.length), label);
        assert.equal(await frame.locator('#stamps').textContent(), String(2 * (index + 1)));
      }
    }
    if (id === 'one-more-drop') {
      // Plan keyboard inputs for the bead path and play them back in the browser.
      assert.equal(total, drop.routes.length);
      // Tap a lane far from the center without dragging, on either axis.
      const bounds = await frame.locator('#scene').boundingBox();
      await page.touchscreen.tap(bounds.x + bounds.width * 0.8, bounds.y + bounds.height * 0.8);
      await game.evaluate(() => tick(1.7));
      assert.equal(await frame.locator('#mass').textContent(), '1');
      await frame.locator('#pause').tap();
      await frame.locator('#restart').tap();
      for (let ride = 1; ride <= total; ride++) {
        if (ride > 1) await frame.locator('#next').tap();
        const target = new drop.Run(ride),
          directions = [];
        while (!target.done) {
          const item = target.items.find(
            (b) => b.type === 'bead' && b.r >= 7 && !b.collected && b.y >= target.distance - 12,
          );
          const d = item ? Math.round((item.x - target.targetX) / 16.5) : 0;
          directions.push(Math.sign(d));
          target.steer(target.targetX + Math.sign(d) * 16.5);
          target.step(0.05);
        }
        await game.evaluate((directions) => {
          for (const d of directions) {
            if (d) key(d > 0 ? 'ArrowRight' : 'ArrowLeft');
            tick(0.05);
            if (d) key(d > 0 ? 'ArrowRight' : 'ArrowLeft', false);
          }
        }, directions);
        await frame.locator('#next').waitFor();
        assert.equal(await frame.locator('#final-score').textContent(), target.score.toLocaleString());
      }
      await frame.locator('#result .choose-route').tap();
      assert.equal(await cards.count(), total + 1);
      await page.keyboard.press('Escape');
    }
    if (id === 'rain-lens') {
      assert.equal(total, 5);
      for (let i = 0; i < total; i++) {
        const lights = await game.evaluate((i) => {
          let previous = 0;
          for (const lamp of RIDES[i].lamps) {
            tick(lamp.time - previous, 1);
            key('Space');
            previous = lamp.time;
          }
          tick(RIDES[i].duration - previous + 0.1, 1);
          return RIDES[i].lamps.length;
        }, i);
        assert.ok((await frame.locator('#ride-stats').textContent()).startsWith(lights + '/' + lights));
        if (i + 1 < total) await frame.locator('#next').tap();
      }
      await frame.locator('#choose').click();
      await frame.locator('#mode').tap();
      await frame.locator('#start').tap();
      const caught = await game.evaluate(() => {
        key('Space');
        const ride = RIDES.at(-1);
        tick(ride.lamps[2].time + 0.05);
        key('Space', false);
        tick(ride.duration, 1);
        return document.getElementById('ride-stats').textContent;
      });
      assert.match(caught, /^3 lights caught/);
      await frame.locator('#choose').click();
      await frame.locator('#watch').click();
      await game.evaluate(() => tick(51, 1));
      await frame.locator('#listening-hint').waitFor();
    }
    if (id === 'rain-lens-astra') {
      assert.equal(total, sprints.length);
      for (const [index, route] of sprints.entries()) {
        if (index) await frame.locator('#next').tap();
        await game.evaluate(({ lights, duration }) => {
          let previous = 0;
          for (const { time, hold } of lights) {
            // Take one gold prompt immediately, before the head reaches the lens.
            const lead = hold && time === lights[5].time ? 0.7 : 0;
            tick(time - previous - lead);
            key('Space');
            if (lead) tick(lead);
            if (hold && time === lights[2].time) {
              tick(0.12);
              key('KeyP');
              key('Space', false);
              tick(0.65);
              key('KeyP');
              tick(0.55);
              key('Space');
              tick(hold - 0.08);
            } else tick(hold + 0.04);
            key('Space', false);
            previous = time + hold + 0.04;
          }
          tick(duration - previous + 0.1);
        }, route);
        assert.equal(await frame.locator('#rating').textContent(), 'Golden coast!', route.name);
        assert.match(await frame.locator('#details').textContent(), /4\/4 gold trails/);
      }
    }
    assert.equal(
      await game.evaluate(() => transitions.size),
      total,
      id + ' should change views on every course',
    );
    await frame.getByTitle('Back to games').click();
    await page.locator('#menu:not([hidden])').waitFor();
    console.log('Finished', id);
  }
  await page.reload();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'records');
  await page.keyboard.press('Enter');
  await page.locator('#scores strong').first().waitFor();
  const scores = await page.locator('#scores strong').allTextContents();
  assert.equal(scores.length, 5);
  assert.ok(
    scores.every((s) => Number.parseInt(s, 10) > 0),
    scores.join(', '),
  );
  assert.equal(await page.locator('#scores .earned').count(), 5);
  assert.deepEqual(errors, []);
  console.log('Saved records:', scores);
}
(async () => {
  const browser = process.argv.includes('--webkit')
    ? await webkit.launch()
    : await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
  try {
    await verify(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
