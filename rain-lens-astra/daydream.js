'use strict';

class CoastDaydream {
  static title = 'Coast Rush';
  static instrument = 'wind';
  static hint = 'Trace the gold star or hold to catch lights.';
  static tip = 'Pick a picture in the star chart. Tap a finished picture to move on.';
  static get routes() {
    return SPRINTS.map((r, i) => ({
      ...r,
      art: i === 0 || i === 3 ? 'dusk' : 'rain',
      tile: i === 0 ? 2 : r.tile,
      night: i > 1,
      aurora: i === 3,
      lanterns: i === 2,
      sea: true,
      pan: r.focus ?? 0.49,
    }));
  }
  static pictures = StarChart.pictures;
  changeView(d) {
    this.track = new Road.Lights(
      d.route.lights.map((l) => ({ at: l.time * 1.5, hold: l.hold * 1.5 })),
      d.route.duration * 1.5,
      this.track,
      d.elapsed,
    );
  }
  constructor(d) {
    this.changeView(d);
    this.pick(StarChart.current ?? d.route.number, d.elapsed);
    this.energy = 0;
  }
  pick(id, now) {
    this.picture = id;
    this.lastTouch = now;
    this.count = StarChart.counts[id];
    this.until = this.done = 0;
    this.skip = null;
    this.release();
  }
  readyToLeave(d) {
    return this.done ? d.elapsed - this.done >= 5 : d.elapsed - this.lastTouch > 3;
  }
  add(d, trace = false) {
    if (this.done || (!trace && d.elapsed < this.until)) return;
    this.count++;
    this.until = d.elapsed + 0.28;
    const points = CoastDaydream.pictures[this.picture];
    // Album repaints use a still copy of the ride and must never save a turn.
    if (d.id) StarChart.remember(this.picture, this.count);
    const [x, y] = this.position(d, points[this.count - 1]);
    d.audio.note(1 + (this.count % 5), 0.87, x / d.w);
    d.sparks.burst(x, y, 7);
    if (this.count === points.length) {
      this.done = Math.max(0.001, d.elapsed);
      this.tracing = false;
      d.hint?.(StarChart.names[this.picture], 5);
      for (let k = 0; k < 3; k++) d.audio.note(3 + k, 0.5, 0.42 + k * 0.08, 0.21 + k * 0.24);
    }
  }
  scale(d) {
    return Math.min(d.w * 0.07, d.h * 0.068);
  }
  position(d, [x, y]) {
    const scale = this.scale(d);
    const center = Math.max(d.h * 0.32, 4 * scale + 16);
    return [d.w * 0.49 + x * scale, center + y * scale];
  }
  cancel() {
    this.release();
  }
  press(d) {
    this.lastTouch = d.elapsed;
    if (this.done) {
      if (d.elapsed - this.done > 1.25) this.skip ??= d.elapsed;
      return;
    }
    this.tracing = false;
    this.dragging = false;
    this.trailX = d.x;
    this.trailY = d.y;
    if (!d.keyboard) {
      const [x, y] = this.position(d, CoastDaydream.pictures[this.picture][this.count]);
      this.tracing = Math.hypot(d.x - x, d.y - y) < Math.max(d.touch ? 32 : 22, 28 * d.s);
    }
    this.add(d, this.tracing);
  }
  release() {
    this.tracing = false;
    this.dragging = false;
  }
  move(d) {
    if (this.done || d.keyboard) return;
    const dx = d.x - this.trailX,
      dy = d.y - this.trailY;
    if (!dx && !dy) return;
    // A finger can pass several stars before the browser sends its next
    // event. Only join stars crossed in order along this swipe.
    const points = CoastDaydream.pictures[this.picture];
    const radius = Math.min(Math.max(d.touch ? 25 : 19, 26 * d.s), this.scale(d) * 1.08);
    let previous = -1;
    while (!this.done) {
      const [x, y] = this.position(d, points[this.count]);
      const hit = Road.closest(x, y, this.trailX, this.trailY, dx, dy);
      if (hit.distance > radius || hit.t <= previous) break;
      previous = hit.t;
      this.tracing = this.dragging = true;
      this.add(d, true);
    }
    this.lastTouch = d.elapsed;
    this.trailX = d.x;
    this.trailY = d.y;
  }
  // Each little drawing has its own movement once the last star lights up.
  animate(d, [x, y], age) {
    if (!this.done || d.reduced) return [x, y];
    const a = age * Math.PI;
    const wave = Math.sin(a);
    // Linger inside the window for a photo, then drift away with the fade.
    const drift = 0.26 * Math.max(0, age - 3.5) ** 2;
    switch (StarChart.names[this.picture]) {
      case 'Sailboat':
        return [x + drift * 0.58, y + 0.28 * wave + x * Math.sin(1.5 * a) * 0.06];
      case 'Whale':
        return [x - drift * 0.5, y + Math.max(0, x - 2) * 0.34 * wave - 0.75 * Math.sin(a * 0.48)];
      case 'Paper plane':
        return [x + drift * 1.15, y - 0.36 * drift + Math.sin(a * 0.7) * 0.54 + 0.07 * x * wave];
      case 'Rabbit':
        return [
          x + drift * 0.45,
          y - Math.abs(wave) * Math.min(1.45, 10 / this.scale(d)) + (y < -2 ? 0.2 * wave : 0),
        ];
      case 'Butterfly':
        return [x * (0.32 + 0.68 * Math.cos(a * 1.52) ** 2) + drift * 0.4, y + 0.59 * wave - 0.26 * drift];
      case 'Fish':
        return [x - 0.98 * drift, y + Math.sin(x * 0.73 + a * 1.36) * 0.49];
      case 'Balloon':
        return [x + 0.36 * wave, y - drift * 0.67];
      case 'Swallow':
        return [x + drift * 0.63, y * (0.5 + 0.5 * Math.cos(a * 1.34)) + 0.51 * wave - drift * 0.17];
      case 'Moon':
        return [x + 0.22 * wave, y + 0.28 * Math.sin(0.54 * a)];
      case 'Kite':
        return [
          x + Math.sin(a * 0.6) * 0.6,
          y - 0.18 * drift + (x < 0 ? 0.44 * Math.sin(x + a * 1.4) : 0.16 * wave),
        ];
      case 'Turtle':
        return [x + drift * 0.42, y + 0.28 * wave + (y > 2 ? 0.42 * Math.sin(x + a) : 0)];
      case 'Kitten':
        return [x + 0.055 * y * wave, y + (y < -3 ? 0.28 * Math.abs(Math.sin(a * 2)) : 0)];
      case 'Jellyfish':
        return [
          x * (1 + 0.08 * wave) + (y > 0 ? y * 0.14 * Math.sin(a * 1.25 + y) : 0),
          y - 0.22 * drift + 0.25 * wave,
        ];
      case 'Tulip':
      case 'Fir tree':
        return [x + (3.8 - y) * 0.075 * Math.sin(a * 0.59), y];
      case 'Heart': {
        const size = 1 + 0.085 * Math.sin(a * 1.3) ** 4;
        return [x * size, y * size];
      }
      case 'Umbrella':
        return [x + 0.56 * Math.sin(0.73 * a) - y * 0.08 * wave, y + 0.25 * wave];
      case 'Planet':
        return [x + 0.26 * Math.sin(0.6 * a), y + 0.25 * wave + x * 0.05 * Math.sin(0.6 * a)];
      case 'Cherries':
        return [x + (y + 3.5) * Math.sin(a * 0.8) * 0.09, y];
      case 'Owl':
        return [
          x + (Math.abs(x) > 3 ? Math.sign(x) * 0.6 * wave : 0),
          y - (Math.abs(x) > 3 ? 1.8 * Math.abs(wave) : 0),
        ];
      case 'Music':
        return [x + 0.38 * wave, y + 0.11 * x * Math.sin(a * 1.4) - drift * 0.18];
      case 'Shooting star':
        return [x + drift * 0.68, y - drift * 0.24 + 0.17 * Math.sin(x * 0.6 + a)];
      default:
        return [x, y];
    }
  }
  constellation(d, cx, cy) {
    const { ctx: c, w, h, s, elapsed: t } = d;
    const points = CoastDaydream.pictures[this.picture];
    const age = this.done ? t - this.done : 0;
    const at = (x, y) => this.position(d, this.animate(d, [x, y], age));
    const xy = points.map((p) => at(...p));
    c.save();
    if (this.done)
      c.globalAlpha = Road.clamp(
        Math.min((7.5 - age) / 2.4, this.skip ? 1 - (t - this.skip) / 0.55 : 1),
        0,
        1,
      );
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.shadowColor = '#3d234b';
    c.shadowBlur = 5;
    if (this.count) {
      c.beginPath();
      for (const [x, y] of xy.slice(0, this.count)) c.lineTo(x, y);
      if (this.done) {
        const fill = c.createLinearGradient(0, h * 0.08, 0, h * 0.53);
        fill.addColorStop(0, '#5de9ff48');
        fill.addColorStop(0.54, '#ffe7a455');
        fill.addColorStop(1, '#ff95ca4d');
        c.fillStyle = fill;
        StarChart.fill(c, this.picture, xy);
        c.save();
        c.shadowColor = '#ffdda0';
        c.shadowBlur = 23;
        c.strokeStyle = '#ffd88f75';
        c.lineWidth = 6 * s;
        c.stroke();
        c.restore();
      }
      c.strokeStyle = '#fff4c8';
      c.lineWidth = Math.max(1.7, 2.1 * s);
      c.stroke();
    }
    if (this.done) StarChart.details(c, this.picture, at, this.scale(d), d.reduced ? 0 : age);
    if (this.done && this.picture === 1 && !d.reduced) {
      const [x, y] = xy[2];
      for (let i = 0; i < 14; i++) {
        const u = (age * 0.83 + i * 0.61) % 1;
        Road.disc(
          c,
          x + (i % 2 ? 1 : -1) * s * u * (19 + i),
          y - Math.sin(u * 2.3) * h * 0.098,
          s * (2.8 - u * 2),
          '#fffde6',
        );
      }
    }
    if (!this.done) {
      const [tx, ty] = xy[this.count];
      if (this.count > 0) {
        const [x, y] = xy[this.count - 1];
        c.save();
        c.setLineDash([1, 7]);
        c.lineWidth = 2 * s;
        c.strokeStyle = '#fff9dfb8';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(tx, ty);
        c.stroke();
        if (!d.reduced) {
          const u = Math.min(1, ((t - this.until + 0.28) % 1.8) / 1.3);
          const px = x + (tx - x) * u,
            py = y + (ty - y) * u;
          Road.glow(c, px, py, 15 * s, '#ffb92d', 0.85);
          Road.star(c, px, py, 6 * s, '#fff6b8');
        }
        if (d.held && this.tracing) {
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(d.x, d.y);
          c.stroke();
        }
        c.restore();
      }
      if (this.energy > 0.1 && !this.tracing) {
        c.save();
        c.globalAlpha = this.energy * 0.7;
        c.strokeStyle = '#fff6cc';
        c.lineWidth = s * 1.4;
        c.beginPath();
        c.moveTo(cx, cy);
        c.quadraticCurveTo(cx + w * 0.1, cy - 50, tx, ty);
        c.stroke();
        c.restore();
      }
    }
    xy.forEach(([x, y], i) => {
      if (i < this.count) {
        if (this.done) Road.glow(c, x, y, 18 * s, '#ffc768', 0.62);
        Road.star(c, x, y, (this.done ? 9 : 7) * s);
        Road.disc(c, x, y, 2 * s, '#fff');
      } else if (i !== this.count) Road.disc(c, x, y, Math.max(2.5, 2.95 * s), '#fffbe6d9');
    });
    if (!this.done) {
      const [x, y] = xy[this.count];
      const pulse = d.reduced ? 0 : Math.sin(t * 3.1);
      Road.glow(c, x, y, (25 + 3 * pulse) * s, '#ffbf48', 1);
      c.beginPath();
      c.arc(x, y, Math.max(15, 16 * s) + 1.8 * pulse, 0, Road.tau);
      c.lineWidth = 4 * s;
      c.strokeStyle = '#5e3444ba';
      c.stroke();
      c.strokeStyle = '#ffe592';
      c.lineWidth = Math.max(1.7, 2 * s);
      c.stroke();
      Road.star(c, x, y, Math.max(11, 12 * s));
    }
    c.restore();
  }
  draw(d, dt) {
    const { ctx: c, elapsed: t, w, h, s, held } = d;
    const cx = w * 0.48,
      cy = h * 0.615,
      speed = Math.max(100, w * 0.185);
    this.energy += ((held ? 1 : 0) - this.energy) * (1 - Math.exp(-dt * 5));
    if (this.done && (t - this.done > 7.5 || (this.skip && t - this.skip > 0.55))) {
      this.pick(StarChart.next(this.picture), t);
      d.hint?.('', 0);
    }
    c.save();
    const sky = c.createLinearGradient(0, 0, 0, h * 0.82);
    sky.addColorStop(0, '#161736af');
    sky.addColorStop(0.7, '#2f1b5600');
    sky.addColorStop(1, '#14263c22');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    this.constellation(d, cx, cy);
    c.restore();
    const energy = this.energy;
    if (!held || (!this.dragging && t - this.lastTouch > 1.25)) this.tracing = false;
    for (const l of this.track.visible(t)) {
      const px = cx + (l.at - t) * speed;
      if (px + l.hold * speed < -120 || px > w + 120) continue;
      const touch = t >= l.at - 0.29 && t <= l.at + 0.29 + l.hold;
      Road.lamp(c, px, cy, h, s, touch);
      const tail = px + speed * l.hold;
      if (l.hold) {
        c.save();
        c.strokeStyle = '#ffdb7b';
        c.lineCap = 'round';
        c.lineWidth = 5 * s;
        c.shadowColor = '#ffc844';
        c.shadowBlur = 16;
        c.beginPath();
        c.moveTo(px, cy);
        c.lineTo(tail, cy);
        c.stroke();
        Road.star(c, tail, cy, 13 * s);
        c.restore();
      }
      if (touch && held && !this.tracing && !l.caught && t >= this.until) {
        this.add(d);
        l.caught = true;
        d.sparks.burst(cx, cy, 9);
      }
      if (l.caught && l.hold && !l.tail && t >= l.at + l.hold && held && !this.tracing) {
        this.add(d);
        l.tail = true;
      }
      if (!l.sang && t >= l.at) {
        l.sang = true;
        if (!held) {
          d.audio.note(l.hold ? 4 : 2, 0.32, 0.5);
          if (t - this.lastTouch > 10 && l.hold) this.add(d);
        }
      }
    }
    Road.rail(c, w, h, d.reduced ? 0 : t, s);
    if (energy > 0.04) {
      c.save();
      c.globalAlpha = energy;
      for (let k = 0; k < 3; k++) {
        const haze = c.createLinearGradient(cx - w * 0.46, 0, cx, 0);
        haze.addColorStop(0, '#ffd38600');
        haze.addColorStop(1, '#ffd386df');
        c.strokeStyle = haze;
        c.lineWidth = (3 - k * 0.9) * s;
        c.beginPath();
        for (let i = 0; i <= 60; i++) {
          const wave = (Road.tau * i) / 60;
          c.lineTo(
            cx - i * w * 0.0076,
            cy + (i / 60) * (14 + k * 12) * s * Math.sin(wave - t * (d.reduced ? 0 : 2.5) + k * 0.85),
          );
        }
        c.stroke();
      }
      c.restore();
    }
    Road.glow(c, cx, cy, (56 + energy * 45) * s, '#ffedbb', 0.51 + energy * 0.49);
    Road.drop(c, cx, cy, s * (32 + energy * 7), held, 1, d.canvas);
    Road.star(c, cx, cy, (11 + energy * 8) * s);
  }
}
