'use strict';

class CoastDaydream {
  static title = 'Coast Rush';
  static instrument = 'wind';
  static hint = 'Trace the stars or hold to catch lights.';
  static tip = 'Follow the gold spark to finish a picture. Tap again to begin another.';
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
  // Little connect-the-dots drawings seen from a moving car.
  static pictures = [
    // Sailboat, whale, paper plane and rabbit.
    [
      [-5, 1],
      [-3, 3],
      [3, 3],
      [5, 1],
      [-5, 1],
      [0, 1],
      [0, -4],
      [-4, 0],
      [0, 0],
      [4, 0],
      [1, -3],
      [1, 1],
    ],
    [
      [-5, 0],
      [-4, -1.5],
      [-2, -2],
      [0, -1.5],
      [2, 0.5],
      [4, 0.5],
      [5, -2],
      [6, 0],
      [5, 1],
      [6, 2],
      [4, 1.5],
      [1, 2.2],
      [-2, 2],
      [-4, 1.4],
      [-5, 0],
    ],
    [
      [-5, -1],
      [5, -3],
      [1, 2],
      [-1, 1],
      [-2, 3],
      [-2, 0],
      [5, -3],
      [-1, 1],
      [-2, 3],
      [-3, 0.5],
      [-5, -1],
    ],
    [
      [-4, 1],
      [-4, -0.6],
      [-2.5, -2],
      [-1, -1.5],
      [0, 0],
      [1, -1],
      [0.4, -3.5],
      [1, -4],
      [2, -1.5],
      [3, -4],
      [4, -3.5],
      [3, -1],
      [4, 0.4],
      [3, 1.6],
      [2, 2],
      [2, 3],
      [-4, 3],
      [-4, 1],
      [-5, 0],
      [-5, 1],
      [-4, 1],
    ],
    // Butterfly, fish, balloon and swallow.
    [
      [0, 0],
      [-2, -3],
      [-5, -3.6],
      [-4.6, -0.6],
      [-2.5, 0.4],
      [-4, 2],
      [-3, 3.5],
      [-1, 3],
      [0, 0],
      [2, -3],
      [5, -3.6],
      [4.6, -0.6],
      [2.5, 0.4],
      [4, 2],
      [3, 3.5],
      [1, 3],
      [0, 0],
      [0, -2],
    ],
    [
      [-5, 0],
      [-2, -2],
      [1, -2.3],
      [4, 0],
      [6, -2.2],
      [5, 0],
      [6, 2],
      [4, 0],
      [1, 2.1],
      [-2, 2],
      [-5, 0],
      [-3, -0.25],
    ],
    [
      [-1.2, 1],
      [-3, -1],
      [-2.75, -3],
      [-1.5, -4],
      [1.5, -4],
      [2.75, -3],
      [3, -1],
      [1.2, 1],
      [-1.2, 1],
      [-0.9, 2.1],
      [0.9, 2.1],
      [1.2, 1],
      [0.9, 2.1],
      [0.7, 3.3],
      [-0.7, 3.3],
      [-0.9, 2.1],
    ],
    [
      [-5, 3],
      [-1, 0],
      [-2, -1],
      [-4, -1.6],
      [-5, -4],
      [-1.2, -2.2],
      [1, -0.85],
      [3, -1.2],
      [5, -0.5],
      [3, 0],
      [2, 1],
      [3, 3.7],
      [0.6, 2.7],
      [-0.4, 1.25],
      [-3, 1.2],
      [-5, 3],
    ],
  ];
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
    this.lastTouch = -1;
    this.picture = d.route.number;
    this.count = 0;
    this.until = 0;
    this.energy = 0;
  }
  readyToLeave(d) {
    return !this.done || d.elapsed - this.done >= 5;
  }
  add(d, trace = false) {
    if (this.done || (!trace && d.elapsed < this.until)) return;
    this.count++;
    this.until = d.elapsed + 0.28;
    const points = CoastDaydream.pictures[this.picture];
    const [x, y] = this.position(d, points[this.count - 1]);
    d.audio.note(1 + (this.count % 5), 0.87, x / d.w);
    d.sparks.burst(x, y, 7);
    if (this.count === points.length) {
      this.done = Math.max(0.001, d.elapsed);
      this.tracing = false;
      for (let k = 0; k < 3; k++) d.audio.note(3 + k, 0.5, 0.42 + k * 0.08, 0.21 + k * 0.24);
    }
  }
  scale(d) {
    return Math.min(d.w * 0.07, d.h * 0.071);
  }
  position(d, [x, y]) {
    const scale = this.scale(d);
    const center = Math.max(d.h * 0.33, 4 * scale + 18);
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
    switch (this.picture) {
      case 0:
        return [x + age * 0.58, y + 0.28 * wave + x * Math.sin(1.5 * a) * 0.06];
      case 1:
        return [x - age * 0.5, y + Math.max(0, x - 2) * 0.34 * wave - 0.75 * Math.sin(a * 0.48)];
      case 2:
        return [x + age * 1.15, y - 0.36 * age + Math.sin(a * 0.7) * 0.54 + 0.07 * x * wave];
      case 3:
        return [x + age * 0.45, y - Math.abs(wave) * 1.45 + (y < -2 ? 0.2 * wave : 0)];
      case 4:
        return [x * (0.32 + 0.68 * Math.cos(a * 1.52) ** 2) + age * 0.4, y + 0.59 * wave - 0.26 * age];
      case 5:
        return [x - 0.98 * age, y + Math.sin(x * 0.73 + a * 1.36) * 0.49];
      case 6:
        return [x + 0.36 * wave, y - age * 0.67];
      default:
        return [x + age * 0.63, y * (0.5 + 0.5 * Math.cos(a * 1.34)) + 0.51 * wave - age * 0.17];
    }
  }
  constellation(d, cx, cy) {
    const { ctx: c, w, h, s, elapsed: t } = d;
    const points = CoastDaydream.pictures[this.picture];
    const age = this.done ? t - this.done : 0;
    const xy = points.map((p) => this.position(d, this.animate(d, p, age)));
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
        c.fill();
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
      } else if (i !== this.count) Road.disc(c, x, y, 2.75 * s, '#fffbe6bb');
    });
    if (!this.done) {
      const [x, y] = xy[this.count];
      const pulse = d.reduced ? 0 : Math.sin(t * 3.1);
      Road.glow(c, x, y, (25 + 3 * pulse) * s, '#ffbf48', 1);
      c.strokeStyle = '#ffefb9e0';
      c.lineWidth = 1.6 * s;
      c.beginPath();
      c.arc(x, y, (15.5 + 2 * pulse) * s, 0, Road.tau);
      c.stroke();
      Road.star(c, x, y, 12 * s);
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
      this.skip = null;
      this.picture = (this.picture + 1) % CoastDaydream.pictures.length;
      this.count = 0;
      this.done = 0;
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
