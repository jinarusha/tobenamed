const test = require('node:test');
const assert = require('node:assert/strict');
const { Run, course, LENGTH, WIDTH } = require('./core.js');

test('courses are deterministic, varied, and inside the window', () => {
  assert.deepEqual(course(1), course(1));
  assert.notDeepEqual(course(1), course(2));
  for (let ride = 1; ride <= 20; ride++)
    for (const item of course(ride)) {
      assert.ok(item.x >= item.r && item.x <= WIDTH - item.r);
      assert.ok(item.y > 0 && item.y < LENGTH);
    }
});
test('merges grow the drop, increase speed, score once and build chains', () => {
  const run = new Run(),
    before = run.speed;
  run.items = [{ x: 200, y: 1, r: 8, value: 3, type: 'gold' }];
  const events = run.step(1 / 60);
  assert.equal(run.mass, 4);
  assert.equal(run.score, 30);
  assert.equal(run.chain, 1);
  assert.ok(run.speed > before);
  assert.equal(events[0].type, 'merge');
  run.step(1 / 60);
  assert.equal(run.score, 30);
});
test('dry patches cost size, break chains, and cannot shrink below one', () => {
  const run = new Run();
  run.mass = 3;
  run.chain = 8;
  run.items = [{ x: 200, y: 1, r: 27, type: 'dry' }];
  const event = run.step(1 / 60)[0];
  assert.equal(run.mass, 1);
  assert.equal(run.chain, 0);
  assert.equal(event.lost, 2);
  run.step(1 / 60);
  assert.equal(run.mass, 1);
});
test('following the readable main route wins each of the first ten rides', () => {
  for (let ride = 1; ride <= 10; ride++) {
    const run = new Run(ride);
    while (!run.done) {
      const bead = run.items.find(
        (b) => b.type === 'bead' && b.r >= 7 && !b.collected && b.y >= run.distance - 12,
      );
      if (bead) run.steer(bead.x);
      run.step(1 / 60);
    }
    assert.ok(run.mass >= run.goal, `Ride ${ride}: ${run.mass}/${run.goal}`);
    assert.ok(run.elapsed >= 18 && run.elapsed <= 36, `Duration ${run.elapsed}`);
  }
});
test('a run finishes once, with a bounded result and a replay that resets', () => {
  const run = new Run();
  let finishes = 0;
  for (let i = 0; i < 4000; i++) finishes += run.step(1 / 60).filter((e) => e.type === 'finish').length;
  assert.equal(finishes, 1);
  assert.equal(run.distance, LENGTH);
  const score = run.score;
  assert.deepEqual(run.step(10), []);
  assert.equal(run.score, score);
  const retry = new Run();
  assert.equal(retry.score, 0);
  assert.equal(retry.mass, 1);
  assert.equal(retry.distance, 0);
});
test('steering and invalid deltas cannot corrupt the simulation', () => {
  const run = new Run();
  run.steer(-999);
  run.step(1 / 60);
  assert.ok(run.x >= run.radius);
  run.steer(Infinity);
  run.step(NaN);
  run.step(-1);
  assert.ok(Number.isFinite(run.x));
  run.steer(999);
  for (let i = 0; i < 60; i++) run.step(1 / 60);
  assert.ok(run.x <= WIDTH - run.radius);
});
test('chain expiration and milestone multipliers are consistent', () => {
  const run = new Run();
  run.chain = 5;
  run.lastCatch = 0;
  run.items = [{ x: 200, y: 1, r: 8, value: 1, type: 'bead' }];
  run.step(1 / 60);
  assert.equal(run.multiplier, 2);
  assert.equal(run.score, 20);
  for (let i = 0; i < 100; i++) run.step(1 / 60);
  assert.equal(run.chain, 0);
  assert.equal(run.multiplier, 1);
});

test('magnet draws nearby gold, leaves hazards fixed and expires', () => {
  const run = new Run();
  run.chain = 7;
  run.lastCatch = 0;
  const dry = { x: 270, y: 64, r: 27, type: 'dry' };
  run.items = [
    { x: 200, y: 1, r: 8, type: 'bead', value: 1 },
    { x: 270, y: 62, r: 11, type: 'gold', value: 3 },
    dry,
  ];
  assert.ok(run.step(0.01).some((e) => e.type === 'magnet'));
  run.step(0.25);
  run.step(0.25);
  assert.equal(run.mass, 5);
  assert.equal(dry.x, 270);
  for (let i = 0; i < 10; i++) run.step(0.25);
  assert.equal(run.magnet, 0);
});

test('the guide is reachable at keyboard speed and gold never overlaps a dry patch', () => {
  for (const ride of [...Array.from({ length: 25 }, (_, i) => i + 1), 101, 500, 999]) {
    const items = course(ride);
    const hazards = items.filter((i) => i.type === 'dry');
    const path = items.filter((i) => i.main);
    assert.ok(path.length > 40);
    for (const [i, bead] of path.entries()) {
      if (!i) continue;
      // Even at top descent speed, the next bead is within one row of steering.
      assert.ok(Math.abs(bead.x - path[i - 1].x) < ((bead.y - path[i - 1].y) * 330) / 287);
    }
    for (const gold of items.filter((i) => i.type === 'gold')) {
      for (const dry of hazards) assert.ok(Math.hypot(dry.x - gold.x, dry.y - gold.y) > gold.r + dry.r);
    }
  }
});
