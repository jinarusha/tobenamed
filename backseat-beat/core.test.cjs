const test = require('node:test'),
  assert = require('node:assert/strict');
const { Run, course, PERFECT, GOOD, routes } = require('./core.js');
function arrive(run, time) {
  run.step(time - run.elapsed);
}
test('timing edges, scoring and duplicate taps', () => {
  for (const [offset, type] of [
    [0, 'perfect'],
    [-PERFECT, 'perfect'],
    [PERFECT, 'perfect'],
    [-GOOD, 'good'],
    [GOOD, 'good'],
  ]) {
    const run = new Run();
    arrive(run, run.lamps[0].at + offset);
    const event = run.tap();
    assert.equal(event.type, type);
    assert.equal(run.hits, 1);
    assert.equal(run.hearts, 3);
    assert.equal(run.tap(), null);
  }
});
test('a missed light is charged once and three misses end the ride', () => {
  const run = new Run();
  arrive(run, run.lamps[0].at + GOOD + 0.001);
  assert.equal(run.hearts, 2);
  run.step(0.01);
  assert.equal(run.hearts, 2);
  arrive(run, run.lamps[2].at + GOOD + 0.001);
  assert.equal(run.hearts, 0);
  assert.equal(run.done, true);
  assert.equal(run.tap(), null);
  assert.deepEqual(run.step(20), []);
});
test('early taps cost hearts and debounce prevents one gesture from double charging', () => {
  const run = new Run();
  assert.equal(run.tap().type, 'early');
  assert.equal(run.hearts, 2);
  assert.equal(run.tap(), null);
  run.step(0.23);
  run.tap();
  assert.equal(run.hearts, 1);
});
test('full perfect ride completes, grows multiplier, and earns two stamps', () => {
  const run = new Run(123);
  for (const lamp of run.lamps) {
    arrive(run, lamp.at);
    assert.equal(run.tap().type, 'perfect');
  }
  arrive(run, 60);
  assert.equal(run.completed, true);
  assert.equal(run.hearts, 3);
  assert.equal(run.perfects, run.lamps.length);
  assert.equal(run.multiplier, 4);
  assert.equal(run.stamps, 2);
  assert.ok(run.score > run.hits * 20);
});
test('practice never loses hearts, changes rewards or runs indefinitely', () => {
  const run = new Run(1, true);
  run.tap();
  run.step(14);
  assert.equal(run.hearts, 3);
  assert.equal(run.done, true);
  assert.equal(run.stamps, 0);
});
test('five catches earn one stamp on a failed ride; fewer earn none', () => {
  const run = new Run();
  assert.equal(run.stamps, 0);
  for (const lamp of run.lamps.slice(0, 5)) {
    arrive(run, lamp.at);
    run.tap();
  }
  arrive(run, run.lamps[7].at + GOOD + 0.01);
  assert.equal(run.done, true);
  assert.equal(run.stamps, 1);
});
test('courses repeat by seed, vary after the opening, and leave fair spacing', () => {
  assert.deepEqual(course(42), course(42));
  assert.notDeepEqual(course(42), course(43));
  for (let seed = 0; seed < 100; seed++) {
    const lamps = course(seed);
    for (let i = 1; i < lamps.length; i++) assert.ok(lamps[i].at - lamps[i - 1].at >= 0.84);
    assert.ok(lamps.at(-1).at < 59);
  }
});
test('invalid time cannot corrupt a run', () => {
  const run = new Run();
  for (const dt of [NaN, Infinity, -1, 0]) assert.deepEqual(run.step(dt), []);
  assert.equal(run.elapsed, 0);
});
test('a slightly late tap cannot charge a second heart for the same missed light', () => {
  const run = new Run();
  arrive(run, run.lamps[0].at + GOOD + 0.02);
  assert.equal(run.hearts, 2);
  assert.equal(run.tap(), null);
  assert.equal(run.hearts, 2);
  arrive(run, run.lamps[1].at);
  assert.equal(run.tap().type, 'perfect');
  assert.equal(run.hearts, 2);
});
test('one near-early gesture consumes one note and five perfects repair the damage', () => {
  const run = new Run();
  arrive(run, run.lamps[0].at - 0.25);
  assert.equal(run.tap().type, 'early');
  for (const lamp of run.lamps.slice(1, 6)) {
    arrive(run, lamp.at);
    assert.equal(run.hearts, 2);
    const event = run.tap();
    assert.equal(event.healed, lamp.index === 5);
  }
  assert.equal(run.hearts, 3);
  assert.equal(run.spark, 0);
});
test('every lamp follows the half beat grid', () => {
  for (let i = 0; i < 50; i++)
    for (const lamp of course(i)) {
      assert.ok(Math.abs(lamp.at / 0.3 - Math.round(lamp.at / 0.3)) < 1e-6);
    }
});
test('unlocked locations have faster tempos and reward surplus perfects', () => {
  let previous = Infinity;
  for (let theme = 0; theme < 3; theme++) {
    const run = new Run(1, false, theme);
    assert.ok(run.beat < previous);
    previous = run.beat;
    for (const lamp of run.lamps) {
      arrive(run, lamp.at);
      const event = run.tap();
      assert.equal(event.type, 'perfect');
      assert.equal(event.points, 20 * run.multiplier + ((lamp.index + 1) % 5 ? 0 : 50));
    }
    arrive(run, 60);
    assert.equal(run.completed, true);
  }
});

test('a full practice uses the actual chart without spending hearts or earning stamps', () => {
  for (const [theme, route] of routes.entries()) {
    const practice = new Run(42, true, theme, { fullLength: true });
    const ride = new Run(42, false, theme);
    assert.deepEqual(practice.lamps, ride.lamps);
    assert.equal(practice.duration, ride.duration);
    for (const lamp of ride.lamps) {
      arrive(ride, lamp.at);
      assert.equal(ride.tap().type, 'perfect', route.name);
    }
    practice.step(60);
    assert.equal(practice.hearts, 3);
    assert.equal(practice.stamps, 0);
    assert.ok(practice.completed);
  }
});

test('Sunflower Hill has a wider catch window for beginners', () => {
  const slow = new Run(
    1,
    false,
    routes.findIndex((r) => r.bpm === 84),
  );
  arrive(slow, slow.lamps[0].at + 0.2);
  assert.equal(slow.tap().type, 'good');
  assert.equal(slow.hearts, 3);
});
