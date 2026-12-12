(function (root) {
  'use strict';
  const LENGTH = 60,
    PERFECT = 0.065,
    GOOD = 0.16;
  function random(seed) {
    return () => {
      let t = (seed += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const routes = [
    { name: 'Golden Hour', song: 'Honeycomb', bpm: 100, colors: ['#c6d5c3', '#ffe2a0', '#6f8b70'] },
    { name: 'Coastal Blue', song: 'Salt Air', bpm: 110, price: 3, colors: ['#85bdcc', '#f0dfb7', '#397689'] },
    { name: 'After Hours', song: 'Night Bus', bpm: 120, price: 8, colors: ['#343f5d', '#656c83', '#263e47'] },
    { name: 'Sunflower Hill', song: 'Slow Sunrise', bpm: 84, tile: 0, pattern: [4, 4, 4, 4, 4, 4, 8] },
    { name: 'Red Canyon', song: 'Dust & Sky', bpm: 96, tile: 1, pattern: [3, 5, 4, 4, 3, 3, 6, 4] },
    { name: 'Lavender Rise', song: 'Lilac Haze', bpm: 108, tile: 2, pattern: [4, 3, 5, 4, 3, 3, 4, 6] },
    { name: 'Boardwalk', song: 'Carousel', bpm: 114, tile: 3, pattern: [4, 3, 3, 6, 3, 4, 3, 6] },
  ];
  const TEMPOS = routes.map((r) => r.bpm);
  function course(seed = 1, practice = false, theme = 0) {
    const rng = random(seed),
      lamps = [];
    const beat = 60 / TEMPOS[theme];
    let at = 5 * beat;
    // Each slot is half a beat. Each phrase fits exactly four beats, including the rests.
    const phrases = [[4, 4], [3, 5], [5, 3], [8]];
    let phrase = [];
    while (at < (practice ? 13 : LENGTH - 1)) {
      lamps.push({ at, index: lamps.length, resolved: false, hit: false, perfect: false });
      const section = Math.floor(at / 12);
      // Readable phrases: a steady opening, then pairs and spaces. Never a hidden target.
      if (!phrase.length) {
        const choices = section < 3 ? phrases : phrases.slice(0, 3);
        phrase = [...choices[Math.floor(rng() * choices.length)]];
      }
      const pattern = routes[theme].pattern;
      if (practice || section === 0) at += beat * (practice ? 3 : 2);
      else if (pattern) at += (beat * pattern[(lamps.length - 1) % pattern.length]) / 2;
      else at += (beat * phrase.shift()) / 2;
    }
    return lamps;
  }
  class Run {
    constructor(seed = 1, practice = false, theme = 0, { fullLength = false } = {}) {
      this.practice = practice;
      const tutorial = practice && !fullLength;
      this.duration = tutorial ? 14 : LENGTH;
      this.beat = 60 / TEMPOS[theme];
      this.window = theme === 3 || practice ? 0.225 : GOOD;
      this.lamps = course(seed, tutorial, theme);
      this.elapsed = 0;
      this.score = 0;
      this.hearts = 3;
      this.combo = 0;
      this.bestCombo = 0;
      this.perfects = 0;
      this.spark = 0;
      this.hits = 0;
      this.done = false;
      this.completed = false;
      this.lastTap = -1;
      this.lastMiss = -1;
    }
    get multiplier() {
      return 1 + Math.min(3, Math.floor(this.combo / 5));
    }
    miss(lamp, early = false) {
      if (lamp) {
        lamp.resolved = true;
        this.lastMiss = this.elapsed;
      }
      this.combo = 0;
      if (!this.practice) this.hearts--;
      if (this.hearts <= 0) this.done = true;
      return { type: early ? 'early' : 'miss', lamp };
    }
    step(dt) {
      if (this.done || !Number.isFinite(dt) || dt <= 0) return [];
      this.elapsed = Math.min(this.duration, this.elapsed + dt);
      const events = [];
      for (const lamp of this.lamps) {
        if (!lamp.resolved && this.elapsed - lamp.at > this.window + 1e-9) {
          events.push(this.miss(lamp));
          if (this.done) break;
        }
      }
      if (!this.done && this.elapsed >= this.duration) {
        this.done = true;
        this.completed = true;
      }
      return events;
    }
    tap() {
      if (this.done || this.elapsed - this.lastTap < 0.22) return null;
      this.lastTap = this.elapsed;
      const lamp = this.lamps.find((l) => !l.resolved && Math.abs(l.at - this.elapsed) <= this.window + 1e-9);
      // A late gesture belongs to the light that just slipped past, not a second mistake.
      if (!lamp && this.elapsed - this.lastMiss < 0.25) return null;
      if (!lamp) {
        // A near-early attempt spends this note, so its expiry can't cost a second heart.
        const approaching = this.lamps.find((l) => !l.resolved && l.at - this.elapsed < 0.42);
        return this.miss(approaching, true);
      }
      const perfect = Math.abs(lamp.at - this.elapsed) <= PERFECT + 1e-9;
      lamp.resolved = lamp.hit = true;
      lamp.perfect = perfect;
      this.combo++;
      this.hits++;
      this.perfects += perfect ? 1 : 0;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      const charged = !this.practice && perfect && ++this.spark === 5;
      if (charged) this.spark = 0;
      const healed = charged && this.hearts < 3;
      if (healed) this.hearts++;
      const points = (perfect ? 20 : 10) * this.multiplier + (charged && !healed ? 50 : 0);
      this.score += points;
      return {
        type: perfect ? 'perfect' : 'good',
        lamp,
        points,
        healed,
        charged,
        multiplier: this.multiplier,
      };
    }
    get stamps() {
      return this.practice || this.hits < 5 ? 0 : this.completed ? 2 : 1;
    }
  }
  const api = { Run, course, routes, TEMPOS, LENGTH, PERFECT, GOOD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BeatCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
