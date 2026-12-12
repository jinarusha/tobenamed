'use strict';

class HopScene extends HopArtist {
  constructor(canvas) {
    super(canvas.getContext('2d'), matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.canvas = canvas;
    this.backdrop = new ScenicBackdrop(SceneryHop.routes);
    this.camera = 0;
    this.particles = [];
    this.landTime = -10;
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    const texture = document.createElement('canvas');
    texture.width = texture.height = 180;
    const tc = texture.getContext('2d');
    const pixels = tc.createImageData(180, 180);
    let seed = 12345;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = seed % 255;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
      pixels.data[i + 3] = 9;
    }
    tc.putImageData(pixels, 0, 0);
    this.grain = this.ctx.createPattern(texture, 'repeat');
  }
  resize() {
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.scale = Math.min(1.65, Math.max(0.7, Math.min(this.w / 930, this.h / 610)));
  }
  reset() {
    this.camera = 0;
    this.particles = [];
    this.landTime = -10;
  }
  screenX(x) {
    return this.w * (this.w < 650 ? 0.29 : 0.37) + (x - this.camera) * this.scale;
  }
  screenY(y) {
    return this.h * (this.w < 650 ? 0.67 : 0.67) + (y - 380) * this.scale;
  }
  land(x, y, perfect) {
    this.landTime = this.time;
    if (this.reduced) return;
    for (let i = 0; i < (perfect ? 14 : 8); i++) {
      this.particles.push({
        x,
        y: y - 16,
        vx: (Math.random() - 0.5) * 150,
        vy: -50 - Math.random() * 120,
        life: 0.7,
        max: 0.7,
        gold: i % 3 === 0,
      });
    }
  }
  hill(base, amp, color, speed, seed) {
    const { ctx: c, w, h, time } = this;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = -12; x <= w + 12; x += 12) {
      const p = (x + time * speed) / (w * 0.7) + seed;
      c.lineTo(x, base + Math.sin(p * 4.4) * amp + Math.sin(p * 9.3) * amp * 0.3);
    }
    c.lineTo(w + 12, h);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  tree(x, y, size, color, variant = 0) {
    const c = this.ctx;
    c.fillStyle = color;
    c.fillRect(x - size * 0.045, y - size * 0.32, size * 0.09, size * 0.39);
    if (variant) {
      this.path(
        [
          [x, y - size],
          [x + size * 0.34, y - size * 0.33],
          [x + size * 0.18, y - size * 0.33],
          [x + size * 0.42, y - size * 0.08],
          [x - size * 0.42, y - size * 0.08],
          [x - size * 0.18, y - size * 0.33],
          [x - size * 0.34, y - size * 0.33],
        ],
        color,
      );
    } else {
      c.beginPath();
      c.ellipse(x, y - size * 0.55, size * 0.32, size * 0.5, -0.1, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(x + size * 0.15, y - size * 0.35, size * 0.24, size * 0.3, 0.5, 0, Math.PI * 2);
      c.fill();
    }
  }
  season(route, progress, home) {
    const { ctx: c, w, h } = this;
    const t = this.reduced ? 0 : this.time;
    const pan = this.reduced ? 0.76 : home ? 0.86 + 0.04 * Math.sin(t * 0.17) : 0.65 + 0.25 * progress;
    if (!drawVista(c, document.getElementById('atlas'), route.tile, w, h, pan, 1.1)) return false;
    const veil = c.createLinearGradient(0, 0, w, 0);
    veil.addColorStop(0, home ? '#ffefdac2' : '#fff5dc3f');
    veil.addColorStop(0.65, home ? '#fff2de32' : '#fff3dc1f');
    veil.addColorStop(1, '#fff0cc02');
    c.fillStyle = veil;
    c.fillRect(0, 0, w, h);
    // The nearest layer travels independently of the distant hills.
    const sea = route.tile === 2;
    this.hill(h * 0.92, h * 0.025, ['#63946d', '#86a7bb', '#36999d', '#ab6238'][route.tile], t ? 58 : 0, 1.5);
    c.save();
    for (let i = 0; i < 42; i++) {
      const x =
        (((w + 70) * 10 + ((i * 167.53) % (w + 70)) - ((t * (sea ? 85 : 22 + (i % 15))) % (w + 70))) %
          (w + 70)) -
        34;
      const y = sea ? h * (0.74 + (i % 11) * 0.022) : ((i * 109 + t * (21 + (i % 24))) % (h + 25)) - 12;
      c.fillStyle = ['#ffbdd2', '#ffffff', '#fffada', '#db6d22'][route.tile];
      c.globalAlpha = 0.46 + 0.35 * Math.sin(i + t * 0.9);
      c.beginPath();
      c.ellipse(
        x + Math.sin(i + t) * 9,
        y,
        sea ? 9 : route.tile === 1 ? 2.5 : 4,
        sea ? 1.3 : 2.3,
        sea ? 0 : i + t,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    c.restore();
    return true;
  }
  background(progress, express) {
    const { ctx: c, w, h, time: t } = this;
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#f0dbbb');
    sky.addColorStop(0.48, '#eac3a0');
    sky.addColorStop(1, '#dc9378');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    const sunset = c.createLinearGradient(0, 0, 0, h * 0.65);
    sunset.addColorStop(0, express ? '#b8acd7' : '#967eae');
    sunset.addColorStop(0.7, express ? '#e997a6' : '#ff9969');
    sunset.addColorStop(1, '#ffd58a');
    c.globalAlpha = express ? 1 : progress * 0.76;
    c.fillStyle = sunset;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
    const sunX = w * 0.738,
      sunY = h * (0.306 + 0.225 * progress),
      sunR = Math.min(w * 0.078, h * 0.16);
    const halo = c.createRadialGradient(sunX, sunY, sunR * 0.6, sunX, sunY, sunR * 2.7);
    halo.addColorStop(0, '#fff2bd50');
    halo.addColorStop(1, '#fff2bd00');
    c.fillStyle = halo;
    c.beginPath();
    c.arc(sunX, sunY, sunR * 2.7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff0bf';
    c.beginPath();
    c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    c.fill();
    // Long, barely-there clouds keep the scene open around the controls.
    c.save();
    c.globalAlpha = 0.26;
    this.round(w * 0.59, h * 0.225, w * 0.17, 3, 2, '#fff0d1');
    this.round(w * 0.78, h * 0.37, w * 0.18, 5, 3, '#f9e7c8');
    this.round(w * 0.47, h * 0.4, w * 0.13, 3, 2, '#f9e7c8');
    c.restore();
    this.hill(h * 0.57, h * 0.075, '#b9b5a0', 6, 4);
    this.hill(h * 0.64, h * 0.056, '#9fa999', 12, 1.7);
    this.hill(h * 0.71, h * 0.042, '#879783', 20, 3.9);
    const unit = Math.max(0.6, Math.min(1.5, w / 1000));
    const block = 880 * unit;
    for (let i = -1; i < w / block + 2; i++) {
      const offset = i * block - ((t * 23 * unit) % block);
      this.house(offset + 90 * unit, h * 0.704, 80 * unit, 44 * unit, '#a5836d', '#956f5d');
      this.house(offset + 202 * unit, h * 0.7, 49 * unit, 65 * unit, '#b29275', '#937866');
      this.house(offset + 380 * unit, h * 0.735, 116 * unit, 57 * unit, '#ba9274', '#987665');
      this.house(offset + 706 * unit, h * 0.7, 74 * unit, 39 * unit, '#9c8871', '#877c69');
      for (const [x, y, s] of [
        [20, 0.72, 48],
        [280, 0.72, 72],
        [328, 0.73, 45],
        [570, 0.72, 65],
        [630, 0.72, 49],
        [820, 0.72, 62],
      ]) {
        this.tree(offset + x * unit, h * y, s * unit, '#83907a', x % 3);
      }
      // Tiny utility wires establish the view through a moving car window.
      c.strokeStyle = '#6b7c6b50';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(offset + 490 * unit, h * 0.65);
      c.quadraticCurveTo(offset + 650 * unit, h * 0.69, offset + 820 * unit, h * 0.65);
      c.stroke();
      c.fillStyle = '#7c846e';
      c.fillRect(offset + 490 * unit, h * 0.645, 3 * unit, h * 0.12);
    }
    this.hill(h * 0.79, h * 0.027, '#b2946a', 35, 2.9);
    this.hill(h * 0.85, h * 0.028, '#8e8861', 54, 1.4);
    // A little ribbon of road and its dashed centerline.
    c.fillStyle = '#a5a083';
    c.fillRect(0, h * 0.86, w, h * 0.07);
    c.fillStyle = '#d9c49a';
    c.fillRect(0, h * 0.86, w, 2);
    c.strokeStyle = '#dcca9e88';
    c.lineWidth = 2;
    c.setLineDash([35 * unit, 60 * unit]);
    c.lineDashOffset = t * 130 * unit;
    c.beginPath();
    c.moveTo(0, h * 0.902);
    c.lineTo(w, h * 0.902);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#626d54';
    c.fillRect(0, h * 0.94, w, h * 0.06);
    // A tiny flock moves much more slowly than the fence in the foreground.
    c.strokeStyle = '#758577';
    c.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const x = ((((w * 0.5 + i * 19 - t * 4) % (w + 80)) + w + 80) % (w + 80)) - 40;
      const y = h * 0.27 + i * 7;
      const flap = this.reduced ? 2 : Math.sin(t * 2 + i) * 2;
      c.beginPath();
      c.moveTo(x - 5, y - 2 - flap);
      c.quadraticCurveTo(x - 2, y - 4, x, y);
      c.quadraticCurveTo(x + 2, y - 4, x + 5, y - 2 - flap);
      c.stroke();
    }
  }
  house(x, base, w, h, wall, roof) {
    const c = this.ctx;
    c.fillStyle = wall;
    c.fillRect(x, base - h, w, h);
    this.path(
      [
        [x - 5, base - h],
        [x + w * 0.49, base - h - w * 0.25],
        [x + w + 5, base - h],
      ],
      roof,
    );
    c.fillStyle = roof;
    c.fillRect(x + w * 0.73, base - h - w * 0.24, w * 0.1, w * 0.2);
    c.fillStyle = '#e7c499';
    for (let i = 0; i < 3; i++) c.fillRect(x + w * (0.14 + i * 0.27), base - h * 0.68, w * 0.12, h * 0.23);
  }
  guide(run) {
    if (run.phase !== 'waiting') return;
    const c = this.ctx,
      s = this.scale;
    const x = this.screenX(run.current.x + SceneryHop.REACH),
      tx = this.screenX(run.target.x),
      y = this.screenY(run.target.y);
    const ready = run.ready;
    c.save();
    // The hollow ring stays one jump ahead. The diamond rides the next object.
    c.strokeStyle = ready ? '#e7f5c5' : '#fff1cf';
    c.lineWidth = ready ? 3 : 2;
    c.setLineDash(ready ? [] : [4, 5]);
    c.fillStyle = ready ? '#ccecab40' : '#fff6dc12';
    c.beginPath();
    c.ellipse(x, y - 24 * s, run.tolerance * s, 28 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = ready ? '#effad5' : '#fff1cf99';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y - 56 * s);
    c.lineTo(x, y - 47 * s);
    c.stroke();
    // Center lane and a dotted preview of the jump arc.
    c.fillStyle = '#fff5ac80';
    c.fillRect(x - run.perfectTolerance * s, y - 40 * s, 2 * run.perfectTolerance * s, 32 * s);
    const startX = this.screenX(run.current.x),
      startY = this.screenY(run.current.y);
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      c.fillStyle = ready ? '#fffde2' : '#fffde294';
      c.beginPath();
      c.arc(
        startX + (x - startX) * t,
        startY + (y - startY) * t - (Math.sin(t * Math.PI) * 108 + 10) * s,
        2 * s,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
    c.save();
    c.translate(x, y - 24 * s);
    c.scale(s, s);
    c.rotate(0.45);
    this.path(
      [
        [-7, -7],
        [7, -7],
        [0, 12],
      ],
      '#e37733',
    );
    this.path(
      [
        [0, -6],
        [-6, -15],
        [0, -12],
        [5, -16],
        [3, -6],
      ],
      '#558450',
    );
    c.restore();
    c.strokeStyle = '#2f6d54';
    c.lineWidth = 2;
    this.path(
      [
        [tx, y - 34 * s],
        [tx + 8 * s, y - 24 * s],
        [tx, y - 14 * s],
        [tx - 8 * s, y - 24 * s],
      ],
      ready ? '#d9efac' : '#f4dfad',
    );
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#354e40';
    if (this.h < 238) return;
    const labelSize = Math.max(10, 10 * s);
    c.font = `600 ${labelSize}px "Avenir Next",sans-serif`;
    const label = ready
      ? Math.abs(run.error) <= run.perfectTolerance
        ? 'PERFECT'
        : 'HOP!'
      : run.target.name.toUpperCase();
    const tw = c.measureText(label).width;
    const labelY = y - 72 * s,
      labelHeight = labelSize + 12;
    this.round(
      tx - tw / 2 - 10,
      labelY - labelHeight / 2,
      tw + 20,
      labelHeight,
      labelHeight / 2,
      ready ? '#daedb9' : '#f6e4c7ed',
    );
    c.fillStyle = '#354e40';
    c.fillText(label, tx, labelY + labelSize * 0.35);
    if (!ready) {
      c.strokeStyle = '#3c58455c';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(tx, y - 51 * s);
      c.lineTo(tx, y - 39 * s);
      c.stroke();
    }
    c.restore();
  }
  foreground() {
    const { ctx: c, w, h, time: t } = this;
    const span = 360;
    for (let i = -1; i <= w / span + 1; i++) {
      const x = i * span - ((t * 100) % span);
      this.tree(x + 40, h * 1.04, 50, '#4c624e');
      c.strokeStyle = '#607152';
      c.lineWidth = 2;
      for (let j = 0; j < 7; j++) {
        const xx = x + 135 + j * 8;
        c.beginPath();
        c.moveTo(xx, h);
        c.quadraticCurveTo(xx - 4, h - 26, xx - 12, h - 40 + (j % 3) * 7);
        c.stroke();
      }
      c.fillStyle = '#d2b273';
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.ellipse(x + 140 + j * 17, h - 21 - (j % 2) * 12, 2, 4, -0.5, 0, Math.PI * 2);
        c.fill();
      }
    }
    const shade = c.createLinearGradient(0, h * 0.85, 0, h);
    shade.addColorStop(0, '#243c3400');
    shade.addColorStop(1, '#243c3470');
    c.fillStyle = shade;
    c.fillRect(0, h * 0.85, w, h * 0.15);
  }
  draw(dt, state, run) {
    const { ctx: c, w, h, scale: s } = this;
    const frozen = state === 'paused' || state === 'result';
    if (!frozen && !(state === 'home' && this.reduced)) this.time += dt;
    if (run && !frozen) this.camera += (run.current.x - this.camera) * (1 - Math.exp(-dt * 6));
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const progress = run
      ? Math.min(1, run.time / (run.goal * (run.express ? 1.9 : run.route.pace + 0.36)))
      : 0;
    const home = state === 'home';
    const interval = run?.practice ? 7 : run?.express ? 16 : 22;
    this.backdrop.draw(c, this.route, home ? 0 : run.time, interval, this.reduced, (view) => {
      if (!Number.isInteger(view.tile) || !this.season(view, progress, home))
        this.background(progress, run?.express);
    });
    if (state === 'home') {
      const mobile = w < 650;
      const x = w * (mobile ? 0.74 : 0.72),
        y = h * (mobile ? 0.76 : 0.685);
      this.platform({ type: 'sign', width: 128 }, x, y, s * 1.25, true);
      this.character(x, y, s * 1.3);
      // An old fence just below the view makes the little perch feel part of a place.
      this.platform({ type: 'fence', width: 39 }, w * 0.93, h * 0.9, s, false, true);
    } else if (run) {
      const platforms = [run.previous, run.current, run.target === run.current ? null : run.target]
        .filter(Boolean)
        .sort((a, b) => a.y - b.y);
      for (const p of platforms)
        this.platform(p, this.screenX(p.x), this.screenY(p.y), s, p === run.current, p === run.previous);
      this.guide(run);
      const rider = run.rider();
      this.character(
        this.screenX(rider.x),
        this.screenY(rider.y),
        s,
        rider.angle,
        run.phase === 'hopping' || run.phase === 'falling',
      );
      if (!frozen) {
        for (const p of this.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 220 * dt;
          p.life -= dt;
        }
        this.particles = this.particles.filter((p) => p.life > 0);
      }
      for (const p of this.particles) {
        c.save();
        c.globalAlpha = p.life / p.max;
        c.fillStyle = p.gold ? '#ffe4a3' : '#dae9b5';
        c.translate(this.screenX(p.x), this.screenY(p.y));
        c.rotate(p.life * 4);
        c.fillRect(-2, -2, 4 * s, 4 * s);
        c.restore();
      }
    }
    if (!Number.isInteger(this.route?.tile)) this.foreground();
    c.fillStyle = this.grain;
    c.fillRect(0, 0, w, h);
  }
}
