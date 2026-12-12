(function () {
  'use strict';
  const palettes = [
    {
      sky: ['#c6d5c3', '#eee0b8', '#f3c38a'],
      sun: '#fff0bf',
      haze: '#f4dfa5',
      hills: ['#b0bba0', '#91a78b', '#6f8b70'],
      field: '#8d9c68',
      near: '#455d49',
      road: '#4c5c4d',
      line: '#c3c09c',
      pole: '#41584b',
      roof: '#8e795a',
      home: '#f4edc9',
      water: '#9eb8a3',
    },
    {
      sky: ['#b0cdd1', '#d2e2d3', '#e8dfbd'],
      sun: '#f4eac7',
      haze: '#d7e6d6',
      hills: ['#9eb6aa', '#7b9d99', '#597f7c'],
      field: '#9da77e',
      near: '#42665c',
      road: '#465f59',
      line: '#b2c4b1',
      pole: '#375d59',
      roof: '#957c63',
      home: '#e7e4c9',
      water: '#80a9aa',
    },
    {
      sky: ['#343f5d', '#656c83', '#b79b96'],
      sun: '#f3e5c4',
      haze: '#ac9da8',
      hills: ['#74778a', '#5a6e7b', '#455e6c'],
      field: '#657a70',
      near: '#304b51',
      road: '#2c4049',
      line: '#788e88',
      pole: '#263e47',
      roof: '#555b71',
      home: '#afaa9e',
      water: '#697e92',
    },
  ];
  const TAU = Math.PI * 2;
  class Scene {
    constructor(canvas) {
      this.canvas = canvas;
      this.backdrop = new ScenicBackdrop(BeatCore.routes.filter((r) => !r.price));
      this.ctx = canvas.getContext('2d');
      this.width = 0;
      this.height = 0;
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.resize();
      this.observer = new ResizeObserver(() => this.resize());
      this.observer.observe(canvas);
    }
    resize() {
      const box = this.canvas.getBoundingClientRect();
      this.width = box.width;
      this.height = box.height;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(box.width * dpr);
      this.canvas.height = Math.round(box.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    hill(y, amplitude, offset, color, frequency) {
      const { ctx: c, width: w, height: h } = this;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 12; x += 12) {
        const z = x + offset;
        c.lineTo(
          x,
          h * y + Math.sin(z * frequency) * amplitude + Math.sin(z * frequency * 2.1 + 0.9) * amplitude * 0.3,
        );
      }
      c.lineTo(w, h);
      c.closePath();
      c.fillStyle = color;
      c.fill();
    }
    cloud(x, y, size, opacity) {
      const c = this.ctx;
      c.save();
      c.globalAlpha = opacity;
      c.fillStyle = '#fff8dd';
      c.beginPath();
      c.ellipse(x, y, size * 1.7, size * 0.11, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(x - size * 0.4, y - size * 0.09, size * 0.8, size * 0.13, 0, 0, TAU);
      c.fill();
      c.restore();
    }
    landscape(t, theme) {
      const { ctx: c, width: w, height: h } = this,
        p = palettes[theme] || palettes[theme === 6 ? 2 : 0],
        scale = Math.max(w / 1200, 0.65);
      const sky = c.createLinearGradient(0, 0, 0, h * 0.8);
      p.sky.forEach((color, i) => sky.addColorStop(i / 2, color));
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);
      const sx = w * 0.76,
        sy = h * (0.27 + 0.27 * Math.min(t / 60, 1)),
        sr = Math.min(w, h) * 0.085;
      const halo = c.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr * 3.8);
      halo.addColorStop(0, p.sun + '55');
      halo.addColorStop(1, p.sun + '00');
      c.fillStyle = halo;
      c.fillRect(sx - sr * 4, sy - sr * 4, sr * 8, sr * 8);
      c.fillStyle = p.sun;
      c.beginPath();
      c.arc(sx, sy, sr, 0, TAU);
      c.fill();
      if (theme === 2) {
        c.fillStyle = '#eee5cd';
        for (let i = 0; i < 28; i++) {
          const x = (((i * 131.7 + 45) % 997) / 997) * w,
            y = (((i * 71.3) % 223) / 800) * h;
          c.globalAlpha = 0.2 + (i % 4) * 0.12;
          c.beginPath();
          c.arc(x, y, i % 3 === 0 ? 1.2 : 0.7, 0, TAU);
          c.fill();
        }
        c.globalAlpha = 1;
      }
      this.cloud(((((w * 0.41 - t * 2) % (w + 400)) + w + 400) % (w + 400)) - 200, h * 0.19, 90 * scale, 0.2);
      this.cloud(w * 0.86 - (t % 80), h * 0.38, 120 * scale, 0.25);
      this.cloud(w * 0.56 - (t % 120), h * 0.34, 60 * scale, 0.18);
      this.hill(0.57, h * 0.075, t * 8, p.hills[0], 0.003 / scale);
      this.hill(0.64, h * 0.07, t * 13 + 300, p.hills[1], 0.005 / scale);
      if (theme === 1) {
        c.fillStyle = p.water;
        c.fillRect(0, h * 0.65, w, h * 0.14);
        c.strokeStyle = '#d8e3cc4d';
        c.lineWidth = 1;
        for (let i = 0; i < 16; i++) {
          const x = ((((i * 187 - t * 17) % (w + 100)) + w + 100) % (w + 100)) - 50;
          c.beginPath();
          c.moveTo(x, h * (0.66 + (i % 6) * 0.019));
          c.lineTo(x + 22 + (i % 3) * 19, h * (0.66 + (i % 6) * 0.019));
          c.stroke();
        }
      } else this.hill(0.74, h * 0.05, t * 23 + 500, p.hills[2], 0.008 / scale);
      // Little houses in the distance, their windows glowing as the sun goes down.
      for (let i = 0; i < 9; i++) {
        const x = ((((i * 211 + 65 - t * 14) % (w + 500)) + w + 500) % (w + 500)) - 160,
          y = h * (0.63 + Math.sin(i * 2.3) * 0.018),
          s = (11 + (i % 3) * 4) * scale;
        c.fillStyle = p.home;
        c.fillRect(x, y, s * 1.8, s);
        c.fillStyle = p.roof;
        c.beginPath();
        c.moveTo(x - 3, y);
        c.lineTo(x + s * 0.55, y - s * 0.65);
        c.lineTo(x + s * 1.85, y - s * 0.15);
        c.lineTo(x + s * 1.8, y);
        c.fill();
        c.fillStyle = theme === 2 ? '#efc58a' : '#697b64';
        c.fillRect(x + s * 0.3, y + s * 0.25, s * 0.18, s * 0.35);
        c.fillRect(x + s * 1.15, y + s * 0.25, s * 0.18, s * 0.35);
      }
      this.hill(0.8, h * 0.025, t * 38, p.field, 0.007 / scale);
      c.save();
      c.strokeStyle = p.hills[2];
      c.globalAlpha = 0.35;
      c.lineWidth = 1;
      for (let i = 0; i < 11; i++) {
        const x = ((((i * 187 - t * 38) % (w + 250)) + w + 250) % (w + 250)) - 125;
        c.beginPath();
        c.moveTo(x, h * 0.78);
        c.lineTo(x - 140, h * 0.86);
        c.stroke();
      }
      c.restore();
      c.fillStyle = p.road;
      c.fillRect(0, h * 0.865, w, h * 0.135);
      c.fillStyle = p.line;
      c.globalAlpha = 0.45;
      c.fillRect(0, h * 0.918, w, 2);
      c.globalAlpha = 1;
      // The guardrail ties the passing lights to the roadside.
      c.fillStyle = p.near;
      c.fillRect(0, h * 0.834, w, 4);
      c.fillStyle = p.line;
      c.globalAlpha = 0.65;
      c.fillRect(0, h * 0.829, w, 2);
      c.globalAlpha = 1;
      for (let i = 0; i < Math.ceil(w / (160 * scale)) + 2; i++) {
        const x = i * 160 * scale - ((t * 95 * scale) % (160 * scale));
        c.fillStyle = p.near;
        c.fillRect(x, h * 0.834, 3, h * 0.057);
      }
      // Soft reflections from the inside of the window.
      const reflect = c.createLinearGradient(0, 0, w, h);
      reflect.addColorStop(0, '#ffffe811');
      reflect.addColorStop(0.43, '#ffffe800');
      reflect.addColorStop(0.47, '#ffffe80c');
      reflect.addColorStop(0.55, '#ffffe800');
      c.fillStyle = reflect;
      c.fillRect(0, 0, w, h);
    }
    get speed() {
      return Math.max(165, Math.min(340, this.width * 0.37));
    }
    waitingForFirstLight(run) {
      return (run.lamps[0].at - run.elapsed) * this.speed > this.width * 0.58;
    }
    lamp(x, y, theme, lit, perfect = false) {
      const { ctx: c, width: w, height: h } = this,
        p = palettes[theme] || palettes[theme === 6 ? 2 : 0],
        s = Math.max(0.65, Math.min(1.2, w / 1000));
      if (x < -100 || x > w + 100) return;
      c.save();
      c.strokeStyle = lit ? '#fff3c0' : p.pole;
      c.lineWidth = 4 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(x - 19 * s, h * 0.878);
      c.lineTo(x - 19 * s, y + 11 * s);
      c.quadraticCurveTo(x - 19 * s, y - 6 * s, x - 4 * s, y - 6 * s);
      c.lineTo(x + 5 * s, y - 6 * s);
      c.stroke();
      c.fillStyle = p.pole;
      c.beginPath();
      c.ellipse(x, y - 3 * s, 12 * s, 4 * s, 0, 0, TAU);
      c.fill();
      const r = lit ? 62 * s : 25 * s,
        g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, lit ? '#fff2b9b0' : '#ffe4a76e');
      g.addColorStop(1, '#ffecb000');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
      c.fillStyle = lit ? '#fff9d4' : '#f6d99c';
      c.beginPath();
      c.ellipse(x, y, 8 * s, 3 * s, 0, 0, TAU);
      c.fill();
      if (lit) {
        c.strokeStyle = perfect ? '#ffeeb3' : '#f5f0d7';
        c.lineWidth = 1.2;
        c.globalAlpha = 0.65;
        c.beginPath();
        c.moveTo(x - 15 * s, h * 0.88);
        c.lineTo(x + 15 * s, h * 0.88);
        c.stroke();
      }
      c.restore();
    }
    sticker(x, y, t, home, flash, theme) {
      const { ctx: c, width: w, height: h } = this,
        r = w < 600 ? 19 : 24;
      c.save();
      c.strokeStyle = theme === 2 ? '#fce9bc' : '#fff6d4';
      c.lineWidth = 1;
      c.globalAlpha = 0.45;
      c.setLineDash([3, 7]);
      c.beginPath();
      c.moveTo(x, home ? y - r * 3 : h * 0.29);
      c.lineTo(x, h * 0.85);
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;
      c.save();
      c.translate(x + 1, y + 2);
      c.rotate(-0.16);
      c.fillStyle = '#283e3425';
      c.beginPath();
      c.arc(0, 0, r + 5, 0, TAU);
      c.fill();
      c.restore();
      c.save();
      c.translate(x, y);
      c.rotate(-0.16);
      c.strokeStyle = '#fff3cd';
      c.lineWidth = 5;
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
      c.strokeStyle = '#d77943';
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(0, 0, r - 4, 0, TAU);
      c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12;
        c.strokeStyle = '#fff3cd';
        c.lineWidth = 4.5;
        c.beginPath();
        c.moveTo(Math.cos(a) * (r + 3), Math.sin(a) * (r + 3));
        c.lineTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8));
        c.stroke();
        c.strokeStyle = '#d77943';
        c.lineWidth = 1.3;
        c.stroke();
      }
      c.fillStyle = '#db7e4677';
      c.beginPath();
      c.arc(0, 0, 3, 0, TAU);
      c.fill();
      c.restore();
      if (flash > 0) {
        c.strokeStyle = '#fff5c8';
        c.lineWidth = 2;
        c.globalAlpha = flash;
        c.beginPath();
        c.arc(x, y, r + 12 + (1 - flash) * 35, 0, TAU);
        c.stroke();
        c.globalAlpha = 1;
      }
      c.restore();
    }
    draw({ time, run, state, theme, hitTime, hitKind }) {
      const { ctx: c, width: w, height: h } = this;
      if (!w || !h) return;
      const home = state === 'home',
        t = home ? (this.reduced ? 4 : time * 0.7) : run?.elapsed || 0;
      this.backdrop.draw(
        c,
        BeatCore.routes[theme],
        home ? 0 : t,
        home ? 20 : Math.min(20, run.duration / 2),
        this.reduced,
        (view) => {
          const viewIndex = BeatCore.routes.indexOf(view);
          const tile = view.tile;
          if (
            Number.isInteger(tile) &&
            drawVista(
              c,
              document.getElementById('atlas'),
              tile,
              w,
              h,
              this.reduced ? 0.7 : home ? 0.76 + 0.07 * Math.sin(t * 0.2) : 0.43 + (0.45 * t) / run.duration,
              1.17,
              0.54,
            )
          ) {
            // A faster near rail and dashes establish speed independently of the skyline.
            c.fillStyle = viewIndex === 6 ? '#142336' : '#414b49';
            c.fillRect(0, h * 0.865, w, h * 0.14);
            c.fillStyle = '#ffdb9b88';
            for (let x = -(this.reduced ? 0 : (t * 260) % 180); x < w; x += 180)
              c.fillRect(x, h * 0.94, 96, 3);
            c.fillStyle = '#2d343e';
            c.fillRect(0, h * 0.83, w, 5);
            for (let x = -(this.reduced ? 0 : (t * 150) % 130); x < w; x += 130)
              c.fillRect(x, h * 0.83, 4, h * 0.054);
            c.fillStyle = '#f9e7bc';
            c.fillRect(0, h * 0.83, w, 1);
          } else this.landscape(t, viewIndex);
        },
      );
      if (!home && run.duration === BeatCore.LENGTH) {
        const dusk = c.createLinearGradient(0, 0, 0, h);
        dusk.addColorStop(0, '#7e4578');
        dusk.addColorStop(0.52, '#ff9058');
        dusk.addColorStop(1, '#432548');
        c.globalAlpha = (t / 60) * 0.4;
        c.fillStyle = dusk;
        c.fillRect(0, 0, w, h);
        c.globalAlpha = 1;
      }
      const targetX = w * (home ? 0.77 : 0.42),
        targetY = h * (home && w < 600 ? 0.73 : 0.56),
        speed = this.speed;
      let flash = 0;
      if (home) {
        const cycle = t % 10.2;
        for (let i = -1; i < 7; i++) {
          const delta = i * 1.7 - cycle,
            x = targetX + delta * speed;
          this.lamp(x, targetY, theme, Math.abs(delta) < 0.18, true);
          if (Math.abs(delta) < 0.3) flash = 1 - Math.abs(delta) / 0.3;
        }
        // Keep the title readable without turning the landscape into a flat panel.
        const veil = c.createLinearGradient(0, 0, w * 0.72, 0);
        veil.addColorStop(0, theme === 2 || theme === 6 ? '#263352b8' : '#fff1d8c0');
        veil.addColorStop(0.7, theme === 2 || theme === 6 ? '#25375160' : '#fff1d86e');
        veil.addColorStop(1, '#e6e4c700');
        c.fillStyle = veil;
        c.fillRect(0, 0, w, h);
      } else if (run) {
        for (const lamp of run.lamps) {
          const x = targetX + (lamp.at - run.elapsed) * speed;
          if (lamp.resolved && !lamp.hit) c.globalAlpha = 0.25;
          this.lamp(x, targetY, theme, lamp.hit, lamp.perfect);
          c.globalAlpha = 1;
        }
        const age = run.elapsed - hitTime;
        flash = age >= 0 && age < 0.6 ? 1 - age / 0.6 : 0;
        if (flash > 0 && hitKind !== 'miss' && hitKind !== 'early' && !this.reduced) {
          for (let i = 0; i < 9; i++) {
            const a = i * 2.399,
              r = 20 + age * 95,
              x = targetX + Math.cos(a) * r,
              y = targetY + Math.sin(a) * r + age * 12;
            c.save();
            c.globalAlpha = flash;
            c.strokeStyle = '#fff5c9';
            c.lineWidth = 1.5;
            c.beginPath();
            c.moveTo(x - 3, y);
            c.lineTo(x + 3, y);
            c.moveTo(x, y - 3);
            c.lineTo(x, y + 3);
            c.stroke();
            c.restore();
          }
        }
      }
      if (!home && run) {
        const next = run.lamps.find((l) => !l.resolved);
        const delta = next ? next.at - t : Infinity;
        const ready = Math.abs(delta) <= run.window;
        // Give the player one visual count-in per lamp, including syncopated pairs.
        const lead = Math.min(0.9, run.beat * 1.5);
        const approach = Math.min(1, Math.max(0, (delta - run.window) / lead));
        c.save();
        c.translate(targetX, targetY);
        // The two nested tracks are the actual good and perfect timing windows.
        for (const [span, color, thickness] of [
          [run.window, '#35463588', 9],
          [BeatCore.PERFECT, '#fff2a5', 5],
        ]) {
          const reach = span * speed;
          c.fillStyle = color;
          c.fillRect(-reach, 49 - thickness / 2, 2 * reach, thickness);
        }
        if (Math.abs(delta) < 0.42) {
          c.fillStyle = '#fffbe0';
          c.fillRect(delta * speed - 2, 41, 4, 16);
        }
        c.beginPath();
        c.arc(0, 0, (w < 600 ? 31 : 36) + (this.reduced ? 0 : approach * 22), 0, TAU);
        c.lineWidth = ready ? 4 : 2;
        c.globalAlpha = 1 - approach;
        c.shadowBlur = 5;
        c.shadowColor = '#7d420e';
        c.strokeStyle = ready ? '#fffce2' : '#fff5ce';
        c.stroke();
        c.globalAlpha = 1;
        c.shadowBlur = 0;
        c.beginPath();
        c.arc(0, 0, w < 600 ? 31 : 36, 0, TAU);
        c.strokeStyle = '#fffbe582';
        c.lineWidth = 1;
        c.stroke();
        if (!run.practice)
          for (let i = 0; i < 5; i++) {
            c.beginPath();
            c.arc((i - 2) * 13, -53, 4, 0, TAU);
            c.fillStyle = i < run.spark ? '#ffbb41' : '#3948325e';
            c.fill();
            c.strokeStyle = '#fffbdb';
            c.lineWidth = 1;
            c.stroke();
          }
        c.restore();
      }
      this.sticker(targetX, targetY, t, home, flash, theme);
      // Interior rubber seal and the warm edge of the door below the glass.
      const edge = c.createLinearGradient(0, h - 24, 0, h);
      edge.addColorStop(0, '#203d3100');
      edge.addColorStop(0.5, '#253e3438');
      edge.addColorStop(1, '#273e3570');
      c.fillStyle = edge;
      c.fillRect(0, h - 24, w, 24);
    }
  }
  window.BeatScene = Scene;
})();
