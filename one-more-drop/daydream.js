'use strict';

class DropDaydream {
  static title = 'One More Drop';
  static instrument = 'water';
  static hint = 'Tap a drop to follow it or drag to steer.';
  static tip = 'Fill the ring to draw in more drops. Tap or brush the flowers to hear them sing.';
  static get routes() {
    return DropCore.routes.map((r, i) => ({
      ...r,
      art: i ? 'rain' : 'dusk',
      tile: r.tile ?? 0,
      pan: r.focus ?? 0.37,
      weather: 'rain',
      night: true,
    }));
  }
  constructor() {
    this.x = this.target = 0.5;
    this.velocity = 0;
    this.y = this.targetY = 0.42;
    this.vy = 0;
    this.flowers = [];
    this.seeds = 0;
    this.pulse = -5;
    this.mass = 0;
    this.radius = 21;
    this.next = 0;
    this.mag = 0;
    this.path = [];
    this.trail = [];
    this.splashes = [];
    this.lastMove = -10;
  }
  spacing(d) {
    return Road.clamp(d.h * 0.145, 45, 126);
  }
  dropY(d, p) {
    return d.h * 0.42 + (p.row + 1.45 - d.elapsed * 1.24) * this.spacing(d);
  }
  press(d) {
    // Follow the drop the player picked, even while it is moving up the pane.
    const x = d.keyboard ? this.x * d.w : d.x,
      y = d.keyboard ? this.y * d.h : d.y;
    let best = d.keyboard ? Infinity : Math.max(d.touch ? 35 : 26, 30 * d.s);
    this.aimed = null;
    for (const p of this.path) {
      const py = this.dropY(d, p);
      if (p.hit || py < d.h * 0.11 || py > d.h) continue;
      const distance = Math.hypot(x - p.x * d.w, y - py);
      if (distance < best) {
        this.aimed = p;
        best = distance;
      }
    }
    this.dragging = false;
    this.downX = x;
    this.downY = y;
    if (!d.keyboard && !this.aimed) {
      const flower = this.flowers.findLast((f) => Math.hypot(x - f.tx, y - f.top) < Math.max(23, 22 * d.s));
      if (flower) this.chime(d, flower);
    }
    if (!d.keyboard) this.aim(d);
  }
  move(d) {
    if (Math.hypot(d.x - this.downX, d.y - this.downY) > 9) {
      this.aimed = null;
      this.dragging = true;
    }
    this.aim(d);
  }
  aim(d) {
    this.target = d.x / d.w;
    this.lastMove = d.elapsed;
    // Let the bead lead a dragging finger, tapering off near the garden.
    const lift = d.touch && this.dragging ? Math.min(39, d.h * 0.12, (d.h - d.y) * 0.5) : 0;
    this.targetY = (d.y - lift) / d.h;
  }
  chime(d, f) {
    f.touch = d.elapsed;
    d.audio.note((f.i % 5) + 1, 0.7, f.u);
    d.sparks.burst(f.tx, f.top, 8, '#fffba5');
  }
  place(flower, u) {
    // Plant near the catch, spreading to a free spot on either side.
    const slots = this.slots;
    const column = Math.round(u * (slots - 1));
    let best = 0,
      oldest = 0;
    for (let offset = 0; offset < slots; offset++) {
      const step = Math.ceil(offset / 2) * (offset % 2 ? 1 : -1);
      const i = (column + step + slots) % slots;
      const other = this.flowers.find((f) => f.i === i);
      if (!other) {
        best = i;
        break;
      }
      if (offset === 0 || other.at < oldest) {
        oldest = other.at;
        best = i;
      }
    }
    this.flowers = this.flowers.filter((f) => f.i !== best);
    flower.i = best;
    flower.u = (best + 0.5) / slots;
    this.flowers.push(flower);
  }
  plant(d, px, gold) {
    this.place(
      {
        from: px / d.w,
        sy: this.y,
        at: d.elapsed,
        season: d.route.number,
        serial: this.seeds++,
        gold,
        touch: -3,
      },
      px / d.w,
    );
  }
  garden(d, x, y, r) {
    const { ctx: c, w, h, s, elapsed: t, reduced } = d;
    const slots = Road.clamp(Math.floor(w / (41 * s)), 9, 30);
    if (this.slots !== slots) {
      // Re-space the same flowers on rotation, keeping the newest blooms.
      const old = this.flowers.slice(-slots);
      this.flowers = [];
      this.slots = slots;
      for (const f of old) this.place(f, f.u);
    }
    this.flowers = this.flowers.filter((f) => t - f.at < 34);
    const colors = [
      ['#ffc8da', '#ff82a1'],
      ['#cfdbff', '#9188db'],
      ['#ffffe5', '#fff1bd'],
      ['#9be9ee', '#599bd9'],
      ['#e0c6ff', '#c986dc'],
      ['#ffe495', '#fd904e'],
    ];
    for (const f of this.flowers) {
      const age = t - f.at,
        plantX = f.u * w;
      const seed = f.serial;
      if (age < 0.6 && !reduced) {
        const u = age / 0.6;
        const tx = f.from * w + (plantX - f.from * w) * u;
        const ty = h * (f.sy + (1 - f.sy) * u * u);
        Road.glow(c, tx, ty, 23 * s, f.gold ? '#ffe08c' : '#8cece8', 0.6);
        Road.disc(c, tx, ty, 4 * s, '#ffffdd');
        continue;
      }
      const grow = Road.clamp((age - 0.5) / 1.08, 0.01, 1);
      const height = Math.min(h * 0.216, (67 + 30 * Math.sin(2 + seed * 3.4) + (f.gold ? 24 : 0)) * s);
      const top = h - (1 - (1 - grow) ** 3) * height;
      const sway = reduced ? 0 : Math.sin(t * 1.68 + seed * 0.76) * 5 + Math.sin(t * 0.5 + seed * 0.13) * 4;
      const tx = plantX + s * (sway + 10 * Math.sin(2.61 * seed));
      f.tx = tx;
      f.top = top;
      const near = Math.hypot(tx - x, top - y) < r + 22 * s;
      if (near && age > 1.4 && !f.near && t - f.touch > 1.45) this.chime(d, f);
      f.near = near;
      const wave = reduced ? 0 : Math.max(0, 1 - (t - f.touch) / 1.3);
      c.save();
      c.globalAlpha = Road.clamp((34 - age) / 3, 0, 1);
      c.lineCap = 'round';
      const stem = c.createLinearGradient(0, top, 0, h);
      stem.addColorStop(0, '#a7df85');
      stem.addColorStop(0.54, '#52a588');
      stem.addColorStop(1, '#21626b');
      c.strokeStyle = stem;
      c.lineWidth = 3.2 * s;
      c.beginPath();
      c.moveTo(plantX, h + 3);
      c.quadraticCurveTo(plantX - 8 * s, h - height * 0.51 * grow, tx, top);
      c.stroke();
      for (const dir of [-1, 1]) {
        c.save();
        c.translate((tx + plantX) * 0.5 - 2 * s, h - (h - top) * (dir > 0 ? 0.36 : 0.62));
        c.rotate(-dir * 0.66);
        c.scale(s * dir * grow, s * grow);
        c.fillStyle = dir > 0 ? '#61aa83' : '#3a8e7a';
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(10, -18, 26, -6);
        c.quadraticCurveTo(19, 7, 0, 0);
        c.fill();
        c.strokeStyle = '#a5df919e';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(18, -5);
        c.stroke();
        c.restore();
      }
      const palette = colors[f.gold ? 5 : (seed + (f.season ?? d.route.number)) % 5];
      const bloom = Road.clamp((grow - 0.32) * 1.6, 0.05, 1);
      const scale = s * bloom * (f.gold ? 1.35 : 1 + 0.16 * Math.cos(seed * 34)) * (1 + wave * 0.33);
      c.translate(tx, top);
      c.scale(scale, scale);
      c.rotate(sway * 0.03 + seed + wave * 0.4);
      Road.glow(c, 0, 0, 42, palette[1], 0.54 + wave * 0.4);
      const petals = 5 + (seed % 4);
      for (let j = 0; j < petals; j++) {
        c.rotate(Road.tau / petals);
        c.fillStyle = palette[j % 2];
        c.beginPath();
        c.ellipse(0, -9, 5.9, 10, 0.12, 0, Road.tau);
        c.fill();
        Road.disc(c, -1, -15, 1.5, '#ffffe586');
      }
      Road.disc(c, 0, 0, 6, '#c47040');
      Road.disc(c, -1, -0.7, 4.9, '#ffe271');
      Road.disc(c, -2, -2, 2, '#fff6c9');
      c.restore();
    }
  }
  draw(d, dt) {
    const { ctx: c, w, h, s, elapsed: t, keys, route } = d;

    const step = this.spacing(d);
    const travel = t * 1.24;
    while (this.next < travel + 8) {
      const n = this.next++;
      const x = 0.5 + route.path(n) * Math.min(1, n / 4) * 0.00297;
      this.path.push({ x, row: n, r: 9 + (n % 4), main: true });
      if (n > 0 && n % route.gold === 0)
        this.path.push({ x: x + (x < 0.5 ? 0.13 : -0.13), row: n + 0.44, r: 13, gold: true });
    }
    const dir =
      Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
    const next = this.path.find((p) => p.main && !p.hit && p.row + 0.16 > travel - 1.45);
    const vertical = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'));
    if (dir || vertical) {
      this.aimed = null;
      this.target = this.x + dir * 0.155;
      this.targetY = this.y + vertical * 0.16;
      this.lastMove = t;
    } else if (this.aimed) {
      this.target = this.aimed.x;
      this.targetY = this.dropY(d, this.aimed) / h;
      this.lastMove = t;
      if (this.targetY < 0.025) this.aimed = null;
    } else if (d.held && !d.keyboard) this.aim(d);
    else if (next && t - this.lastMove > 3.3) {
      this.target = next.x;
      this.targetY = 0.42;
    }
    this.target = Road.clamp(this.target, 0.05, 0.95);
    this.targetY = Road.clamp(this.targetY, 0.11, 0.915);
    // Closed-form spring so a finger flick feels the same at 30 or 120 Hz.
    const oldX = this.x * w,
      oldY = this.y * h;
    const spring = this.aimed ? 23 : t - this.lastMove > 3.3 ? 6.5 : 16;
    const damp = Math.exp(-spring * dt);
    const advance = (position, velocity, target) => {
      const error = position - target,
        acc = velocity + spring * error;
      return [target + (error + acc * dt) * damp, (velocity - acc * dt * spring) * damp];
    };
    [this.x, this.velocity] = advance(this.x, this.velocity, this.target);
    [this.y, this.vy] = advance(this.y, this.vy, this.targetY);
    const center = this.y * h;
    this.mag = Math.max(0, this.mag - dt);
    this.radius += (25 + this.mass * 2.8 - this.radius) * (1 - Math.exp(-dt * 6));
    const x = this.x * w,
      r = this.radius * s;
    const speed = 1.24 * step;
    c.fillStyle = '#0c23344a';
    c.fillRect(0, 0, w, h);
    this.garden(d, x, center, r);
    if (!this.trail.length || t - this.trail.at(-1).time > 0.037)
      this.trail.push({ x: this.x, y: this.y, time: t });
    this.trail = this.trail.filter((p) => t - p.time < 2.7);
    c.save();
    c.lineCap = 'round';
    for (let i = 1; i < this.trail.length; i++) {
      const p = this.trail[i - 1],
        q = this.trail[i];
      const age = (t - p.time) / 2.7;
      c.beginPath();
      c.moveTo(p.x * w, p.y * h - (t - p.time) * speed);
      c.lineTo(q.x * w, q.y * h - (t - q.time) * speed);
      c.lineWidth = (1 - age) * r * 0.94 + 0.1;
      c.strokeStyle = 'rgba(204,237,255,' + 0.083 * (1 - age) + ')';
      c.stroke();
    }
    c.restore();
    for (const p of this.path) {
      if (p.hit) continue;
      const py = this.dropY(d, p);
      if (py > h + 25) continue;
      if (this.mag > 0 && Math.abs(py - center) < step && Math.abs(p.x - this.x) < 0.22)
        p.x += (this.x - p.x) * (1 - Math.exp(-dt * 8));
      const px = p.x * w;
      // Test the whole path in the drop's frame of reference. A quick
      // sideways flick on a wide screen can cross a bead in a single frame.
      const contact = Road.closest(px, py, oldX, oldY - speed * dt, x - oldX, center - oldY + speed * dt);
      if (contact.distance < r + (p.r + 6) * s) {
        if (p === this.aimed) this.aimed = null;
        p.hit = true;
        this.plant(d, px, p.gold);
        this.pulse = t;
        this.mass += p.gold ? 3 : 1;
        d.audio.note(p.gold ? 5 : 1 + (this.mass % 4), 0.76, this.x);
        d.sparks.burst(x, center, p.gold ? 15 : 6, p.gold ? '#ffe58b' : '#dcfffa');
        if (this.mass >= 8) {
          this.mass -= 8;
          this.mag = 4;
          d.audio.note(4, 0.55, this.x, 0.21);
          d.audio.note(5, 0.35, this.x, 0.44);
          for (let j = -3; j <= 3; j++)
            this.splashes.push({
              x: this.x,
              y: this.y,
              v: j * 0.1,
              u: -0.31 + 0.07 * Math.abs(j),
              r: 5 + Math.random() * 6,
            });
        }
        continue;
      }
      if (p === this.aimed) {
        c.save();
        c.strokeStyle = '#fff5bd';
        c.lineWidth = 1.8;
        c.beginPath();
        c.arc(px, py, (p.r + 9) * s, 0, Road.tau);
        c.stroke();
        c.restore();
      }
      if (p.gold) Road.glow(c, px, py, 38 * s, '#ffc550', 0.85);
      if (!p.gold) Road.glow(c, px, py, p.r * s * 1.72, '#89e8ff', 0.4);
      Road.drop(c, px, py, (p.r + 1.6) * s, p.gold);
    }
    this.path = this.path.filter((p) => p.row > travel - 9);
    for (const p of this.splashes) {
      p.u += dt * 0.61;
      p.y += p.u * dt;
      p.x += p.v * dt;
      Road.drop(c, p.x * w, p.y * h, p.r * s, false, 1 + p.u * 0.32);
    }
    this.splashes = this.splashes.filter((p) => p.y < 1.1);
    if (this.mag > 0) {
      c.save();
      c.globalAlpha = Math.min(this.mag, 0.8);
      Road.glow(c, x, center, r * 2.4, '#8af5ec', 0.55);
      for (let j = 0; j < 8; j++) {
        const a = (j * Road.tau) / 8 + (d.reduced ? 0 : t);
        Road.star(c, x + (r + 14) * Math.cos(a), center + (r + 14) * Math.sin(a), 5 * s, '#b5ffed');
      }
      c.restore();
    }
    Road.glow(c, x, center, r * 1.7, '#8fe4f7', 0.64);
    const age = t - this.pulse;
    const wobble = d.reduced ? 0 : Math.sin(23 * age) * 0.23 * Math.exp(-age * 4);
    const stretch = d.reduced
      ? 1
      : 1.08 +
        wobble +
        Math.min(0.18, Math.abs(this.vy) * 0.11) -
        Math.min(0.21, Math.abs(this.velocity) * 0.13);
    Road.drop(c, x, center, r / Math.sqrt(stretch), false, stretch, d.canvas);
    // Eight pearls fill around the edge before the drop turns magnetic.
    if (this.mag <= 0) {
      for (let j = 0; j < 8; j++) {
        const a = (j / 8 - 0.25) * Road.tau;
        const u = x + (r / Math.sqrt(stretch) + 7 * s) * Math.cos(a);
        const v = center + (r * stretch + 7 * s) * Math.sin(a);
        Road.disc(c, u, v, 3.3 * s, '#103144a6');
        Road.disc(c, u, v, (j < this.mass ? 2.85 : 1.7) * s, j < this.mass ? '#ffed98' : '#d4faff88');
      }
    }
  }
}
