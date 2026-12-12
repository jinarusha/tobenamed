/* Deterministic game rules. The renderer never decides whether a hop lands. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SceneryHop = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const REACH = 142;
  const FLIGHT = 0.52;
  const GOAL = 12;
  const TYPES = {
    blossom: { name: 'Cherry tree', speed: 82, width: 114, y: 328, depth: 'far' },
    buoy: { name: 'Buoy', speed: 124, width: 68, y: 428, depth: 'near' },
    tram: { name: 'Tram', speed: 95, width: 142, y: 367, depth: 'near' },
    pine: { name: 'Snow pine', speed: 78, width: 94, y: 315, depth: 'far' },
    fence: { name: 'Fence post', speed: 112, width: 58, y: 414, depth: 'near' },
    roof: { name: 'Rooftop', speed: 38, width: 182, y: 346, depth: 'far' },
    sign: { name: 'Road sign', speed: 154, width: 112, y: 374, depth: 'near' },
    tank: { name: 'Water tower', speed: 64, width: 112, y: 304, depth: 'far' },
  };
  const ORDER = [
    'roof',
    'sign',
    'tank',
    'fence',
    'roof',
    'sign',
    'roof',
    'fence',
    'tank',
    'sign',
    'roof',
    'tank',
  ];
  const routes = [
    {
      name: 'Country Lane',
      song: 'Paper Wings',
      colors: ['#ebbb98', '#ffe6b3', '#577965'],
      order: ORDER,
      pace: 2.3,
      express: [
        'tank',
        'sign',
        'roof',
        'fence',
        'sign',
        'tank',
        'roof',
        'sign',
        'fence',
        'roof',
        'tank',
        'sign',
      ],
    },
    {
      name: 'Cherry Brook',
      song: 'Petal Waltz',
      tile: 0,
      pace: 2.55,
      express: [
        'roof',
        'sign',
        'blossom',
        'tank',
        'fence',
        'roof',
        'sign',
        'blossom',
        'roof',
        'tank',
        'sign',
        'blossom',
      ],
      order: [
        'blossom',
        'roof',
        'fence',
        'blossom',
        'sign',
        'tank',
        'sign',
        'blossom',
        'roof',
        'sign',
        'tank',
        'blossom',
      ],
    },
    {
      name: 'Windmill Bay',
      song: 'Sea Glass',
      tile: 2,
      pace: 2.18,
      express: [
        'buoy',
        'roof',
        'sign',
        'tank',
        'buoy',
        'roof',
        'fence',
        'tank',
        'sign',
        'roof',
        'buoy',
        'tank',
        'roof',
        'buoy',
      ],
      order: [
        'tank',
        'buoy',
        'roof',
        'buoy',
        'sign',
        'tank',
        'roof',
        'buoy',
        'tank',
        'fence',
        'roof',
        'sign',
        'buoy',
        'roof',
      ],
    },
    {
      name: 'Maple Line',
      song: 'Copper Rails',
      tile: 3,
      pace: 2.06,
      express: [
        'tram',
        'roof',
        'sign',
        'tank',
        'tram',
        'fence',
        'roof',
        'sign',
        'tram',
        'tank',
        'fence',
        'roof',
        'sign',
        'roof',
        'tram',
        'sign',
      ],
      order: [
        'roof',
        'tram',
        'tank',
        'sign',
        'tram',
        'roof',
        'sign',
        'tank',
        'tram',
        'sign',
        'roof',
        'fence',
        'tank',
        'tram',
        'roof',
        'sign',
      ],
    },
    {
      name: 'Snowcap Lake',
      song: 'First Snow',
      tile: 1,
      pace: 1.94,
      express: [
        'roof',
        'sign',
        'pine',
        'fence',
        'tank',
        'sign',
        'roof',
        'tram',
        'sign',
        'pine',
        'roof',
        'fence',
        'sign',
        'tank',
        'tram',
        'roof',
        'sign',
        'pine',
      ],
      order: [
        'pine',
        'sign',
        'roof',
        'pine',
        'fence',
        'roof',
        'tank',
        'sign',
        'pine',
        'roof',
        'sign',
        'fence',
        'tank',
        'tram',
        'sign',
        'roof',
        'fence',
        'pine',
      ],
    },
  ];
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const mix = (a, b, t) => a + (b - a) * t;

  class Run {
    constructor({ practice = false, express = false, route = 0 } = {}) {
      this.practice = practice;
      this.express = express && !practice;
      this.route = routes[route] || routes[0];
      this.goal = practice ? 4 : this.route.order.length;
      this.status = 'playing';
      this.phase = 'waiting';
      this.time = this.phaseTime = this.score = this.hops = this.perfects = 0;
      this.streak = this.bestStreak = this.mistakes = 0;
      this.events = [];
      this.carrots = 0;
      this.serial = 0;
      this.current = this.platform('fence', 0);
      this.previous = null;
      this.spawn();
    }
    platform(type, x) {
      const data = TYPES[type];
      return { ...data, type, x, id: this.serial++, speed: data.speed * (1 + this.hops * 0.024) };
    }
    spawn() {
      this.phase = 'waiting';
      this.phaseTime = 0;
      const sequence = this.express ? this.route.express : this.route.order;
      this.target = this.platform(sequence[this.hops % sequence.length], 0);
      // On a slow perch the next object catches up. On a fast perch it pulls ahead.
      // Both directions have a visible, guaranteed alignment window.
      const relative = this.target.speed - this.current.speed;
      const wait = this.practice
        ? 2.6
        : this.express
          ? Math.max(1.14, 1.55 - this.hops * 0.03)
          : this.route.pace - this.hops * 0.028;
      this.target.x = this.current.x + REACH + relative * wait;
      this.readyAt = this.time + wait;
      // Keep slow relative motion from making a landing automatic on spawn.
      const speed = Math.abs(relative);
      this.tolerance = Math.max(
        speed * (this.express ? 0.17 : 0.26),
        Math.min(
          (this.practice ? 48 : 35) + this.target.width * 0.035,
          speed * (this.practice ? 0.78 : this.express ? 0.3 : 0.55),
        ),
      );
      this.perfectTolerance = Math.min(this.express ? 9 : 12, speed * (this.express ? 0.11 : 0.19));
      this.expiresAt = this.readyAt + this.tolerance / Math.abs(relative) + 0.1;
    }
    get error() {
      return this.target.x - (this.current.x + REACH);
    }
    get ready() {
      return this.phase === 'waiting' && Math.abs(this.error) <= this.tolerance;
    }
    get hearts() {
      return Math.max(0, 3 - this.mistakes);
    }
    get multiplier() {
      return 1 + Math.min(3, Math.floor(this.streak / 3));
    }
    emit(type, detail = {}) {
      this.events.push({ type, ...detail });
    }
    drainEvents() {
      return this.events.splice(0);
    }
    tap() {
      if (this.status !== 'playing' || this.phase !== 'waiting') return false;
      if (!this.ready) {
        this.fall(this.time < this.readyAt ? 'early' : 'late');
        return false;
      }
      this.launch = { x: this.current.x, y: this.current.y, speed: this.current.speed };
      this.phase = 'hopping';
      this.phaseTime = 0;
      this.perfect = Math.abs(this.error) <= this.perfectTolerance;
      this.emit('jump');
      return true;
    }
    fall(reason) {
      this.launch = { x: this.current.x, y: this.current.y, speed: this.current.speed };
      this.phase = 'falling';
      this.phaseTime = 0;
      if (!this.practice) this.mistakes++;
      this.streak = 0;
      this.emit('miss', { reason });
    }
    step(dt) {
      if (!Number.isFinite(dt) || dt <= 0 || this.status !== 'playing') return;
      // Small substeps keep judgments identical at low or high render frame rates.
      for (let remaining = Math.min(dt, 10); remaining > 1e-8 && this.status === 'playing';) {
        const d = Math.min(remaining, 1 / 120);
        remaining -= d;
        this.time += d;
        this.phaseTime += d;
        this.current.x -= this.current.speed * d;
        this.target.x -= this.target.speed * d;
        if (this.previous) this.previous.x -= this.previous.speed * d;
        if (this.phase === 'waiting' && this.time > this.expiresAt) this.fall('late');
        else if (this.phase === 'hopping' && this.phaseTime >= FLIGHT) {
          this.previous = this.current;
          this.current = this.target;
          this.hops++;
          this.streak++;
          this.bestStreak = Math.max(this.bestStreak, this.streak);
          let restored = false;
          if (this.perfect) {
            this.perfects++;
            this.carrots++;
            if (this.carrots === 3) {
              this.carrots = 0;
              if (this.mistakes) {
                this.mistakes--;
                restored = true;
              }
            }
          }
          const points = (this.perfect ? 100 : 60) * this.multiplier;
          this.score += points;
          this.emit('land', {
            restored,
            perfect: this.perfect,
            points,
            x: this.current.x,
            y: this.current.y,
          });
          if (this.hops === this.goal) {
            this.phase = 'arrived';
            this.status = 'won';
            this.emit('finish');
          } else this.spawn();
        } else if (this.phase === 'falling' && this.phaseTime >= 1.05) {
          if (!this.practice && this.hearts === 0) {
            this.status = 'lost';
            this.emit('finish');
          } else {
            this.spawn();
            this.emit('recover');
          }
        }
      }
    }
    rider() {
      if (this.phase === 'hopping') {
        const t = clamp(this.phaseTime / FLIGHT, 0, 1);
        const startX = this.launch.x - this.launch.speed * this.phaseTime;
        return {
          x: mix(startX, this.target.x, t),
          y: mix(this.launch.y, this.target.y, t) - Math.sin(Math.PI * t) * 108,
          angle: Math.sin(t * Math.PI * 2) * 0.13,
        };
      }
      if (this.phase === 'falling') {
        const t = this.phaseTime;
        return {
          x: this.launch.x + 140 * t - this.launch.speed * t,
          y: this.launch.y - 220 * t + 620 * t * t,
          angle: t * 2.5,
        };
      }
      return { x: this.current.x, y: this.current.y, angle: 0 };
    }
  }
  return { Run, TYPES, routes, REACH, FLIGHT, GOAL, clamp, mix };
});
