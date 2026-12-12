// Exercise the car window in Chrome with the same keyboard and touch listeners used in play.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function verify(browser) {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 640, height: 480 } });
  const errors = [];
  page.setDefaultTimeout(6000);
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    let now = 1000,
      id = 0;
    const queue = new Map();
    performance.now = () => now;
    window.requestAnimationFrame = (fn) => {
      queue.set(++id, fn);
      return id;
    };
    window.cancelAnimationFrame = (handle) => queue.delete(handle);
    window.tick = (seconds) => {
      for (let end = now + seconds * 1000; now < end;) {
        now = Math.min(end, now + 100);
        const calls = [...queue.values()];
        queue.clear();
        for (const fn of calls) fn(now);
      }
    };
  });
  await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
  // Observe the current ride without exposing a test API to players.
  const observe = () =>
    page.evaluate(() => {
      const view = Road.landscape;
      Road.landscape = (d) => {
        if (d.canvas.id === 'view') window.ride = d;
        view(d);
      };
    });
  await observe();
  const tap = (selector) => page.locator(selector).tap();
  const tick = (seconds) => page.evaluate((s) => tick(s), seconds);
  const key = (name) => page.keyboard.press(name);
  const start = async (id) => {
    await tap('[data-game="' + id + '"]');
    await tick(0.1);
    assert.equal(await page.evaluate(() => ride.id), id);
  };
  const exit = async () => {
    await tap('#drive-home');
    await page.locator('#menu:not([hidden])').waitFor();
  };
  assert.equal(await page.locator('#gentle').getAttribute('aria-pressed'), 'true');
  // Menu navigation includes Long Drive in the sixth slot.
  await key('ArrowLeft');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'drive');
  await key('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.game), 'scenery-hop');
  // A previous release saved 30 even for players who never opened Settings.
  await page.evaluate(() => localStorage.setItem('backseat-daydream-v1', JSON.stringify({ interval: 30 })));
  await start('scenery-hop');
  assert.equal(await page.evaluate(() => ride.interval), 60);
  await page.waitForFunction(() => ride.audio.ctx?.state === 'running', null, { polling: 50 });
  await tick(0.2);
  assert.ok(await page.evaluate(() => !!ride.audio.player.mix));
  await tap('#paper-plane');
  await tick(0.3);
  assert.ok(await page.evaluate(() => ride.plane >= 0));
  await tap('#station');
  const preview = page.locator('#playlist .song-preview');
  await preview.first().tap();
  await page.waitForFunction(() => ride.samples.playing != null, null, { polling: 50 });
  await preview.nth(1).tap();
  assert.equal(await preview.nth(1).getAttribute('aria-pressed'), 'true');
  assert.equal(await preview.first().getAttribute('aria-pressed'), 'false');
  await tap('#close-drive-page');
  assert.equal(await page.evaluate(() => ride.samples.playing), null);
  assert.equal(await page.evaluate(() => ride.index), 0);
  await tap('#mixer');
  await page.locator('#song-level').press('Home');
  assert.equal(await page.evaluate(() => ride.audio.levels.song), 0);
  await tap('#close-drive-page');
  await key('m');
  await page.keyboard.down('Space');
  await tick(0.4);
  assert.ok(await page.evaluate(() => ride.game.height > 0.8));
  await page.keyboard.up('Space');
  await tick(0.8);
  assert.equal(await page.evaluate(() => ride.game.step), 1);
  await key('p');
  const elapsed = await page.evaluate(() => ride.elapsed);
  await tick(1);
  assert.equal(await page.evaluate(() => ride.elapsed), elapsed);
  await tap('#drive-resume');
  await tick(4);
  assert.equal(await page.evaluate(() => ride.game.step), 2);
  await page.keyboard.down('Space');
  await tick(4.2);
  assert.ok(await page.evaluate(() => ride.game.glide.at > 5 && ride.game.friends > 0));
  await key('c');
  const landing = await page.evaluate(() => ride.game.landingAt(ride.game.glide.at));
  await page.keyboard.up('Space');
  await tick(1);
  assert.ok(await page.evaluate(() => !ride.game.flying && ride.game.step >= 6));
  assert.equal(await page.evaluate(() => ride.game.step), landing);
  await page.keyboard.down('Space');
  await tick(0.75);
  await page.keyboard.up('Space');
  await key('Space');
  await tick(0.9);
  assert.ok(await page.evaluate(() => ride.game.flying && !ride.game.glide && ride.game.manual));
  await exit();

  await start('backseat-beat');
  await page.touchscreen.tap(245, 98);
  await page.touchscreen.tap(360, 285);
  const taps = await page.evaluate(() => ride.game.taps);
  assert.ok(taps[0].pitch > taps[1].pitch);
  await tick(6);
  assert.deepEqual(await page.evaluate(() => ride.game.taps.map((note) => note.left)), [0, 0]);
  await page.mouse.move(106, 310);
  await page.mouse.down();
  for (let i = 1; i <= 7; i++) {
    await tick(0.15);
    await page.mouse.move(106 + i * 48, 310 - i * 36);
  }
  await page.mouse.up();
  assert.ok(await page.evaluate(() => new Set(ride.game.taps.map((n) => n.pitch)).size >= 5));
  // All six notes fit in a single low-to-high pointer event.
  await page.mouse.move(301, 350);
  await page.mouse.down();
  await page.mouse.move(310, 88);
  await page.mouse.up();
  await tick(0.6);
  const lastSix = () => page.evaluate(() => ride.game.taps.slice(-6).map((n) => n.pitch));
  assert.deepEqual(await lastSix(), [0, 1, 2, 3, 4, 5]);
  for (let i = 0; i < 6; i++) {
    await key('Space');
    await tick(0.1);
  }
  assert.deepEqual(await lastSix(), [0, 1, 2, 3, 4, 5]);
  await key('6');
  assert.equal(await page.evaluate(() => ride.game.taps.at(-1).pitch), 5);
  await tap('#camera');
  await tap('#last-print');
  assert.equal(await page.locator('#photo-title').textContent(), 'Golden Hour');
  assert.ok(await page.evaluate(() => ride.paused));
  await page.locator('#photo-note').fill('The tune we played on the way home');
  await page.locator('#photo-note').press('Enter');
  await key('Escape');
  assert.ok(await page.evaluate(() => !ride.paused));
  await exit();

  await start('one-more-drop');
  await tick(1.5);
  assert.ok(await page.evaluate(() => ride.game.mass > 0));
  await page.keyboard.down('ArrowRight');
  await tick(0.65);
  await page.keyboard.up('ArrowRight');
  assert.ok(await page.evaluate(() => ride.game.x > 0.7));
  await page.touchscreen.tap(120, 240);
  await tick(0.7);
  assert.ok(await page.evaluate(() => ride.game.x < 0.35));
  await page.touchscreen.tap(215, 125);
  await tick(0.65);
  assert.ok(await page.evaluate(() => ride.game.y < 0.36 && ride.game.flowers.length));
  await key('c');
  const bead = await page.evaluate(() => {
    const game = ride.game,
      box = ride.canvas.getBoundingClientRect();
    const p = (window.picked = game.path.find(
      (b) => !b.hit && game.dropY(ride, b) > 0.48 * ride.h && game.dropY(ride, b) < 0.89 * ride.h,
    ));
    return [box.x + p.x * box.width, box.y + game.dropY(ride, p)];
  });
  await page.touchscreen.tap(...bead);
  assert.ok(await page.evaluate(() => ride.game.aimed === picked));
  await tick(0.5);
  assert.ok(await page.evaluate(() => picked.hit && !ride.game.aimed));
  await key('Space');
  assert.ok(await page.evaluate(() => !!ride.game.aimed));
  await tick(0.5);
  assert.ok(await page.evaluate(() => !ride.game.aimed));
  await exit();

  await page.setViewportSize({ width: 375, height: 667 });
  await start('rain-lens');
  await page.mouse.move(134, 244);
  await page.mouse.down();
  await page.mouse.move(266, 190, { steps: 7 });
  await page.mouse.up();
  assert.ok(await page.evaluate(() => ride.game.streaks[0].length >= 6));
  await page.mouse.move(240, 302);
  await page.mouse.down();
  for (let i = 1; i <= 18; i++)
    await page.mouse.move(175 + 65 * Math.cos((Math.PI * i) / 9), 302 + 65 * Math.sin((Math.PI * i) / 9));
  await page.mouse.up();
  await tick(0.42);
  assert.equal(await page.evaluate(() => ride.game.bubbles.length), 1);
  await key('c');
  await page.touchscreen.tap(180, 285);
  assert.equal(await page.evaluate(() => ride.game.bubbles.length), 0);
  await page.touchscreen.tap(215, 300);
  assert.equal(await page.evaluate(() => ride.game.bubbles.length), 1);
  await page.touchscreen.tap(215, 300);
  assert.equal(await page.evaluate(() => ride.game.bubbles.length), 0);
  await key('Space');
  assert.equal(await page.evaluate(() => ride.game.bubbles.length), 1);
  // A swipe that starts on a bubble can still draw across the glass.
  await page.mouse.move(215, 300);
  await page.mouse.down();
  await page.mouse.move(115, 345, { steps: 4 });
  await page.mouse.up();
  assert.ok(
    await page.evaluate(() => ride.game.streaks.at(-1).length >= 5 && ride.game.bubbles.length === 1),
  );
  // A pause cancels the gesture without blowing an accidental bubble.
  await page.mouse.move(115, 301);
  await page.mouse.down();
  await key('p');
  await page.mouse.up();
  await tap('#drive-resume');
  await tick(0.6);
  assert.equal(await page.evaluate(() => ride.game.bubbles.length), 1);
  // A long, unbroken line retains its start even on a high refresh display.
  await page.evaluate(() => {
    const game = ride.game;
    ride.x = 65;
    ride.y = 160;
    game.press(ride);
    const first = game.stroke[0];
    for (let i = 0; i < 1050; i++) {
      ride.x = 65 + (i % 40) * 5;
      game.move(ride);
    }
    if (game.stroke[0] !== first || game.stroke.length > 800) throw Error('Lost the start of a drawing');
    game.cancel();
  });
  // Keep a real stroke active while the scenery changes behind it.
  await page.evaluate(() => {
    ride.elapsed = ride.nextChange - 0.1;
  });
  await page.mouse.move(165, 238);
  await page.mouse.down();
  await page.mouse.move(205, 222, { steps: 4 });
  await tick(0.2);
  await page.mouse.move(245, 203, { steps: 4 });
  assert.ok(await page.evaluate(() => ride.index === 1 && ride.held && ride.game.streaks.at(-1).length >= 8));
  await page.mouse.up();
  await tap('#station');
  await page.locator('#stay').check();
  await tap('#close-drive-page');
  await page.evaluate(() => {
    ride.elapsed += 65;
    tick(0.2);
  });
  assert.equal(await page.evaluate(() => ride.game.streaks.length), 0);
  assert.equal(await page.evaluate(() => ride.index), 1);
  await key('[');
  assert.equal(await page.evaluate(() => ride.index), 0);
  await key(']');
  await tick(0.2);
  assert.equal(await page.evaluate(() => ride.index), 1);
  await exit();

  await start('rain-lens-astra');
  await page.keyboard.down('Space');
  await tick(5.4);
  await page.keyboard.up('Space');
  assert.ok(await page.evaluate(() => ride.game.count >= 3));
  const trace = await page.evaluate(() => {
    const { game, canvas } = ride;
    const bounds = canvas.getBoundingClientRect();
    return CoastDaydream.pictures[game.picture].slice(game.count).map((tuple) => {
      const [x, y] = game.position(ride, tuple);
      return [bounds.x + x, bounds.y + y];
    });
  });
  await page.mouse.move(...trace[0]);
  await page.mouse.down();
  for (const pt of trace.slice(1)) await page.mouse.move(...pt, { steps: 4 });
  await page.mouse.up();
  assert.ok(await page.evaluate(() => !!ride.game.done));
  await key('c');
  await tick(1.5);
  await key('Space');
  await tick(0.7);
  assert.ok(await page.evaluate(() => ride.game.picture === 1 && !ride.game.count));
  // Trace the whale at a relaxed pace with a stop to look at the view.
  const whale = await page.evaluate(() => {
    const rect = ride.canvas.getBoundingClientRect();
    return CoastDaydream.pictures[1].map((pt) => {
      const [x, y] = ride.game.position(ride, pt);
      return [rect.x + x, rect.y + y];
    });
  });
  await page.mouse.move(...whale[0]);
  await page.mouse.down();
  for (const pt of whale.slice(1)) {
    await page.mouse.move(...pt);
    if (pt === whale[3]) await tick(2);
  }
  await page.mouse.up();
  assert.ok(await page.evaluate(() => !!ride.game.done));
  await tick(8);
  assert.equal(await page.evaluate(() => StarChart.names[ride.game.picture]), 'Moon');
  await tap('#star-chart');
  await page.locator('#drive-stars button').filter({ hasText: 'Lighthouse' }).tap();
  await key('Space');
  await tick(0.4);
  await key('Space');
  await tap('#star-chart');
  await page.locator('#drive-stars button').filter({ hasText: 'Kitten' }).tap();
  await key('Space');
  await exit();
  await page.reload();
  await observe();
  await start('rain-lens-astra');
  assert.deepEqual(await page.evaluate(() => [StarChart.names[ride.game.picture], ride.game.count]), [
    'Kitten',
    1,
  ]);
  await tap('#star-chart');
  const chart = page.locator('#drive-stars button');
  const drawings = await chart.allTextContents();
  assert.equal(new Set(drawings).size, 24);
  assert.equal(await page.locator('#drive-stars .lit').count(), 2);
  // Trace every picture using the actual pointer path. Switching between
  // unfinished pictures must not lose the stars already joined.
  for (const [i, name] of drawings.entries()) {
    if (i) await tap('#star-chart');
    await chart.nth(i).tap();
    const { count, path } = await page.evaluate(() => {
      const { game, canvas } = ride;
      const b = canvas.getBoundingClientRect();
      const path = CoastDaydream.pictures[game.picture].slice(game.count).map((point) => {
        const [x, y] = game.position(ride, point);
        if (x < 0 || y < 0 || x >= b.width || y >= b.height) throw Error('Offscreen star');
        return [b.x + x, b.y + y];
      });
      return { count: game.count, path };
    });
    assert.equal(count, name === 'Lighthouse' ? 2 : name === 'Kitten' ? 1 : 0);
    await page.mouse.move(...path[0]);
    await page.mouse.down();
    for (const p of path.slice(1)) await page.mouse.move(...p);
    await page.mouse.up();
    await tick(0.2);
    assert.ok(await page.evaluate(() => !!ride.game.done), name);
  }
  await tap('#star-chart');
  assert.equal(await page.locator('#drive-stars .lit').count(), 24);
  await tap('#close-drive-page');
  await tick(8);
  assert.equal(await page.evaluate(() => ride.game.picture), 0);
  await exit();
  await start('rain-lens');
  assert.ok(
    await page.evaluate(() => ride.index === 1 && ride.stay && ride.levels.song === 0 && !ride.audio.enabled),
  );
  await exit();

  // The interval is shared, but a pin in one game never holds up another.
  // Play straight through the actual timer in each game, including a wrap.
  for (const id of ['scenery-hop', 'backseat-beat', 'one-more-drop', 'rain-lens', 'rain-lens-astra']) {
    await start(id);
    await tap('#station');
    assert.equal(await page.locator('#stay').isChecked(), id === 'rain-lens');
    assert.equal(await page.locator('#view-interval').isDisabled(), id === 'rain-lens');
    if (id === 'rain-lens') await page.locator('#stay').uncheck();
    if (id === 'scenery-hop') {
      assert.equal(await page.locator('#view-interval').inputValue(), '60');
      await page.selectOption('#view-interval', '15');
    }
    assert.equal(await page.locator('#view-interval').inputValue(), '15');
    await page.locator('#playlist .tour-route').last().tap();
    await tick(14.6);
    await key('p');
    await tick(3);
    assert.ok(await page.evaluate(() => ride.index === ride.routes.length - 1));
    await tap('#drive-resume');
    await page.evaluate(() => {
      window.before = ride.game;
    });
    await page.keyboard.down('Space');
    await tick(0.6);
    assert.ok(
      await page.evaluate(
        () =>
          ride.index === 0 &&
          ride.game === before &&
          ride.elapsed >= 15 &&
          ride.held &&
          ride.fade?.route === ride.routes.at(-1) &&
          ride.audio.route === ride.route &&
          ride.audio.elapsed === ride.viewTime &&
          ride.viewTime < 0.4,
      ),
      id,
    );
    await page.keyboard.up('Space');
    if (id === 'backseat-beat') {
      // A photo during the dissolve retains both landscapes and the new song clock.
      await tick(1);
      await key('6');
      await key('c');
      const photo = await page.evaluate(() => JSON.parse(localStorage.getItem('backseat-photos-v1'))[0]);
      assert.equal(photo.name, 'Golden Hour');
      assert.equal(photo.fade.name, 'After Hours');
      assert.ok(photo.viewTime < 2 && photo.notes.some((n) => n.at === photo.viewTime));
      await tap('#last-print');
      assert.equal(await page.locator('#photo-title').textContent(), photo.name);
      await tap('#photo-remove');
      await tap('#photo-delete');
      await key('Escape');
    }
    await tick(2.5);
    assert.ok(await page.evaluate(() => ride.fade?.seconds === 4));
    await tick(1.6);
    assert.ok(await page.evaluate(() => !ride.fade));
    await exit();
  }

  // The end bells must stay clear of Pause and the lock, even in a small preview.
  await page.setViewportSize({ width: 320, height: 240 });
  await start('backseat-beat');
  const pane = await page.locator('#view').boundingBox();
  for (let i = 0; i < 6; i++) {
    await page.touchscreen.tap(pane.x + pane.width - 20, pane.y + pane.height * (0.82 - 0.12 * i));
    await tick(0.1);
  }
  assert.deepEqual(await lastSix(), [0, 1, 2, 3, 4, 5]);
  await exit();
  // A long drive always sets off at the first stop, even if a single view
  // was pinned in one of the other games. Check the entire cycle and wrap.
  await page.setViewportSize({ width: 667, height: 375 });
  await tap('#drive');
  await tick(0.1);
  await tap('#station');
  assert.equal(await page.locator('#playlist .tour-route').count(), 26);
  assert.equal(await page.locator('#stay').isChecked(), false);
  await page.selectOption('#view-interval', '30');
  await tap('#close-drive-page');
  const stops = await page.evaluate(async () => {
    const stops = [];
    for (let i = 0; i < 26; i++) {
      const { route, game } = ride;
      await route.photo.decode();
      tick(0.2);
      stops.push([route.Game.title, route.name, route.song]);
      // Skip ahead on the simulation clock, and let the real frame handler
      // advance the drive. Pinned tracks should still have future arrivals.
      ride.stay = true;
      ride.elapsed += ride.interval * 3 + 4;
      tick(0.1);
      if (game.track && !game.track.list.some((l) => l.at > ride.elapsed))
        throw Error('No arrivals on ' + route.name);
      if (ride.index !== i) throw Error('Lost pinned view');
      ride.stay = false;
      tick(0.1);
      if (ride.index !== (i + 1) % 26) throw Error('Stalled on ' + route.name);
    }
    return stops;
  });
  for (const [column, n] of [
    [0, 5],
    [1, 26],
    [2, 26],
  ])
    assert.equal(new Set(stops.map((r) => r[column])).size, n);
  assert.equal(await page.evaluate(() => ride.index), 0);
  // Allow a little time to finish playing before a change of game, but
  // don't let a held key pin Long Drive indefinitely.
  await page.keyboard.down('Space');
  await page.evaluate(() => {
    ride.elapsed = ride.nextChange;
    tick(0.1);
  });
  assert.equal(await page.evaluate(() => ride.index), 0);
  await tick(6);
  await page.keyboard.up('Space');
  assert.equal(await page.evaluate(() => ride.index), 1);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await tap('#quit-drive');
  await page.locator('#menu:not([hidden])').waitFor();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start('scenery-hop');
  assert.equal(await page.evaluate(() => ride.interval), 30, 'An explicitly chosen 30 seconds should stick');
  await page.evaluate(() => {
    ride.elapsed = ride.nextChange;
    tick(0.1);
  });
  assert.ok(await page.evaluate(() => ride.reduced && ride.index === 1 && !ride.fade && !ride.bank));
  await exit();
  await page.reload();
  await tap('#gallery');
  assert.equal(await page.locator('#photo-number').textContent(), '1 / 5');
  for (const name of ['Sunset Coast', 'Lakeside', 'Blue Hour', 'Golden Hour', 'Country Lane']) {
    assert.equal(await page.locator('#photo-title').textContent(), name);
    if (name === 'Golden Hour') {
      assert.equal(await page.locator('#photo-note').inputValue(), 'The tune we played on the way home');
      await tap('#photo-listen');
      await tick(0.1);
      assert.equal(await page.locator('#photo-listen').getAttribute('aria-pressed'), 'true');
    }
    await key('ArrowRight');
  }
  assert.equal(await page.locator('#photo-listen').getAttribute('aria-pressed'), 'false');
  await tap('#photo-remove');
  await tap('#photo-keep');
  await tap('#photo-remove');
  await tap('#photo-delete');
  assert.equal(await page.locator('#photo-number').textContent(), '1 / 4');
  await key('Escape');
  assert.deepEqual(errors, []);
  console.log(
    'Passed all five Daydream games, 24 constellations, 26 views, 26 songs and the Long Drive loop.',
  );
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] });
  try {
    await verify(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
