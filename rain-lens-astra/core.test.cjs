const test = require('node:test');
const assert = require('node:assert/strict');
const sprints = require('./courses.js');

test('each sprint leaves room to catch, hold and release all four gold trails', () => {
  for (const route of sprints) {
    const { lights, duration, speed } = route;
    assert.equal(lights.filter((light) => light.gold).length, 4);
    assert.ok(lights[0].time > 1);
    for (const [i, light] of lights.entries()) {
      const following = lights[i + 1]?.time ?? duration;
      assert.equal(light.time * speed, light.distance);
      assert.ok(light.time + Math.max(0.55, light.hold) + route.window < following, route.name);
    }
  }
});
