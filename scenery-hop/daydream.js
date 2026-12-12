'use strict';

class HopDaydream {
  static title = 'Scenery Hop';
  static hint = 'Tap to hop. Hold and slide up or down to glide.';
  static tip = 'Let go to land on the gold ring. Gather lights to bring little birds along.';
  static get routes() {
    return SceneryHop.routes.map((r, i) => ({
      ...r,
      art: i ? 'seasons' : 'drive',
      tile: r.tile ?? 0,
      birds: true,
      sea: i === 2,
      weather: ['sun', 'pink', 'sea', 'maple', 'snow'][i],
    }));
  }
  constructor(d) {
    this.artist = new HopArtist(d.ctx, d.reduced);
    this.step = 0;
    this.camera = 0;
    this.next = 2.8;
    this.height = 0;
    this.friends = 0;
    this.caught = [];
    this.perches = {};
    this.phase = d.route.number;
  }
  readyToLeave() {
    return !this.glide && !this.queued && !(this.flying && this.manual);
  }
  jump(d, manual) {
    this.lead = Math.max(0, this.camera - this.step);
    this.jumped = d.elapsed;
    this.manual = manual;
    this.flying = true;
    this.duration = manual ? 0.86 : 1.1;
    this.height = 0;
    if (manual) d.audio.note(this.step % 4, 0.72, 0.36);
  }
  press(d) {
    this.startY = d.y / d.h;
    if (this.flying) this.queued = true;
    else this.jump(d, true);
  }
  release(d) {
    // Lock in the marked roof on finger-up. A quick second tap can then
    // queue the next hop, even if it comes in before the next frame.
    const g = this.glide;
    if (g && !g.landing) {
      g.landing = { start: d.elapsed, from: g.at, y: g.y, to: this.landingAt(g.at) };
      this.queued = false;
    }
  }
  perch(d, n) {
    // Keep every visible perch in place. New ones enter with the next view.
    const type = (this.perches[n] ??= n === 0 ? 'fence' : d.route.order[(n - 1) % d.route.order.length]);
    return { type, ...SceneryHop.TYPES[type] };
  }
  // Birds tuck in behind the seed as it crosses the high trail of lights.
  bird(c, x, y, s, phase, color) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.rotate(0.12 * Math.sin(phase));
    const wing = Math.sin(phase);
    this.artist.path(
      [
        [-7, 1],
        [-24, -6],
        [-21, 2],
        [-25, 6],
        [-5, 6],
      ],
      color,
    );
    this.artist.path(
      [
        [8, -4],
        [19, -1],
        [9, 3],
      ],
      '#fbab45',
    );
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(0, 1, 13, 9, -0.11, 0, Road.tau);
    c.fill();
    c.fillStyle = '#ffeace';
    c.beginPath();
    c.ellipse(2, 4, 10, 6, -0.14, 0, Road.tau);
    c.fill();
    this.artist.path(
      [
        [1, 0],
        [-16, -5 - 15 * wing],
        [-12, 1 - 10 * wing],
        [-15, 3 - 7 * wing],
        [-6, 5],
      ],
      color,
    );
    Road.disc(c, 6, -2, 1.85, '#191f3c');
    c.restore();
  }
  // The marker and the actual landing use the same roof, even on long glides.
  landingAt(at) {
    return Math.ceil(at + 0.31);
  }
  landingGuide(d, x, y, size, riderX, riderY, landing) {
    const { ctx: c, elapsed: t, reduced } = d;
    const pulse = reduced ? 0 : Math.sin(t * 4);
    c.save();
    c.translate(x, y - 2);
    c.shadowBlur = 4;
    c.shadowColor = '#65390c';
    if (!landing) {
      c.save();
      c.setLineDash([1, 9 * size + 3]);
      c.lineCap = 'round';
      c.lineWidth = 2.6 * size;
      c.strokeStyle = '#fff8c7de';
      c.beginPath();
      c.moveTo(riderX - x, riderY - y + 6);
      c.quadraticCurveTo((riderX - x) * 0.45, riderY - y - 12 * size, 0, 0);
      c.stroke();
      c.restore();
    }
    c.scale(size, size);
    Road.glow(c, 0, -3, 43, '#ffd646', 0.8);
    c.beginPath();
    c.ellipse(0, 0, 23 + 2 * pulse, 6 + pulse, 0, 0, Road.tau);
    c.lineWidth = 3;
    c.strokeStyle = '#fff3a4';
    c.stroke();
    Road.star(c, 0, -13 + pulse * 2, 9, '#fff9b2');
    c.restore();
  }
  draw(d, dt) {
    const { ctx: c, w, h, s, elapsed: t, sparks, reduced } = d;
    const art = this.artist;
    art.time = t;
    const stride = Math.min(w * 0.33, 245 * s);
    const y = (p) => h * 0.69 + (p.y - 377) * Math.min(s, h / 580);
    // The car carries an idle rabbit along. Tapping chooses the take-off moment
    // and holding bends the path up through a second, higher row of fireflies.
    if (!this.flying && (t >= this.next || this.queued)) {
      this.jump(d, !!this.queued);
      this.queued = false;
    }
    const from = this.perch(d, this.step),
      to = this.perch(d, this.step + 1);
    const progress = this.flying ? Road.clamp((t - this.jumped) / this.duration, 0, 1) : 0;
    if (this.flying && d.held && progress < 0.6) this.height = Math.min(1, this.height + dt * 3.8);
    const size = Math.min(s * 1.19, stride / 156, h / 405);
    const lift = Math.min(
      Math.min(142 * s, h * 0.215) * (1 + this.height * 0.58),
      Math.min(y(from), y(to)) - size * 115,
    );
    let forward = this.step + progress;
    let arc = Math.sin(progress * Math.PI);
    let riderY = y(from) + (y(to) - y(from)) * progress - arc * lift;
    this.phase += (d.route.number - this.phase) * (1 - Math.exp(-dt * 0.85));
    const lane = (n) => 0.31 + 0.105 * Math.sin(n * 1.4 + this.phase);
    // A sustained jump opens the seed. Keep the glider in world coordinates
    // so even a very long hold can finish on a reachable roof.
    if (!this.glide && d.held && this.height > 0.25 && progress >= 0.52) {
      this.glide = { at: forward, y: riderY / h, offset: 0 };
      this.manual = true;
      this.queued = false;
    }
    const g = this.glide;
    if (g) {
      if (!d.held) this.release(d);
      if (g.landing) {
        const land = g.landing;
        const u = Road.clamp((t - land.start) / 0.78, 0, 1);
        forward = land.from + (land.to - land.from) * u;
        riderY =
          land.y * h + (y(this.perch(d, land.to)) - land.y * h) * u * u - 19 * s * Math.sin(u * Math.PI);
        arc = 1 - u;
      } else {
        g.at += dt * (reduced ? 0.68 : 1.08);
        const nudge = Number(d.keys.has('ArrowDown')) - Number(d.keys.has('ArrowUp'));
        if (d.keyboard) g.offset = Road.clamp(g.offset + dt * nudge * 0.5, -0.23, 0.22);
        else {
          // Let a thumb reach the whole trail without crossing a tall screen.
          g.offset = ((d.y - this.startY * h) * 0.87) / Math.min(h, 420);
        }
        const dest = Road.clamp(
          lane(g.at + 0.26) + 0.056 + g.offset,
          Math.min(0.39, (size * 136) / h + 0.02),
          0.55,
        );
        g.y += (dest - g.y) * (1 - Math.exp(-dt * 5));
        forward = g.at;
        riderY = h * g.y;
        arc = 1;
      }
    }
    const goal =
      forward +
      (g?.landing
        ? 0
        : g
          ? -0.09
          : this.flying
            ? this.lead * (1 - progress)
            : Math.min(0.27, Math.max(0, 2.5 - (this.next - t)) * 0.107));
    this.camera += (goal - this.camera) * (1 - Math.exp(-dt * (g ? 4.8 : 3.45)));
    const x = (n) => w * 0.33 + (n - this.camera) * stride;
    const riderX = x(forward);
    const first = Math.floor(forward);
    for (const i in this.perches) if (i < first - 5) delete this.perches[i];
    this.caught = this.caught.filter((n) => n > first - 1);
    for (let i = Math.max(0, first - 4); i <= first + Math.ceil(w / stride) + 1; i++) {
      const p = this.perch(d, i);
      c.save();
      c.shadowColor = '#35292150';
      c.shadowBlur = 7;
      art.platform(p, x(i), y(p), size, i === this.step && !this.flying);
      c.restore();
      // The low trail follows rooftops. The high trail follows the breeze.
      if (i <= first - 1 || i === 0) continue;
      const points = g ? [i - 0.66, i - 0.32, i] : [i - 0.5];
      for (const n of points) {
        if (this.caught.includes(n) || n < forward - 0.55) continue;
        const fx = x(n);
        const fy =
          (g
            ? Math.max(size * 104, h * lane(n))
            : (y(p) + y(this.perch(d, i - 1))) / 2 -
              Math.min(142 * s, h * 0.215) * (i % 3 === 0 ? 1.48 : 1)) +
          (reduced ? 0 : Math.sin(t * 2 + i) * 5);
        if (
          this.flying &&
          Math.abs(n - forward) < 0.22 &&
          Math.hypot(riderX - fx, riderY - 26 * size - fy) < (g ? 46 : 58) * s
        ) {
          this.caught.push(n);
          sparks.burst(fx, fy, g ? 6 : 11);
          if (this.manual) this.friends = Math.min(3, this.friends + 0.25);
          d.audio.note((Math.round(n * 3) % 5) + 1, this.manual ? 0.65 : 0.31, fx / w);
          continue;
        }
        const big = !g || n === i;
        Road.glow(c, fx, fy, (big ? 27 : 14) * s, '#ffae26');
        c.save();
        c.shadowColor = '#7a461b';
        c.shadowBlur = 5;
        Road.star(c, fx, fy, (big ? 13 : 7) * s);
        c.restore();
      }
    }
    if (g && arc > 0.24) {
      const target = g.landing?.to ?? this.landingAt(g.at);
      this.landingGuide(d, x(target), y(this.perch(d, target)), size, riderX, riderY, g.landing);
    }
    if (this.flying && (g ? g.landing && arc === 0 : progress >= 1)) {
      this.flying = false;
      this.step = g ? g.landing.to : this.step + 1;
      this.glide = null;
      art.landTime = t;
      this.next = t + 2.45;
      sparks.burst(riderX, riderY, this.manual ? 12 : 5, '#fff9db');
      if (this.manual) d.audio.note(1 + (this.step % 4), 0.72, riderX / w);
    }
    if (this.friends > 0) {
      const count = Math.ceil(this.friends);
      const spacing = Math.min(size, riderX / (80 + (count - 1) * 36));
      for (let i = 0; i < count; i++) {
        const phase = reduced ? 0 : t * 6 + i * 1.9;
        this.bird(
          c,
          riderX - (56 + i * 36) * spacing,
          riderY + (-46 + Math.sin(phase * 0.27) * 14 - (i % 2) * 20) * size,
          spacing * 0.88,
          phase,
          ['#397ca2', '#ee9560', '#8d74ae'][i],
        );
      }
    }
    if (this.height > 0.25 && arc > 0.1) {
      c.save();
      c.translate(riderX, riderY - 52 * size);
      c.rotate(-0.32 + (g && !reduced ? 0.09 * Math.sin(t * 2.6) : 0));
      c.scale(size, size);
      Road.glow(c, 0, -66, 62, '#ffe891', 0.58);
      c.shadowColor = '#593118a8';
      c.shadowBlur = 3;
      c.lineWidth = 1.7;
      c.strokeStyle = '#fff5c4';
      c.beginPath();
      c.moveTo(0, 25);
      c.lineTo(0, -45);
      c.stroke();
      for (let i = -6; i <= 6; i++) {
        c.beginPath();
        c.moveTo(0, -45);
        c.lineTo(37 * Math.sin(i * 0.33), -45 - 37 * Math.cos(i * 0.33));
        c.stroke();
        Road.disc(c, 37 * Math.sin(i * 0.33), -45 - 37 * Math.cos(i * 0.33), 4, '#fff8d7');
      }
      c.restore();
    }
    c.save();
    c.shadowColor = '#19241770';
    c.shadowBlur = 6;
    art.character(
      riderX,
      riderY,
      size * 1.11,
      g && !reduced ? 0.09 * Math.sin(t * 2.6) : Math.sin(progress * Road.tau) * 0.12,
      this.flying,
    );
    c.restore();
  }
}
