/* The simulation has no browser dependencies, so its rules can be tested directly. */
(function (root) {
  'use strict';
  const WIDTH = 400,
    HEIGHT = 640,
    PLAYER_Y = 263,
    LENGTH = 4050;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function random(seed) {
    return () => {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const routes = [
    {
      name: 'Blue Hour',
      song: 'Ripple',
      colors: ['#203d49', '#638482', '#152e3c'],
      gold: 4,
      dry: 5,
      path: (n) => 102 * Math.sin(n * 0.39 + 0.25) + 24 * Math.sin(n * 0.86),
    },
    {
      name: 'Fern Valley',
      song: 'Fern Song',
      tile: 0,
      focus: 0.43,
      gold: 5,
      dry: 5,
      path: (n) => 121 * Math.sin(n * 0.31) * Math.cos(n * 0.08),
    },
    {
      name: 'Cape Light',
      song: 'Tidal Pool',
      tile: 2,
      focus: 0.8,
      gold: 3,
      dry: 5,
      path: (n) => 74 * Math.sin(n * 0.52) + 48 * Math.sin(n * 0.23),
    },
    {
      name: 'Night River',
      song: 'Side Streets',
      tile: 1,
      focus: 0.42,
      gold: 4,
      dry: 4,
      path: (n) => 105 * Math.tanh(1.55 * Math.sin(n * 0.34)),
    },
    {
      name: 'Polar Sound',
      song: 'Polar Drift',
      tile: 3,
      focus: 0.59,
      gold: 3,
      dry: 4,
      path: (n) => 104 * Math.sin(n * 0.44 + Math.sin(n * 0.19)) + 21 * Math.sin(n * 0.75),
    },
  ];
  function routeFor(ride) {
    return routes[(ride - 1) % routes.length];
  }
  function goalFor(ride) {
    return 24 + Math.min(ride - 1, 8) * 2;
  }
  function course(ride) {
    const route = routeFor(ride);
    const lap = Math.floor((ride - 1) / routes.length);
    const phase = lap * 2.15;
    const rng = random(53141 + ride * 883),
      items = [];
    // A smooth primary route is always available. Gold and shortcuts reward detours.
    for (let row = 0, y = 180; y < LENGTH - 100; row++, y += 78) {
      const offset = route.path(row + phase) * (lap % 2 ? -1 : 1);
      const x = 200 + offset * Math.min(1, row / 3);
      const gold = row > 3 && row % route.gold === 0;
      items.push({ x, y, r: 7 + rng() * 3, type: 'bead', main: true, value: 1, collected: false });
      if (gold) {
        items.push({
          x: clamp(x + (x < 200 ? 88 : -88), 43, 357),
          y: y + 34,
          r: 11,
          type: 'gold',
          value: 3,
          collected: false,
        });
      } else if (row % 3 === 0) {
        items.push({
          x: clamp(x + (rng() > 0.5 ? 51 : -51), 34, 366),
          y: y + 23,
          r: 6,
          type: 'bead',
          value: 1,
          collected: false,
        });
      }
      if (!gold && row > 7 && row % route.dry === 2) {
        // Dry patches don't overlap the main route, including the fully grown radius.
        const side = x < 200 ? 1 : -1;
        items.push({
          x: clamp(x + side * 125, 42, 358),
          y: y + 16,
          r: 27,
          type: 'dry',
          collected: false,
          angle: rng() * 0.8 - 0.4,
        });
      }
    }
    return items;
  }
  class Run {
    constructor(ride = 1) {
      this.ride = clamp(Math.floor(ride) || 1, 1, 999);
      this.goal = goalFor(this.ride);
      this.x = this.targetX = 200;
      this.distance = 0;
      this.mass = 1;
      this.score = 0;
      this.chain = 0;
      this.bestChain = 0;
      this.collected = 0;
      this.elapsed = 0;
      this.magnet = 0;
      this.lastCatch = -10;
      this.hitCooldown = 0;
      this.items = course(this.ride);
      this.done = false;
      this.goalAnnounced = false;
    }
    get radius() {
      return 12 + Math.sqrt(this.mass) * 2.3;
    }
    get speed() {
      return 112 + Math.min(this.mass, 60) * 2.65 + Math.min(this.ride - 1, 8) * 2;
    }
    get multiplier() {
      return 1 + Math.min(3, Math.floor(this.chain / 6));
    }
    get stars() {
      return this.mass >= this.goal + 24
        ? 3
        : this.mass >= this.goal + 12
          ? 2
          : this.mass >= this.goal
            ? 1
            : 0;
    }
    steer(x) {
      if (Number.isFinite(x)) this.targetX = clamp(x, 24, WIDTH - 24);
    }
    step(dt) {
      if (this.done || !Number.isFinite(dt) || dt <= 0) return [];
      // Substeps keep collision handling stable even on a low-frame-rate phone.
      const events = [];
      let remaining = Math.min(dt, 0.25);
      while (remaining > 0.00001 && !this.done) {
        const step = Math.min(remaining, 1 / 120);
        remaining -= step;
        this.magnet = Math.max(0, this.magnet - step);
        this.elapsed += step;
        this.hitCooldown = Math.max(0, this.hitCooldown - step);
        this.x += (this.targetX - this.x) * (1 - Math.exp(-step * 16));
        this.x = clamp(this.x, this.radius + 5, WIDTH - this.radius - 5);
        this.distance = Math.min(LENGTH, this.distance + this.speed * step);
        if (this.elapsed - this.lastCatch > 1.45) this.chain = 0;
        for (const item of this.items) {
          if (item.collected || Math.abs(item.y - this.distance) > 75) continue;
          if (this.magnet > 0 && item.type !== 'dry' && Math.abs(item.x - this.x) < 82) {
            item.x += (this.x - item.x) * (1 - Math.exp(-step * 11));
          }
          const dx = item.x - this.x,
            dy = item.y - this.distance;
          const threshold = this.radius + item.r * (item.type === 'dry' ? 0.62 : 1);
          if (dx * dx + dy * dy > threshold * threshold) continue;
          if (item.type === 'dry') {
            if (this.hitCooldown > 0) continue;
            item.collected = true;
            const lost = Math.min(4, this.mass - 1);
            this.mass -= lost;
            this.magnet = 0;
            this.chain = 0;
            this.hitCooldown = 0.8;
            events.push({ type: 'hit', x: item.x, y: PLAYER_Y + item.y - this.distance, lost });
          } else {
            item.collected = true;
            this.mass += item.value;
            this.chain++;
            this.collected++;
            this.bestChain = Math.max(this.bestChain, this.chain);
            this.lastCatch = this.elapsed;
            const points = item.value * 10 * this.multiplier;
            this.score += points;
            events.push({
              type: 'merge',
              x: item.x,
              y: PLAYER_Y + item.y - this.distance,
              value: item.value,
              points,
              chain: this.chain,
              multiplier: this.multiplier,
            });
            if (this.chain % 8 === 0) {
              this.magnet = 2.5;
              events.push({ type: 'magnet' });
            }
            if (!this.goalAnnounced && this.mass >= this.goal) {
              this.goalAnnounced = true;
              events.push({ type: 'goal' });
            }
          }
        }
        if (this.distance >= LENGTH) {
          this.done = true;
          this.score += this.mass * 5 + this.stars * 100;
          events.push({ type: 'finish', won: this.mass >= this.goal, stars: this.stars });
        }
      }
      return events;
    }
  }
  const api = { Run, routes, routeFor, goalFor, course, random, clamp, WIDTH, HEIGHT, PLAYER_Y, LENGTH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DropCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
