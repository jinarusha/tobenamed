'use strict';

// A finger can leave a whole drawing on the cold pane. Mist grows back over
// time. The clear lens catches the light even when the player is just watching.
class LensDaydream {
  static title = 'Rain Lens';
  static instrument = 'bells';
  static hint = 'Draw a loop and lift. Tap to blow or pop a bubble.';
  static tip = 'Bring your finger back to the little star. Lift when the outline glows.';
  static get routes() {
    return RIDES.map((r, i) => ({
      ...r,
      art: ['dusk', 'underpass', 'coast', 'rain', 'rain'][i],
      tile: i === 0 ? 1 : r.tile,
      night: i !== 2,
      fireflies: i === 3,
      sea: i === 2,
      weather: 'rain',
      pan: i === 0 ? 0.72 : 0.52,
    }));
  }
  changeView(d) {
    const slow = d.route.bpm / d.audio.tempo;
    this.track = new Road.Lights(
      d.route.lamps.map((l) => ({ at: l.time * slow })),
      d.route.duration * slow,
      this.track,
      d.elapsed,
    );
  }
  constructor(d) {
    this.x = 0.52;
    this.y = 0.48;
    this.last = -10;
    this.notes = 0;
    this.mist = document.createElement('canvas');
    this.streaks = [];
    this.bubbles = [];
    this.changeView(d);
  }
  readyToLeave(d) {
    return d.elapsed - this.last > 6;
  }
  press(d) {
    if (d.keyboard) {
      d.x = this.x * d.w;
      d.y = this.y * d.h;
    }
    this.stroke = null;
    this.tapping = true;
    // Delay a pop until release. A stroke can start on a drifting bubble.
    this.target = this.bubbles.findLast((b) => {
      const p = this.position(d, b);
      return (
        Math.hypot(
          (d.x - p.x) / Math.max(27, b.w * d.w * 0.56),
          (d.y - p.y) / Math.max(27, b.h * d.h * 0.56),
        ) <= 1
      );
    });
    this.move(d);
    if (!this.target) d.audio.note(2, 0.48, this.x);
  }
  loop(d, line) {
    if (!line || line.length < 4) return;
    let left = 1,
      right = 0,
      top = 1,
      bottom = 0,
      area = 0;
    for (let i = 0; i < line.length; i++) {
      const p = line[i],
        q = line[(i + 1) % line.length];
      left = Math.min(left, p.x);
      right = Math.max(right, p.x);
      top = Math.min(top, p.y);
      bottom = Math.max(bottom, p.y);
      area += p.x * q.y - q.x * p.y;
    }
    const w = right - left,
      h = bottom - top;
    const span = Math.min(w * d.w, h * d.h);
    // A line traced straight back over itself has no enclosed area.
    if (span < 23 * d.s || Math.abs(area) < w * h * 0.4) return;
    const gap = Math.hypot((line[0].x - line.at(-1).x) * d.w, (line[0].y - line.at(-1).y) * d.h);
    const closed = gap <= Math.max(d.touch ? 34 : 0, 32 * d.s, Math.min(65 * d.s, span * 0.42));
    return { x: (left + right) / 2, y: (top + bottom) / 2, w, h, closed };
  }
  resize(sx, sy) {
    // Bubble outlines use fractions of each axis. Keep their proportions
    // through a turn of the phone, even for hand-drawn shapes.
    for (const b of this.bubbles) {
      const scale = Math.min(1, (0.95 * sx) / b.w, (0.95 * sy) / b.h),
        x = scale / sx,
        y = scale / sy;
      b.w *= x;
      b.h *= y;
      for (const p of b.outline) {
        p[0] *= x;
        p[1] *= y;
      }
    }
  }
  cancel() {
    this.stroke = null;
    this.target = null;
    this.tapping = false;
  }
  release(d) {
    const line = this.stroke,
      target = this.target,
      tap = this.tapping;
    this.cancel();
    if (!line) return;
    if (tap) {
      if (target) {
        this.streaks = this.streaks.filter((s) => s !== line);
        this.pop(d, target);
        return;
      }
      const r = Math.max(22, 29 * d.s),
        w = (2 * r) / d.w,
        h = (2 * r) / d.h;
      const outline = Array.from({ length: 24 }, (_, i) => [
        (Math.cos((i * Road.tau) / 24) * w) / 2,
        (Math.sin((i * Road.tau) / 24) * h) / 2,
      ]);
      this.float(d, { x: this.x, y: this.y, w, h, outline });
      return;
    }
    const shape = this.loop(d, line);
    if (!shape?.closed) return;
    const { x, y, w, h } = shape;
    const outline = line
      .filter((_, i) => i % Math.ceil(line.length / 140) === 0)
      .map((p) => [p.x - x, p.y - y]);
    this.float(d, { x, y, w, h, outline });
  }
  float(d, shape) {
    this.bubbles.push({ ...shape, at: d.elapsed });
    if (this.bubbles.length > 9) this.bubbles.shift();
    this.last = d.elapsed;
    d.audio.note(3, 0.74, shape.x, 0.06);
    d.audio.note(5, 0.48, shape.x, 0.32);
    d.sparks.burst(shape.x * d.w, shape.y * d.h, 7, '#c8fff9');
  }
  guide(d) {
    const line = this.stroke;
    const shape = this.loop(d, line);
    if (!shape) return;
    const { ctx: c, w, h, s } = d;
    const x = line[0].x * w,
      y = line[0].y * h;
    c.save();
    c.lineWidth = 2 * s;
    c.strokeStyle = shape.closed ? '#fffbd5' : '#fffadfac';
    c.shadowColor = '#184665';
    c.shadowBlur = 6;
    if (shape.closed) {
      c.shadowColor = '#7ffcff';
      c.shadowBlur = 12;
      c.beginPath();
      for (const p of line) c.lineTo(p.x * w, p.y * h);
      c.closePath();
      c.stroke();
    } else {
      c.setLineDash([3 * s, 5 * s]);
      c.beginPath();
      c.arc(x, y, 15 * s, 0, Road.tau);
      c.stroke();
    }
    Road.glow(c, x, y, 32 * s, shape.closed ? '#ffef92' : '#b6faff', 0.84);
    Road.star(c, x, y, (shape.closed ? 14 : 8) * s);
    c.restore();
  }
  position(d, b) {
    const age = d.elapsed - b.at;
    const drift = d.reduced ? 0 : 0.078 * Math.sin(age * 0.9) * Math.min(age, 1);
    const margin = b.w * 0.5 + 0.01;
    return {
      x: d.w * Road.clamp(b.x + (b.x > 0.5 ? -drift : drift), margin, 1 - margin),
      y: d.h * (b.y - (d.reduced ? 0 : 0.066 * age)),
      age,
    };
  }
  pop(d, b) {
    const p = this.position(d, b);
    this.bubbles = this.bubbles.filter((other) => other !== b);
    d.sparks.burst(p.x, p.y, 18, '#fff0c6');
    d.audio.note(4, 0.82, b.x);
    d.audio.note(2, 0.52, b.x, 0.145);
  }
  drift(d) {
    const { ctx: c, w, h, s } = d;
    this.bubbles = this.bubbles.filter((b) => d.elapsed - b.at < 10);
    for (const b of this.bubbles) {
      const { x, y, age } = this.position(d, b);
      const rw = b.w * w * 0.5,
        rh = b.h * h * 0.5;
      c.save();
      c.globalAlpha = Math.min(1, 0.32 + age * 3, 10 - age);
      c.translate(x, y);
      if (!d.reduced) {
        c.rotate(0.084 * Math.sin(age * 1.8));
        const squash = 1 + 0.032 * Math.sin(age * 4);
        c.scale(squash, 1 / squash);
      }
      const path = new Path2D();
      const pts = b.outline;
      const last = pts.at(-1);
      path.moveTo(((pts[0][0] + last[0]) * w) / 2, ((pts[0][1] + last[1]) * h) / 2);
      pts.forEach(([u, v], i) => {
        const [a, o] = pts[(i + 1) % pts.length];
        path.quadraticCurveTo(u * w, v * h, ((u + a) * w) / 2, ((v + o) * h) / 2);
      });
      path.closePath();
      const hue = c.createLinearGradient(-rw, -rh, rw, rh);
      ['#ffffc4', '#9cfff9', '#ffc9ef', '#eedbfe', '#95fbeb', '#ffdfa4'].forEach((color, i) =>
        hue.addColorStop(i / 5, color),
      );
      c.fillStyle = hue;
      c.save();
      c.globalAlpha *= 0.14;
      c.fill(path);
      c.restore();
      c.shadowColor = '#6cfafe';
      c.shadowBlur = 12;
      c.strokeStyle = hue;
      c.lineWidth = 3.6 * s;
      c.stroke(path);
      c.lineWidth = s;
      c.strokeStyle = '#fff';
      c.stroke(path);
      c.clip(path);
      c.scale(rw, rh);
      c.shadowBlur = 0;
      const sheen = c.createRadialGradient(0.09, 0.04, 0.2, 0, 0, 1);
      sheen.addColorStop(0, '#91d9fa00');
      sheen.addColorStop(0.73, '#86bcfb21');
      sheen.addColorStop(1, '#fffefe88');
      c.fillStyle = sheen;
      c.fillRect(-1, -1, 2, 2);
      c.fillStyle = '#fffeeebf';
      c.beginPath();
      c.ellipse(-0.47, -0.56, 0.24, 0.08, -0.68, 0, Road.tau);
      c.fill();
      Road.disc(c, -0.22, -0.76, 0.055, '#fffefa');
      Road.star(c, 0.54, 0.43, 0.135, '#ffffcd');
      c.restore();
    }
  }
  move(d) {
    this.x = Road.clamp(d.x / d.w, 0.04, 0.96);
    this.y = Road.clamp(d.y / d.h, 0.05, 0.95);
    this.last = d.elapsed;
    if (!this.stroke) {
      this.stroke = [];
      this.streaks.push(this.stroke);
      if (this.streaks.length > 75) this.streaks.shift();
    }
    const start = this.stroke[0];
    if (start && Math.hypot((start.x - this.x) * d.w, (start.y - this.y) * d.h) > 8) this.tapping = false;
    const p = this.stroke.at(-1);
    if (!p || Math.hypot((p.x - this.x) * d.w, (p.y - this.y) * d.h) > 2) {
      this.stroke.push({ x: this.x, y: this.y, t: this.last });
      // Thin out older points on long drawings without moving the start
      // star. Keep the same array so the mist and loop use the same path.
      if (this.stroke.length > 800) {
        const line = this.stroke;
        line.splice(0, 600, ...line.slice(0, 600).filter((_, i) => i % 2 === 0));
      }
    }
  }
  fog(d) {
    const { w, h, ctx: c, s, elapsed: t } = d;
    const m = this.mist,
      k = Math.min(1, 900 / w);
    if (m.width !== Math.round(w * k) || m.height !== Math.round(h * k)) {
      m.width = Math.round(w * k);
      m.height = Math.round(h * k);
    }
    const ctx = m.getContext('2d');
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w * 0.24, h);
    g.addColorStop(0, '#c9edff56');
    g.addColorStop(0.45, '#bfd9e42f');
    g.addColorStop(1, '#b4d9dba1');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = Math.max(15, 30 * s);
    this.streaks = this.streaks.filter(
      (line) => line.length && (line === this.stroke || t - line.at(-1).t < 22),
    );
    for (const line of this.streaks) {
      ctx.globalAlpha = line === this.stroke ? 1 : Road.clamp((22 - t + line.at(-1).t) / 9, 0, 1);
      ctx.beginPath();
      ctx.moveTo(line[0].x * w, line[0].y * h);
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1],
          b = line[i];
        ctx.quadraticCurveTo(a.x * w, a.y * h, (a.x + b.x) * w * 0.5, (a.y + b.y) * h * 0.5);
      }
      ctx.lineTo(line.at(-1).x * w, line.at(-1).y * h);
      ctx.stroke();
      Road.disc(ctx, line[0].x * w, line[0].y * h, ctx.lineWidth / 2, '#fff');
    }
    ctx.globalAlpha = 1;
    Road.disc(ctx, this.x * w, this.y * h, 46 * s, '#fff');
    c.drawImage(m, 0, 0, w, h);
  }
  draw(d, dt) {
    const { ctx: c, w, h, s, elapsed: t, keys } = d;
    const dx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    const dy = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'));
    if (dx || dy) {
      d.x = this.x * w + dx * dt * 285 * s;
      d.y = this.y * h + dy * dt * 285 * s;
      this.move(d);
    } else if (!d.held) {
      if (this.stroke && t - this.last > 0.38) this.release(d);
      if (t - this.last > 2.8) {
        const ease = 1 - Math.exp(-dt * 1.4);
        this.x += (0.52 - this.x) * ease;
        this.y += (0.48 - this.y) * ease;
      }
    }
    const x = this.x * w,
      y = this.y * h,
      speed = Math.max(134, w * 0.235);
    for (const l of this.track.visible(t)) {
      const px = 0.52 * w + (l.at - t) * speed;
      if (px < -80 || px > w + 90) continue;
      const caught = Math.hypot(px - x, 0.48 * h - y) < 40 * s;
      if (caught && !l.on) {
        l.on = true;
        this.pulse = t;
        this.notes++;
        const playing = t - this.last < 3;
        d.audio.note(1 + (this.notes % 4), playing ? 0.89 : 0.41, this.x);
        if (this.notes % 3 === 0) {
          d.audio.note(3, 0.4, this.x, 0.21);
          d.audio.note(5, 0.32, this.x, 0.47);
          d.sparks.burst(x, y, 9, '#fff2ba');
        }
      }
      Road.lamp(c, px, h * 0.48, h, s, caught);
      Road.glow(c, px, h * 0.93, 49 * s, '#ffcb8e', 0.46);
    }
    this.fog(d);
    this.drift(d);
    this.guide(d);
    const light = Math.max(0, 1 - (t - (this.pulse ?? -4)) / 0.65);
    if (light) Road.glow(c, x, y, 95 * s, '#ffe8a3', light * 0.85);
    const r = (33 + light * 7) * s;
    Road.drop(c, x, y, r, light > 0.4, 1, d.canvas);
    for (let i = this.notes % 3; i < 3; i++) {
      const angle = (i * Road.tau) / 3 - 0.96;
      Road.drop(c, x + Math.cos(angle) * (r + 17 * s), y + Math.sin(angle) * (r + 17 * s), 6 * s);
    }
  }
}
