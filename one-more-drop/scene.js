'use strict';
class DropScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.backdrop = new ScenicBackdrop(DropCore.routes);
    this.c = canvas.getContext('2d', { alpha: false });
    this.background = document.createElement('canvas');
    this.background.width = 600;
    this.background.height = 960;
    this.time = 0;
    this.particles = [];
    this.trail = [];
    this.pop = 0;
    this.flash = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const random = DropCore.random(12391);
    this.rain = Array.from({ length: 95 }, () => ({
      x: random() * 400,
      y: random() * 640,
      r: 1 + random() ** 3 * 3.5,
      speed: 3 + random() * 16,
    }));
    this.paintBackground();
    this.resize();
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.wide = rect.width > rect.height;
    // Only the stream turns. The horizon, HUD and type stay upright. Use
    // one scale on both axes so neither beads nor collision circles stretch.
    const { width, height } = this.canvas;
    this.scale = (this.wide ? height * 0.87 : width) / DropCore.WIDTH;
    this.inset = this.wide ? height * 0.08 : 0;
    this.player = this.wide ? width * 0.34 : height * 0.44;
    this.limit = DropCore.PLAYER_Y + ((this.wide ? width : height) - this.player) / this.scale;
  }
  lane(event) {
    const rect = this.canvas.getBoundingClientRect();
    const px = this.wide
      ? ((event.clientY - rect.top) * this.canvas.height) / rect.height
      : ((event.clientX - rect.left) * this.canvas.width) / rect.width;
    return (px - this.inset) / this.scale;
  }
  label(text, x, y) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    if (this.wide) c.transform(0, 1, 1, 0, 0, 0);
    c.fillText(text, 0, 0);
    c.restore();
  }
  paintBackground() {
    const c = this.background.getContext('2d'),
      rng = DropCore.random(8461);
    c.scale(1.5, 1.5);
    const sky = c.createLinearGradient(0, 0, 100, 640);
    sky.addColorStop(0, '#203d49');
    sky.addColorStop(0.34, '#537778');
    sky.addColorStop(0.58, '#638482');
    sky.addColorStop(0.72, '#334f59');
    sky.addColorStop(1, '#152e3c');
    c.fillStyle = sky;
    c.fillRect(0, 0, 400, 640);
    const glow = c.createRadialGradient(310, 255, 1, 310, 255, 260);
    glow.addColorStop(0, '#c6c8a447');
    glow.addColorStop(1, '#8cbcb000');
    c.fillStyle = glow;
    c.fillRect(0, 0, 400, 640);
    // Far shore, soft hills, and the scattered lights of the coast.
    for (let layer = 0; layer < 3; layer++) {
      c.fillStyle = ['#44656e', '#355965', '#294c59'][layer];
      c.beginPath();
      c.moveTo(-20, 380);
      for (let x = -20; x <= 420; x += 10)
        c.lineTo(
          x,
          325 + layer * 27 + Math.sin(x * 0.009 + layer * 1.9) * 41 + Math.sin(x * 0.026 + layer) * 9,
        );
      c.lineTo(420, 490);
      c.lineTo(-20, 490);
      c.fill();
    }
    const water = c.createLinearGradient(0, 397, 0, 640);
    water.addColorStop(0, '#45676b');
    water.addColorStop(0.45, '#2d515a');
    water.addColorStop(1, '#132f3c');
    c.fillStyle = water;
    c.fillRect(0, 414, 400, 226);
    c.save();
    c.filter = 'blur(1.5px)';
    for (let i = 0; i < 42; i++) {
      const x = rng() * 430 - 15,
        y = 393 + rng() * 27,
        size = 7 + rng() * 13;
      c.fillStyle = '#274550';
      c.fillRect(x, y - size, size * 1.3, size);
      c.fillStyle = i % 3 === 0 ? '#cfbd88' : '#91a899';
      for (let j = 0; j < 3; j++) if (rng() > 0.3) c.fillRect(x + j * 5 + 2, y - size + 4, 2, 2);
    }
    c.restore();
    for (let i = 0; i < 100; i++) {
      c.fillStyle = `rgba(164,190,173,${rng() * 0.07})`;
      c.fillRect(rng() * 400, 420 + rng() * 220, 5 + rng() * 90, 0.6);
    }
    c.save();
    c.filter = 'blur(3px)';
    for (const x of [49, 291, 368]) {
      const y = 444 + rng() * 45;
      c.strokeStyle = '#213a44';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, 640);
      c.lineTo(x, y - 70);
      c.quadraticCurveTo(x, y - 87, x + 18, y - 87);
      c.stroke();
      const light = c.createRadialGradient(x + 18, y - 87, 0, x + 18, y - 87, 30);
      light.addColorStop(0, '#ffe0a6cc');
      light.addColorStop(0.12, '#e5be7890');
      light.addColorStop(1, '#e0b96900');
      c.fillStyle = light;
      c.fillRect(x - 13, y - 118, 62, 62);
      const reflection = c.createLinearGradient(0, y, 0, 640);
      reflection.addColorStop(0, '#c7af7750');
      reflection.addColorStop(1, '#c7af7700');
      c.fillStyle = reflection;
      c.fillRect(x + 12, y, 9, 180);
    }
    c.restore();
    // Fine glass texture, painted once rather than regenerated every frame.
    for (let i = 0; i < 12000; i++) {
      c.fillStyle = rng() > 0.5 ? '#e9fff907' : '#051e2909';
      c.fillRect(rng() * 400, rng() * 640, 1, 1);
    }
  }
  reset(ride) {
    this.route = DropCore.routeFor(ride);
    this.trail = [];
    this.particles = [];
    this.pop = 0;
    this.flash = 0;
  }
  event(event) {
    if (event.type === 'merge') {
      this.pop = Math.min(0.22, this.pop + 0.12);
      const color = event.value === 3 ? '#e8d38d' : '#c6eee1';
      this.particles.push({ kind: 'ring', x: event.x, y: event.y, age: 0, duration: 0.6, color });
      this.particles.push({
        kind: 'text',
        x: event.x,
        y: event.y - 10,
        age: 0,
        duration: 0.8,
        text: '+' + event.points,
        color,
      });
      if (!this.reduced)
        for (let i = 0; i < 7; i++) {
          const angle = (i / 7) * Math.PI * 2;
          this.particles.push({
            kind: 'spark',
            x: event.x,
            y: event.y,
            vx: Math.cos(angle) * 38,
            vy: Math.sin(angle) * 38,
            age: 0,
            duration: 0.35 + Math.random() * 0.2,
            color,
          });
        }
    } else if (event.type === 'hit') {
      this.flash = 0.3;
      this.particles.push({
        kind: 'text',
        x: event.x,
        y: event.y - 20,
        age: 0,
        duration: 1,
        text: '−' + event.lost,
        color: '#e7bda2',
      });
    }
  }
  update(dt, run, playing) {
    this.time += dt;
    this.pop *= Math.exp(-dt * 9);
    this.flash *= Math.exp(-dt * 5);
    if (playing) {
      this.trail.push({ x: run.x, y: DropCore.PLAYER_Y, r: run.radius * 0.5, age: 0 });
      for (const point of this.trail) {
        point.y -= run.speed * dt;
        point.age += dt;
      }
      this.trail = this.trail.filter((p) => p.age < 2.5 && p.y > 70);
    }
    for (const p of this.particles) {
      p.age += dt;
      if (p.vx) p.x += p.vx * dt;
      if (p.vy) p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.duration);
  }
  bead(x, y, r, gold = false, player = false, stretch = 1) {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(1 / Math.sqrt(stretch), stretch);
    if (player || gold) {
      const glow = c.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 2.3);
      glow.addColorStop(0, gold ? '#e7cf7155' : '#bbf7e42b');
      glow.addColorStop(1, '#a2e4df00');
      c.fillStyle = glow;
      c.fillRect(-r * 2.3, -r * 2.3, r * 4.6, r * 4.6);
    }
    // A dark refracted center with a bright lower rim makes the drop read as water.
    const fill = c.createRadialGradient(-r * 0.3, -r * 0.38, r * 0.03, 0, r * 0.12, r * 1.12);
    if (gold) {
      fill.addColorStop(0, '#f9ebaecc');
      fill.addColorStop(0.2, '#c7aa6480');
      fill.addColorStop(0.58, '#594e3960');
      fill.addColorStop(0.85, '#e4d491a6');
      fill.addColorStop(1, '#fff2c3cc');
    } else {
      fill.addColorStop(0, '#d4fff8a6');
      fill.addColorStop(0.17, '#b9f1e557');
      fill.addColorStop(0.5, '#0b324f70');
      fill.addColorStop(0.8, '#85bcb57a');
      fill.addColorStop(1, '#d8fff4d9');
    }
    c.beginPath();
    c.ellipse(0, 0, r, r * 1.03, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = player ? 1.2 : 0.7;
    c.strokeStyle = gold ? '#ffeccabf' : player ? '#d6fff6d9' : '#c4f7e8b0';
    c.stroke();
    c.beginPath();
    c.ellipse(-r * 0.27, -r * 0.45, r * 0.35, r * 0.12, -0.5, 0, Math.PI * 2);
    c.fillStyle = '#f0fff6bd';
    c.fill();
    c.beginPath();
    c.arc(0, r * 0.06, r * 0.78, 0.3, 1.6);
    c.strokeStyle = '#e7fff486';
    c.lineWidth = player ? 1.5 : 0.8;
    c.stroke();
    if (gold && r > 8) {
      c.fillStyle = '#f6e8b0';
      c.font = '10px Georgia';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('✦', 0, 1);
    }
    c.restore();
  }
  dry(item, y) {
    const c = this.c,
      r = item.r;
    c.save();
    c.translate(item.x, y);
    c.rotate(item.angle || 0);
    c.fillStyle = '#9b443e9c';
    c.strokeStyle = '#ffd3b5';
    c.lineWidth = 1;
    c.setLineDash([2, 4]);
    c.beginPath();
    c.roundRect(-r, -r * 0.55, r * 2, r * 1.1, 9);
    c.fill();
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#ffd3b591';
    c.lineWidth = 0.8;
    for (let i = -3; i <= 3; i++) {
      c.beginPath();
      c.moveTo(i * 6 - 5, -r * 0.37);
      c.lineTo(i * 6 + 5, r * 0.37);
      c.stroke();
    }
    c.restore();
  }
  draw(run, state) {
    const c = this.c,
      playing = state === 'playing' || state === 'paused';
    const w = this.canvas.width,
      h = this.canvas.height;
    c.resetTransform();
    this.backdrop.draw(
      c,
      this.route,
      state === 'home' ? 0 : run.elapsed,
      12,
      this.reduced,
      ({ tile, focus }) => {
        const drift = this.reduced ? 0 : (run.distance / DropCore.LENGTH) * 0.14;
        if (tile == null || !drawVista(c, document.getElementById('atlas'), tile, w, h, focus + drift)) {
          const k = Math.max(w / this.background.width, h / this.background.height);
          const bw = this.background.width * k,
            bh = this.background.height * k;
          c.drawImage(this.background, (w - bw) / 2, (h - bh) * 0.56, bw, bh);
        } else {
          const shade = c.createLinearGradient(0, 0, 0, h);
          shade.addColorStop(0, '#0b222ded');
          shade.addColorStop(0.42, playing ? '#10233191' : '#0a203560');
          shade.addColorStop(1, '#0b2232be');
          c.fillStyle = shade;
          c.fillRect(0, 0, w, h);
        }
      },
    );
    // Rain is intentionally dimmer than collectible drops.
    c.save();
    c.scale(this.scale, this.scale);
    c.globalAlpha = 0.3;
    for (const drop of this.rain) {
      const x = ((drop.x / 400) * w) / this.scale;
      const y =
        (((((drop.y + (this.reduced ? 0 : this.time * drop.speed)) % 670) - 15) / 640) * h) / this.scale;
      if (drop.r > 2) this.bead(x, y, drop.r);
      else {
        c.strokeStyle = '#d0eae479';
        c.lineWidth = 0.65;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - 0.7, y + drop.r * 3);
        c.stroke();
      }
    }
    c.restore();
    if (playing) {
      const s = this.scale,
        origin = this.player - DropCore.PLAYER_Y * s;
      if (this.wide) c.setTransform(0, s, s, 0, origin, this.inset);
      else c.setTransform(s, 0, 0, s, 0, origin);
      if (this.trail.length > 1) {
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (let i = 1; i < this.trail.length; i++) {
          const a = this.trail[i - 1],
            b = this.trail[i];
          c.strokeStyle = `rgba(182,224,210,${0.055 * (1 - b.age / 2.5)})`;
          c.lineWidth = b.r;
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        }
      }
      // Trace the reliable line through the beads while leaving shortcuts unmarked.
      c.save();
      c.setLineDash([1, 7]);
      c.lineCap = 'round';
      c.lineWidth = 1.7;
      c.strokeStyle = '#cdfff471';
      c.beginPath();
      let prev = { x: run.x, y: DropCore.PLAYER_Y };
      c.moveTo(prev.x, prev.y);
      for (const item of run.items) {
        if (!item.main || item.collected || item.y <= run.distance) continue;
        const y = DropCore.PLAYER_Y + item.y - run.distance;
        const mid = (prev.y + y) / 2;
        c.bezierCurveTo(prev.x, mid, item.x, mid, item.x, y);
        if (y > this.limit) break;
        prev = { x: item.x, y };
      }
      c.stroke();
      c.restore();
      for (const item of run.items) {
        if (item.collected) continue;
        const y = DropCore.PLAYER_Y + item.y - run.distance;
        if (y < 175 || y > this.limit + 22) continue;
        c.save();
        c.globalAlpha = Math.min(1, (y - 175) / 45);
        if (item.type === 'dry') this.dry(item, y);
        else this.bead(item.x, y, item.r, item.type === 'gold');
        c.restore();
      }
      const finishY = DropCore.PLAYER_Y + DropCore.LENGTH - run.distance;
      if (finishY < this.limit) {
        c.strokeStyle = '#d9e4c766';
        c.lineWidth = 1;
        c.setLineDash([3, 8]);
        c.beginPath();
        c.moveTo(20, finishY);
        c.lineTo(380, finishY);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = '#d1dfc7';
        c.font = '8px monospace';
        c.textAlign = 'center';
        this.label('THE SILL', 200, finishY + 22);
      }
      if (run.magnet > 0) {
        c.save();
        c.translate(run.x, DropCore.PLAYER_Y);
        c.beginPath();
        c.arc(0, 0, 82, 0, Math.PI * 2);
        c.fillStyle = '#7affe91a';
        c.fill();
        c.strokeStyle = '#9afee7aa';
        c.setLineDash([3, 5]);
        c.stroke();
        c.setLineDash([]);
        c.strokeStyle = '#ffef9d';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, run.radius + 7, -Math.PI / 2, Math.PI * ((2 * run.magnet) / 2.5 - 0.5));
        c.stroke();
        c.restore();
      }
      const wobble = 1 + this.pop * Math.sin(this.time * 32);
      this.bead(run.x, DropCore.PLAYER_Y, run.radius * (1 + this.pop), false, true, wobble + 0.07);
      c.fillStyle = '#e3f8e4';
      c.font = '500 11px -apple-system, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      this.label(String(run.mass), run.x, DropCore.PLAYER_Y + 2);
      if (run.elapsed < 2.7) {
        c.fillStyle = '#d9ecddab';
        c.font = '7px monospace';
        this.label('YOU', run.x, DropCore.PLAYER_Y - run.radius - 15);
      }
    } else if (state === 'home') {
      const s = Math.min(w / 400, h / 640);
      c.setTransform(s, 0, 0, s, w * 0.5 - 200 * s, h * (this.wide ? 0.5 : 0.61) - 426 * s);
      const bob = this.reduced ? 0 : Math.sin(this.time * 1.1) * 5;
      this.bead(203, 426 + bob, 25, false, true, 1.08);
      this.bead(250, 397, 8);
      this.bead(157, 453, 5);
      this.bead(293, 465, 9, true);
      this.bead(116, 372, 6);
      const pulse = this.reduced ? 0 : (this.time * 0.45) % 1;
      c.strokeStyle = `rgba(193,236,217,${0.15 * (1 - pulse)})`;
      c.lineWidth = 0.8;
      c.beginPath();
      c.ellipse(203, 426 + bob, 33 + pulse * 22, 36 + pulse * 24, 0, 0, Math.PI * 2);
      c.stroke();
    }
    if (!playing) return;
    for (const p of this.particles) {
      const t = p.age / p.duration;
      c.save();
      c.globalAlpha = 1 - t;
      c.fillStyle = c.strokeStyle = p.color;
      if (p.kind === 'ring') {
        c.lineWidth = 1 - t * 0.7;
        c.beginPath();
        c.arc(p.x, p.y, 8 + t * 32, 0, Math.PI * 2);
        c.stroke();
      }
      if (p.kind === 'spark') {
        c.beginPath();
        c.arc(p.x, p.y, 1.8 * (1 - t), 0, Math.PI * 2);
        c.fill();
      }
      if (p.kind === 'text') {
        c.font = '11px -apple-system, sans-serif';
        c.textAlign = 'center';
        this.label(p.text, p.x, p.y - t * 29);
      }
      c.restore();
    }
    if (this.flash > 0.01) {
      c.fillStyle = `rgba(196,132,97,${this.flash * 0.35})`;
      c.resetTransform();
      c.fillRect(0, 0, w, h);
    }
  }
}
