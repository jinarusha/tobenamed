'use strict';

class BeatDaydream {
  static title = 'Backseat Beat';
  static instrument = 'bells';
  static polyphonic = true;
  static colors = ['#ff947c', '#ffb94d', '#f6e881', '#92ebc0', '#91d4ff', '#dfb6ff'];
  static hint = 'Tap the bells or slide from one to the next.';
  static tip = 'Touch two bells together for a chord. Listen for your tune to echo back.';
  static get routes() {
    return [0, 3, 4, 5, 1, 6, 2].map((theme) => {
      const route = BeatCore.routes[theme];
      return {
        ...route,
        theme,
        art: theme < 3 ? 'drive' : 'highway',
        tile: route.tile ?? theme + 1,
        night: theme === 2 || theme === 6,
        sea: theme === 1 || theme === 6,
        birds: theme !== 2 && theme !== 6,
      };
    });
  }
  changeView(d) {
    this.beat = 60 / d.audio.tempo;
    const pattern = BeatCore.course(739, false, d.route.theme);
    const slow = d.route.bpm / d.audio.tempo;
    this.track = new Road.Lights(
      pattern.map((l) => ({ at: l.at * slow - 2 * this.beat })),
      pattern.at(-1).at * slow,
      this.track,
      d.elapsed,
    );
  }
  constructor(d) {
    this.taps = [];
    this.phrase = 0;
    this.sweep = [];
    this.rang = Array(6).fill(-10);
    this.changeView(d);
  }
  bellY(i) {
    return 0.82 - 0.12 * i;
  }
  // A row along the sill gives six full-size touch zones on a short phone.
  across(d) {
    return d.w >= 460 && d.w > d.h * 1.85;
  }
  pitch(d, x = d.x, y = d.y) {
    return this.across(d) ? (x / d.w - 0.125) / 0.15 : (this.bellY(0) - y / d.h) / 0.12;
  }
  chord(d, x, y) {
    const note = Road.clamp(Math.round(this.pitch(d, x, y)), 0, 5);
    if (d.elapsed - this.rang[note] > 0.07) this.ring(d, note, x / d.w, y / d.h, true);
  }
  press(d) {
    this.sweep.length = 0;
    if (d.keyboard) {
      this.ring(d, this.phrase++ % 6);
      return;
    }
    this.lastPitch = Road.clamp(Math.round(this.pitch(d)), 0, 5);
    this.lastX = d.x / d.w;
    this.ring(d, this.lastPitch, this.lastX, d.y / d.h);
  }
  key(d, k) {
    if (!/^Digit[1-6]$/.test(k)) return false;
    this.sweep.length = 0;
    this.ring(d, Number(k.at(-1)) - 1);
    return true;
  }
  move(d) {
    const note = this.pitch(d);
    const next = Road.clamp(Math.round(note), 0, 5);
    // Leave a little overlap at each boundary to avoid chatter. A single
    // fast swipe can cross several pitches between two pointer events.
    if (next === this.lastPitch || Math.abs(note - this.lastPitch) < 0.565) return;
    const delta = next - this.lastPitch;
    for (let i = 1; i <= Math.abs(delta); i++) {
      const pitch = this.lastPitch + i * Math.sign(delta);
      const u = this.lastX + ((d.x / d.w - this.lastX) * i) / Math.abs(delta);
      this.sweep.push({ pitch, u, v: pitch === next || this.across(d) ? d.y / d.h : this.bellY(pitch) });
    }
    // Stay close to the finger even if it zigzags faster than we can play.
    if (this.sweep.length > 6) this.sweep.splice(0, this.sweep.length - 6);
    this.lastPitch = next;
    this.lastX = d.x / d.w;
  }
  ring(d, pitch, u = 0.17 + 0.13 * pitch, v = this.bellY(pitch), chord = false) {
    const { w, h, elapsed: t } = d;
    // Leave the last note visible when the finger is right over a bell.
    if (this.across(d)) v = Math.min(v, 1 - 76 / h);
    else u = Math.min(u, 1 - Math.max(62, 67 * d.s) / w);
    const near = this.track.visible(t).find((l) => !l.on && Math.abs(t - l.at) < 0.5 * this.beat);
    this.touched = t;
    this.rang[pitch] = t;
    d.audio.note(pitch, chord ? 0.65 : 0.94, u);
    if (near) {
      near.on = true;
      d.sparks.burst(w * 0.43, h * 0.56, 10, BeatDaydream.colors[pitch]);
      d.audio.note((pitch + 2) % 6, 0.4, 0.7, 0.18);
    }
    // One phrase. Two quieter replies, snapped to the nearest eighth note.
    const eighth = this.beat * 0.5;
    const snapped = d.viewStart + Math.round((t - d.viewStart) / eighth) * eighth + this.beat * 4;
    // Keep a quick run of notes distinct even if they share an eighth note.
    const prev = this.taps.at(-1);
    const together = chord && prev && t - prev.at < 0.12;
    const echo = together ? prev.echo : prev?.left === 2 ? Math.max(snapped, prev.echo + 0.085) : snapped;
    this.taps.push({
      pitch,
      x: u,
      y: v,
      at: t,
      lit: t,
      echo,
      left: 2,
    });
    if (this.taps.length > 32) this.taps.shift();
  }
  bead(c, x, y, r, tap, age) {
    const color = BeatDaydream.colors[tap.pitch];
    c.save();
    c.translate(x, y);
    c.shadowColor = '#43283ba0';
    c.shadowBlur = 6;
    c.lineWidth = r * 0.14;
    c.lineCap = 'round';
    c.strokeStyle = '#fff5d2';
    if (age < 0.84) {
      c.save();
      c.globalAlpha *= 0.88 * (1 - age / 0.84);
      c.beginPath();
      c.arc(0, 0, r * (1.2 + age * 3.1), 0, Road.tau);
      c.stroke();
      c.restore();
    }
    Road.glow(c, 0, 0, r * 3, color, 0.89);
    c.rotate(-0.21);
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(0, 0, r * 0.94, r * 0.72, -0.22, 0, Road.tau);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(r * 0.86, -r * 0.3);
    c.lineTo(r * 0.86, -r * 2.45);
    c.quadraticCurveTo(r * 2, -r * 1.8, r * 1.65, -r * 0.96);
    c.stroke();
    Road.disc(c, -r * 0.3, -r * 0.19, r * 0.2, '#fffae8');
    c.restore();
  }
  // Six little enamel buttons hanging on a cord at the edge of the glass.
  bells(d) {
    const { ctx: c, w, h, s, elapsed: t } = d;
    const row = this.across(d);
    const r = row ? Math.min(21, h * 0.08) : Math.min(Math.max(17, 19 * s), h * 0.048);
    const x = w - Math.max(20, r * 1.96);
    c.save();
    c.lineWidth = 1.8;
    c.shadowColor = '#28223c9c';
    c.shadowBlur = 4;
    c.strokeStyle = '#ffefc5c9';
    c.beginPath();
    const baseline = h - r - 18;
    if (row) {
      c.moveTo(0, baseline);
      c.lineTo(w, baseline);
    } else {
      c.moveTo(x, 0);
      c.lineTo(x, h * this.bellY(0));
    }
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold ' + Math.round(r * 1.06) + 'px Georgia,serif';
    this.rang.forEach((at, i) => {
      const lit = Math.max(0, 1 - (t - at) / 0.6);
      const y = row ? baseline : h * this.bellY(i);
      const color = BeatDaydream.colors[i];
      c.save();
      c.translate(row ? w * (0.125 + i * 0.15) : x, y);
      if (lit) Road.glow(c, 0, 0, r * 3, color, lit);
      const radius = r * (1 + (d.reduced ? 0 : lit * 0.22));
      Road.disc(c, 0, 1, radius + 2, '#31253ec2');
      c.shadowBlur = 0;
      Road.disc(c, 0, 0, radius + 1, '#fff5d9');
      Road.disc(c, 0, 0, radius - 1, color);
      Road.disc(c, -radius * 0.43, -radius * 0.54, radius * 0.14, '#ffffffbc');
      c.fillStyle = '#352a40';
      c.fillText(i + 1, 0, 0.4);
      c.restore();
    });
    c.restore();
  }
  draw(d, dt) {
    const { ctx: c, w, h, s, elapsed: t, reduced } = d;
    const x = w * 0.43,
      y = h * 0.56;
    const speed = Road.clamp(w * 0.27, 115, 246) / this.beat;
    const pulse = reduced ? 0 : 0.5 + Math.cos(((d.viewTime ?? t) * Road.tau) / this.beat) * 0.5;
    let warm = 0;
    for (const light of this.track.visible(t)) {
      const px = x + (light.at - t) * speed;
      if (px < -100 || px > w + 100) continue;
      const amount = Math.max(0, 1 - Math.abs(light.at - t) / 0.5);
      warm = Math.max(warm, amount);
      Road.lamp(c, px, y, h, s, amount > 0.35 || light.on);
      if (light.on) Road.star(c, px, y, 14 * s);
    }
    Road.rail(c, w, h, reduced ? 0 : t, s);
    if (dt && this.sweep.length && t - this.touched >= 0.074) {
      const { pitch, u, v } = this.sweep.shift();
      this.ring(d, pitch, u, v);
    }
    let prev;
    for (const tap of this.taps) {
      if (t >= tap.echo && tap.left) {
        d.audio.note(tap.pitch, tap.left === 2 ? 0.59 : 0.32, tap.x);
        tap.lit = t;
        this.rang[tap.pitch] = t;
        tap.echo += 4 * this.beat;
        tap.left--;
        d.sparks.burst(tap.x * w, tap.y * h, 5);
      }
      const age = (t - tap.at) / this.beat;
      if (age > 10) continue;
      const tx = tap.x * w,
        ty = tap.y * h;
      c.save();
      c.globalAlpha = Road.clamp((10 - age) / 3, 0, 1);
      const ageLit = t - tap.lit;
      if (prev && tap.at - prev.at < this.beat * 3) {
        const thread = c.createLinearGradient(prev.x * w, prev.y * h, tx, ty);
        thread.addColorStop(0, BeatDaydream.colors[prev.pitch]);
        thread.addColorStop(1, BeatDaydream.colors[tap.pitch]);
        c.strokeStyle = thread;
        c.save();
        c.shadowColor = '#743429';
        c.shadowBlur = 4;
        c.lineWidth = 2.5 * s;
        c.beginPath();
        c.moveTo(prev.x * w, prev.y * h);
        c.quadraticCurveTo((prev.x * w + tx) / 2, Math.max(prev.y * h, ty) + h * 0.045, tx, ty);
        c.stroke();
        c.restore();
      }
      this.bead(
        c,
        tx,
        ty,
        (10 + (reduced ? 0 : Math.max(0, 1 - ageLit * 2.3) * 5)) * s,
        tap,
        reduced ? 1 : ageLit,
      );
      c.restore();
      prev = tap;
    }
    // A little sun sticker on the inside of the glass.
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.strokeStyle = '#fff2c1';
    c.lineCap = 'round';
    c.shadowColor = '#6c4b2e99';
    c.shadowBlur = 5;
    Road.glow(c, 0, 0, 43 + warm * 45, '#ffbe53', 0.6 + warm * 0.4);
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, 32 + pulse * 2, 0, Road.tau);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      c.beginPath();
      c.moveTo(40, 0);
      c.lineTo(47 + pulse * 4, 0);
      c.stroke();
    }
    c.restore();
    this.bells(d);
  }
}
