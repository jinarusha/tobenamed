const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Run, REACH, FLIGHT, GOAL, routes } = require('./core.js');

function center(run) {
  run.step(run.readyAt - run.time);
}
function land(run) {
  assert.equal(run.tap(), true);
  run.step(FLIGHT + 0.001);
}

test('all twelve perches are reachable in both relative directions', () => {
  const run = new Run();
  const directions = new Set(),
    surfaces = new Set();
  for (let i = 0; i < GOAL; i++) {
    directions.add(Math.sign(run.target.speed - run.current.speed));
    surfaces.add(run.target.type);
    assert.ok(Math.abs(run.target.speed - run.current.speed) > 20);
    assert.ok(run.expiresAt > run.readyAt + 0.2, 'A human-scale input window');
    center(run);
    assert.ok(Math.abs(run.error) < 1e-8);
    assert.equal(run.ready, true);
    land(run);
    assert.equal(run.hops, i + 1);
  }
  assert.deepEqual([...directions].sort(), [-1, 1]);
  assert.equal(surfaces.size, 4);
  assert.equal(run.status, 'won');
  assert.equal(run.perfects, GOAL);
  assert.equal(run.hearts, 3);
  assert.equal(run.bestStreak, 12);
  assert.equal(run.score, 3300);
});

test('edges of the visible landing window accept normal landings', () => {
  for (const side of [-1, 1]) {
    const run = new Run();
    run.step(run.readyAt + (side * (run.tolerance - 0.1)) / Math.abs(run.target.speed - run.current.speed));
    assert.equal(run.ready, true);
    land(run);
    assert.equal(run.score, 60);
    assert.equal(run.perfects, 0);
    assert.equal(run.hearts, 3);
  }
});

test('a hop outside the window falls, consumes a chance and can recover', () => {
  const run = new Run();
  assert.equal(run.tap(), false);
  assert.equal(run.phase, 'falling');
  assert.equal(run.hearts, 2);
  assert.equal(run.drainEvents().find((e) => e.type === 'miss').reason, 'early');
  assert.ok(run.rider().y < 800);
  run.step(1.06);
  assert.equal(run.phase, 'waiting');
  center(run);
  land(run);
  assert.equal(run.hops, 1);
  assert.equal(run.hearts, 2);
});

test('doing nothing eventually loses all three chances and ends the run', () => {
  const run = new Run();
  for (let i = 0; i < 3; i++) {
    run.step(run.expiresAt - run.time + 0.02);
    run.step(1.06);
  }
  assert.equal(run.status, 'lost');
  assert.equal(run.hearts, 0);
  assert.equal(run.score, 0);
  const elapsed = run.time;
  run.step(5);
  run.tap();
  assert.equal(run.time, elapsed);
  assert.equal(run.score, 0);
});

test('practice is forgiving, has no lives penalty, and ends after four hops', () => {
  const run = new Run({ practice: true });
  for (let i = 0; i < 5; i++) {
    run.tap();
    run.step(1.06);
  }
  assert.equal(run.hearts, 3);
  assert.equal(run.status, 'playing');
  for (let i = 0; i < 4; i++) {
    center(run);
    land(run);
  }
  assert.equal(run.status, 'won');
  assert.equal(run.hops, 4);
});

test('airborne taps cannot produce extra points or change the landing', () => {
  const run = new Run();
  center(run);
  run.tap();
  run.step(0.25);
  const rider = run.rider();
  assert.ok(rider.y < run.current.y - 50, 'Hop has a visible arc');
  assert.ok(rider.x > run.current.x && rider.x < run.target.x);
  for (let i = 0; i < 20; i++) assert.equal(run.tap(), false);
  run.step(0.28);
  assert.equal(run.hops, 1);
  assert.equal(run.score, 100);
  assert.equal(run.hearts, 3);
});

test('a miss resets the streak and multiplier', () => {
  const run = new Run();
  for (let i = 0; i < 3; i++) {
    center(run);
    land(run);
  }
  assert.equal(run.multiplier, 2);
  assert.equal(run.score, 400);
  run.tap();
  assert.equal(run.streak, 0);
  assert.equal(run.multiplier, 1);
  assert.equal(run.bestStreak, 3);
});

test('arrival timing does not depend on frame size', () => {
  for (const hz of [20, 30, 60, 120, 144]) {
    const run = new Run();
    while (run.time < run.readyAt - 1 / hz) run.step(1 / hz);
    center(run);
    assert.ok(Math.abs(run.target.x - (run.current.x + REACH)) < 1e-7);
    land(run);
    assert.equal(run.score, 100);
  }
});

test('nonfinite or negative elapsed time cannot corrupt a run', () => {
  const run = new Run();
  for (const dt of [NaN, Infinity, -1, 0]) run.step(dt);
  assert.equal(run.time, 0);
  assert.ok(Number.isFinite(run.rider().x));
});

test('three perfect hops replace one lost heart, even across different perches', () => {
  const run = new Run();
  run.tap();
  run.step(1.1);
  for (let i = 0; i < 3; i++) {
    assert.equal(run.ready, false);
    center(run);
    land(run);
  }
  assert.equal(run.carrots, 0);
  assert.equal(run.hearts, 3);
  assert.equal(run.drainEvents().filter((e) => e.restored).length, 1);
});
test('the express route is faster with a distinct, fully reachable sequence', () => {
  const run = new Run({ express: true });
  assert.notEqual(run.target.type, new Run().target.type);
  for (let i = 0; i < GOAL; i++) {
    assert.equal(run.ready, false);
    assert.ok(run.expiresAt - run.readyAt > 0.24);
    center(run);
    land(run);
  }
  assert.equal(run.status, 'won');
  assert.ok(run.time < 24);
});

test('every scenic and express sequence has a reachable center and time to react', () => {
  for (const [route, info] of routes.entries()) {
    assert.equal(info.order.length, info.express.length);
    assert.notDeepEqual(info.order, info.express);
    for (const express of [false, true]) {
      const run = new Run({ route, express });
      for (const type of express ? info.express : info.order) {
        assert.equal(run.target.type, type);
        const velocity = Math.abs(run.target.speed - run.current.speed);
        assert.ok(velocity > 0);
        assert.ok(run.readyAt - run.time > 1);
        assert.ok(run.tolerance / velocity >= 0.16);
        assert.ok(!run.ready);
        center(run);
        land(run);
      }
      assert.equal(run.status, 'won', info.name);
      assert.equal(run.perfects, info.order.length);
    }
  }
});
