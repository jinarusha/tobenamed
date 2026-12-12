'use strict';

// Shared view through the side window. Coordinates are in CSS pixels so drawing
// on the glass and aiming for a passing light work at any pixel density.
const Road = (() => {
  const tau = 2 * Math.PI;
  const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
  // Find the closest point on a swipe, including both endpoints.
  function closest(u, v, x, y, dx, dy) {
    const t = clamp(((u - x) * dx + (v - y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return { t, distance: Math.hypot(u - x - dx * t, v - y - dy * t) };
  }
  function disc(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function glow(c, x, y, r, tint = '#ffd68c', power = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, tint + 'ea');
    g.addColorStop(0.23, tint + '80');
    g.addColorStop(1, tint + '00');
    c.save();
    c.globalAlpha *= power;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.restore();
  }
  function star(c, x, y, r, color = '#fff9c8') {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        s = i % 2 ? r * 0.24 : r;
      c.lineTo(x + Math.cos(a) * s * 0.8, y + Math.sin(a) * s);
    }
    c.fill();
  }
  function lamp(c, x, y, h, s, lit = false) {
    c.save();
    c.strokeStyle = '#302d38';
    c.lineWidth = 4 * s;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x - 26 * s, h);
    c.lineTo(x - 26 * s, y + 27 * s);
    c.quadraticCurveTo(x - 25 * s, y - 6 * s, x, y - 5 * s);
    c.stroke();
    c.fillStyle = '#384047';
    c.beginPath();
    c.ellipse(x, y - 4 * s, 13 * s, 5 * s, 0, 0, tau);
    c.fill();
    c.fillStyle = '#ffecb4';
    c.beginPath();
    c.ellipse(x, y, 9 * s, 3.5 * s, 0, 0, tau);
    c.fill();
    glow(c, x, y, lit ? 89 * s : 46 * s, '#ffbc75', lit ? 0.94 : 0.65);
    glow(c, x, y, 22 * s, '#ffe799');
    disc(c, x, y, 3 * s, '#fffee2');
    c.restore();
  }
  function drop(c, x, y, r, lit = false, stretch = 1, source = null) {
    c.save();
    c.translate(x, y);
    c.scale(1, stretch);
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    if (source) {
      c.save();
      c.clip();
      c.scale(-1, -1);
      // The album can render at a different resolution from the car window.
      const d = Math.abs(c.getTransform().a);
      c.drawImage(source, (x - r * 1.5) * d, (y - r * 1.5) * d, 3 * r * d, 3 * r * d, -r, -r, 2 * r, 2 * r);
      c.restore();
    }
    const g = c.createRadialGradient(-0.25 * r, 0.32 * r, 0, 0, 0, r);
    g.addColorStop(0, lit ? '#fff5a6b0' : '#a8f4f62e');
    g.addColorStop(0.52, lit ? '#ffbf6077' : '#92e4df28');
    g.addColorStop(0.85, '#11213f88');
    g.addColorStop(1, lit ? '#fff6c4' : '#efffffbb');
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = lit ? '#fff9c4' : '#e5fff4b0';
    c.lineWidth = Math.max(0.6, r * 0.035);
    c.stroke();
    c.strokeStyle = '#ffffffeb';
    c.lineWidth = Math.max(1, r * 0.09);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(0, 0, r * 0.78, 3.65, 4.61);
    c.stroke();
    disc(c, r * 0.47, r * 0.56, r * 0.095, '#fff9e1');
    c.restore();
  }
  function rail(c, w, h, t, s) {
    const y = h * 0.91;
    c.fillStyle = '#242e3ab5';
    c.fillRect(0, y, w, 8 * s);
    c.fillStyle = '#ffeab7a6';
    c.fillRect(0, y, w, 2 * s);
    c.fillStyle = '#253243';
    for (let x = -((t * 105 * s) % (151 * s)); x < w; x += 151 * s) c.fillRect(x, y + 8 * s, 6 * s, h * 0.1);
  }
  // Two curtains of light, drawn in the sky behind the fixed star chart.
  function northernLights(c, w, h, t) {
    c.save();
    c.globalCompositeOperation = 'screen';
    const light = c.createLinearGradient(0, 0, 0, h * 0.33);
    light.addColorStop(0, '#936dff00');
    light.addColorStop(0.35, '#8063e555');
    light.addColorStop(0.74, '#51f9d4');
    light.addColorStop(0.9, '#adffe622');
    light.addColorStop(1, '#bcd3ff00');
    const strips = 240;
    for (let layer = 0; layer < 2; layer++) {
      c.save();
      c.transform(w / strips, 0, -0.23, 1, 0, 0);
      c.fillStyle = light;
      const phase = t * 0.22 + layer * 2;
      for (let i = 0; i < strips; i++) {
        const u = i / strips;
        const y =
          h * (0.106 * Math.sin(u * 7 + phase) + 0.032 * Math.cos(16 * u - phase) + layer * 0.09 - 0.128);
        c.save();
        c.translate(i, y);
        c.globalAlpha =
          Math.sin(u * Math.PI) ** 2 * (0.32 + 0.1 * Math.sin(i + phase) + 0.11 * Math.sin(i * 0.16 + phase));
        c.fillRect(0, 0, 1.2, h * 0.33);
        c.restore();
      }
      c.restore();
    }
    c.restore();
  }
  // Paint the near bank once per view. Wide gaps between clumps let the
  // landscape peek through, like looking over a hedgerow from a low seat.
  function roadside(route) {
    const bank = document.createElement('canvas');
    bank.width = 1900;
    bank.height = 108;
    const c = bank.getContext('2d');
    const random = DropCore.random(312 + route.name.charCodeAt(0));
    const dark = route.night,
      snow = route.weather === 'snow',
      autumn = route.weather === 'maple';
    const leaves = dark
      ? ['#141f33', '#243749', '#2a494d']
      : snow
        ? ['#425869', '#66839b', '#dce7e4']
        : autumn
          ? ['#73422e', '#9b602b', '#b47930']
          : ['#354e38', '#54703c', '#919348'];
    const flowers = dark
      ? ['#7990aa', '#e8d695']
      : snow
        ? ['#f0f6ff', '#b5dadf']
        : ['#f5bf53', '#ffeece', '#ed9992'];
    for (let i = 0; i < 19; i++) {
      const center = 80 + random() * (bank.width - 160),
        height = 25 + random() * 71;
      for (let j = 0; j < 30; j++) {
        const u = 2 * random() - 1,
          x = center + u * 49,
          y = bank.height - (1 - u * u) * height * (0.24 + random() * 0.76);
        const bend = 16 * random() - 12;
        c.strokeStyle = leaves[j % 3];
        c.lineWidth = random() * 4 + 1;
        c.beginPath();
        c.moveTo(x, bank.height + 3);
        c.quadraticCurveTo(x, y + 15, x + bend, y);
        c.stroke();
        c.fillStyle = leaves[(j + 1) % 3];
        c.beginPath();
        c.ellipse(x + bend, y + 6, 3, 10, bend * 0.065, 0, tau);
        c.fill();
        if (random() < 0.13) {
          disc(c, x + bend, y, 2 + random() * 3, flowers[j % flowers.length]);
          disc(c, x + bend + 1, y - 1, 1.6, '#ffdb8c');
        }
      }
    }
    return bank;
  }
  // A separate layer of weather and nearby scenery makes the eye feel the
  // difference in speed between the road, the trees and the distant hills.
  function landscape(d) {
    const { fade, ctx } = d;
    if (fade?.route) {
      paintLandscape(d, fade);
      fade.frame = copyView(ctx, fade.frame);
    }
    paintLandscape(d, d);
    if (fade?.route && !dissolveView(ctx, fade.frame, d.viewTime, fade.seconds)) d.fade = null;
  }
  function paintLandscape(d, view) {
    const { ctx: c, w, h, s, time: t, reduced } = d;
    const r = view.route;
    const pan = r.pan ?? 0.5;
    const cycle = (d.elapsed - view.viewStart) / view.duration;
    const progress = reduced ? 0.5 : 0.5 - 0.5 * Math.cos(Math.PI * cycle);
    const drift = clamp(pan + (progress - 0.5) * (w < h ? 0.35 : 0.91), 0, 1);
    c.fillStyle = r.night ? '#28415d' : '#d9c3af';
    c.fillRect(0, 0, w, h);
    drawVista(c, r.photo, r.tile, w, h, drift, 1.14, 0.48);
    const skyTime = reduced ? 0 : t;
    if (r.aurora) northernLights(c, w, h, skyTime);
    if (r.lanterns || r.fireflies) {
      const lantern = r.lanterns;
      for (let i = 0; i < (lantern ? 7 : 27); i++) {
        const a = skyTime * 0.036 + i * 1.617;
        const x = w * ((i * 0.611 + 0.23 + 0.037 * Math.sin(a)) % 1);
        const y = h * (lantern ? 0.65 - (a % 1) * 0.72 : 0.64 + 0.28 * Math.sin(i + 3.4 * a));
        const pulse = 0.5 + 0.46 * Math.sin(i + skyTime * 1.8);
        c.save();
        c.globalAlpha = lantern ? Math.min(1, (a % 1) * 4) : pulse;
        glow(c, x, y, (lantern ? 26 : 14) * s, lantern ? '#ff9242' : '#eeff74', 0.78);
        if (lantern) {
          c.fillStyle = '#ff9950';
          c.beginPath();
          c.roundRect(x - 4 * s, y - 10 * s, 8 * s, 11 * s, 2 * s);
          c.fill();
        }
        disc(c, x, y, (lantern ? 3 : 1.65) * s, '#fffdb0');
        c.restore();
      }
    }
    if (r.birds && !reduced) {
      const flight = (skyTime * 0.032) % 1;
      c.lineWidth = 1.9 * s;
      c.lineCap = 'round';
      c.strokeStyle = '#403442ad';
      for (let i = 0; i < 5; i++) {
        const x = w * (1.14 - flight * 1.38) + i * 21 * s,
          y = h * (0.23 + 0.04 * Math.sin(t * 0.32 + i * 0.35)) + Math.abs(i - 2) * 7 * s;
        const up = (3 + Math.sin(t * 4.1 + i) * 4) * s;
        c.beginPath();
        c.moveTo(x - 8 * s, y - up);
        c.quadraticCurveTo(x - 3 * s, y - up * 0.9, x, y);
        c.quadraticCurveTo(x + 3 * s, y - up * 0.9, x + 8 * s, y - up);
        c.stroke();
      }
    }
    c.save();
    if (r.sea) {
      for (let i = 0; i < 85; i++) {
        const a = (1 + Math.sin(i * 3.5 + skyTime * 2)) * 0.26;
        c.globalAlpha = a;
        c.fillStyle = r.night ? '#b8eaff' : '#ffefb4';
        c.fillRect(
          (0.5 + Math.sin(i * 67) * 0.48) * w + Math.sin(i + skyTime * 0.32) * 3,
          h * (0.65 + 0.0039 * (i % 84)),
          s * ((i % 13) + 1),
          s * 1.5,
        );
      }
    }
    if (r.night) {
      for (let i = 1; i < 48; i++) {
        const p = 0.54 + 0.3 * Math.sin(i + skyTime * 1.2);
        c.globalAlpha = p;
        const x = ((i * 0.618) % 1) * w,
          y = ((i * 5.342) % 1) * h * 0.4;
        if (i % 7) disc(c, x, y, 1.2 * s, '#fffadd');
        else star(c, x, y, 5 * s * p);
      }
    }
    c.globalAlpha = 1;
    if (!reduced) {
      view.bank ??= roadside(r);
      const length = view.bank.width * s,
        height = Math.min(h * 0.145, view.bank.height * s);
      c.globalAlpha = 0.78;
      for (let x = -((t * 154 * s) % length); x < w; x += length)
        c.drawImage(view.bank, x, h - height, length, height);
      // Light from a passing streetlamp slips across the wet glass.
      if (r.night) {
        const u = ((t + 7) % 14) / 3;
        if (u < 1) {
          c.globalAlpha = 0.19 * Math.sin(u * Math.PI);
          glow(c, w * (1.22 - u * 1.44), h * 0.4, h * 0.81, '#ffc778');
        }
      }
    }
    if (r.weather === 'rain') {
      for (let i = 0; i < Math.min(155, w / 5); i++) {
        const x = ((i * 183.123) % (w + 20)) - 10;
        const speed = i % 7 === 0 ? 18 : 1.3;
        const y = ((i * 115.25 + skyTime * speed) % (h + 28)) - 14;
        c.globalAlpha = 0.36 + (i % 4) * 0.065;
        drop(
          c,
          x + Math.sin(i + skyTime * 0.8) * speed * 0.08,
          y,
          (1 + (i % 13) * 0.235) * s,
          false,
          1 + speed * 0.015,
        );
      }
    } else if (!reduced) {
      const petals = r.weather === 'pink',
        leaves = r.weather === 'maple',
        snow = r.weather === 'snow';
      for (let i = 0; i < 32; i++) {
        const x = ((i * 125.71 + skyTime * ((i % 13) + 19)) % (w + 30)) - 15;
        const y = ((i * 231.61 + skyTime * ((i % 8) + (snow || leaves || petals ? 21 : 2))) % (h + 25)) - 12;
        const a = 0.48 + 0.32 * Math.sin(i + t * 1.3);
        c.globalAlpha = a;
        if (petals || leaves) {
          c.fillStyle = leaves ? '#f77825' : '#ffdae0';
          c.beginPath();
          c.ellipse(w - x + 8 * Math.sin(i + t), y, 6 * s, 2.8 * s, t + i, 0, tau);
          c.fill();
        } else {
          if (!snow && i % 3 === 1) glow(c, w - x, y, 12 * s, '#ffdf8c', a);
          disc(c, w - x, y, s * (1 + (i % 3) * 0.71), snow ? '#fffeff' : '#fff8c6');
        }
      }
    }
    c.restore();
  }
  // Tiny short-lived details are shared by each game, with no score or counter.
  class Sparks {
    items = [];
    burst(x, y, count = 9, color = '#fff4ab') {
      for (let i = 0; i < count; i++) {
        const angle = tau * (i / count + Math.random() * 0.1);
        this.items.push({
          x,
          y,
          vx: Math.cos(angle) * (15 + Math.random() * 45),
          vy: Math.sin(angle) * 43 - 35,
          life: 1,
          r: 2 + Math.random() * 5,
          color,
        });
      }
      if (this.items.length > 100) this.items.splice(0, this.items.length - 100);
    }
    draw(d, dt) {
      const { ctx: c, s, reduced } = d;
      if (reduced) {
        this.items.length = 0;
        return;
      }
      c.save();
      for (const p of this.items) {
        p.x += p.vx * s * dt;
        p.y += p.vy * s * dt;
        p.vy += dt * 28;
        p.life = Math.max(0, p.life - dt * 0.86);
        c.globalAlpha = p.life;
        star(c, p.x, p.y, p.r * s * p.life, p.color);
      }
      this.items = this.items.filter((p) => p.life > 0);
      c.restore();
    }
  }
  // Keep just a rolling window of lamp arrivals, including across song loops.
  class Lights {
    constructor(pattern, duration, previous, start = 0) {
      this.pattern = pattern;
      this.duration = duration;
      this.list = [];
      this.next = start;
      if (previous) {
        // Lights already crossing the window keep their original arrival time.
        const horizon = start + 3.5;
        const approaching = previous.visible(start).filter((l) => l.at <= horizon);
        this.visible(start);
        this.list = approaching.concat(this.list.filter((l) => l.at > horizon));
      }
    }
    visible(t) {
      while (this.next < t + 8) {
        for (const l of this.pattern) this.list.push({ ...l, at: this.next + l.at });
        this.next += this.duration;
      }
      while (this.list.length && this.list[0].at < t - 8) this.list.shift();
      return this.list;
    }
  }
  function plane(d, age) {
    const { ctx: c, w, h, s } = d;
    const p = age / 6;
    if (p >= 1) {
      d.plane = null;
      return;
    }
    function point(n) {
      const u = n * n;
      return [w * (0.12 + 0.96 * n), h * (0.98 - 1.5 * n + 0.94 * u - 0.13 * Math.sin(2.2 * Math.PI * n))];
    }
    c.save();
    c.globalAlpha = Math.min(1, (1 - p) * 5);
    if (d.reduced) {
      c.translate(w * 0.24, h * 0.74);
      c.globalAlpha = Math.max(0, 1 - age / 2);
    } else {
      c.beginPath();
      for (let i = 0; i < 40; i++) {
        const n = Math.max(0, p - (39 - i) * 0.005);
        c.lineTo(...point(n));
      }
      c.setLineDash([3, 7]);
      c.lineWidth = 2 * s;
      c.strokeStyle = '#fff6d6ce';
      c.stroke();
      c.setLineDash([]);
      const [x, y] = point(p),
        [nextX, nextY] = point(p + 0.004);
      c.translate(x, y);
      c.rotate(Math.atan2(nextY - y, nextX - x) * 0.62);
    }
    c.scale(s * (1 - 0.52 * p), s * (1 - 0.52 * p));
    for (const [points, color] of [
      [
        [
          [-52, -28],
          [52, -9],
          [-19, 6],
        ],
        '#fffae4',
      ],
      [
        [
          [-19, 6],
          [52, -9],
          [-12, 24],
        ],
        '#b28769',
      ],
      [
        [
          [-12, 24],
          [-8, 10],
          [52, -9],
        ],
        '#8d695b',
      ],
      [
        [
          [-37, 12],
          [52, -9],
          [-8, 10],
        ],
        '#ffe5b3',
      ],
    ]) {
      c.beginPath();
      for (const pt of points) c.lineTo(...pt);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    c.restore();
  }
  return { tau, clamp, closest, disc, glow, star, lamp, drop, rail, landscape, Sparks, Lights, plane };
})();
