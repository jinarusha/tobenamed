'use strict';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smoothstep = (value) => value * value * (3 - 2 * value);

class RainWindow {
  constructor(canvas) {
    this.canvas = canvas;
    this.backdrop = new ScenicBackdrop(SPRINTS);
    this.ctx = canvas.getContext('2d');
    this.world = document.createElement('canvas');
    this.background = this.world.getContext('2d', { alpha: false });
    this.clock = 0;
    this.wobble = 0;
    this.size = 1;
    this.join = null;
    this.spill = null;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.rain = Array.from({ length: 210 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() ** 3 * 6,
      speed: Math.random() < 0.07 ? 0.007 + Math.random() * 0.018 : 0,
    }));
    this.glow = document.createElement('canvas');
    this.glow.width = this.glow.height = 128;
    const glowContext = this.glow.getContext('2d');
    const glow = glowContext.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, '#fff6ce');
    glow.addColorStop(0.08, '#ffdc9de0');
    glow.addColorStop(0.22, '#ffd08d70');
    glow.addColorStop(0.5, '#ffa96425');
    glow.addColorStop(1, '#e9a27000');
    glowContext.fillStyle = glow;
    glowContext.fillRect(0, 0, 128, 128);
    this.resize();
  }

  resize() {
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.world.width = Math.round(this.w);
    this.world.height = Math.round(this.h);
    this.portrait = this.w < 600 && this.h > this.w;
    this.x = this.w * (this.portrait ? 0.5 : 0.66);
    this.y = this.h * (this.portrait ? 0.31 : 0.46);
    this.radius = clamp(Math.min(this.w * 0.042, this.h * 0.074), 19, 43);
    this.canvas.parentElement.style.setProperty('--lens-x', this.x + 'px');
    this.canvas.parentElement.style.setProperty('--lens-y', this.y + 'px');
  }

  reset() {
    this.size = 1;
    this.wobble = 0;
    this.join = null;
    this.spill = null;
  }

  bead(index) {
    const angle = [-2.25, 0.5, 2.36][index];
    const distance = this.radius * (1.78 + index * 0.18);
    return {
      x: this.x + Math.cos(angle) * distance,
      y: this.y + Math.sin(angle) * distance,
      r: this.radius * 0.24,
    };
  }

  catchLight(charge) {
    this.join = { age: 0, from: this.bead(charge - 1), charge };
  }

  update(dt, charge) {
    this.clock += dt;
    this.wobble *= Math.exp(-dt * 7);
    const targetSize = Math.sqrt(1 + charge * 0.43);
    this.size += (targetSize - this.size) * (1 - Math.exp(-dt * 12));
    if (this.join) {
      this.join.age += dt;
      if (this.join.age >= 0.32) {
        this.wobble = 0.19;
        if (this.join.charge === 3) this.spill = { age: -0.2 };
        this.join = null;
      }
    }
    if (this.spill) {
      this.spill.age += dt;
      if (this.spill.age > 1.5) this.spill = null;
    }
  }

  paintWorld(distance, lights, elapsed) {
    const c = this.background;
    const { w, h } = this;
    this.backdrop.draw(c, this.route, elapsed, this.route.duration * 0.6, this.reduced, (view) => {
      const photo = document.getElementById(view.tile == null ? 'coast' : 'atlas');
      c.fillStyle = '#42404c';
      c.fillRect(0, 0, w, h);
      const focus = view.focus ?? 0.78;
      const pan = this.reduced ? focus : clamp(focus - distance * 0.033, 0.08, 0.94);
      drawVista(c, photo, view.tile, w, h, pan, 1.12, 0.6);
    });

    for (const light of lights) {
      const x = this.x + (distance - light.distance) * w;
      if (x < -120 || x > w + 120) continue;
      const glowSize = this.radius * 3.6;
      c.save();
      c.globalAlpha = light.judged ? 0.6 : 1;
      c.lineWidth = 3;
      c.strokeStyle = '#252733df';
      c.beginPath();
      c.moveTo(x - 30, h * 0.91);
      c.lineTo(x - 30, this.y + 15);
      c.quadraticCurveTo(x - 30, this.y - 7, x, this.y - 5);
      c.stroke();
      c.drawImage(this.glow, x - glowSize * 0.6, h * 0.85, glowSize * 1.2, h * 0.13);
      c.drawImage(this.glow, x - glowSize / 2, this.y - glowSize / 2, glowSize, glowSize);
      c.fillStyle = '#fff2c4';
      c.beginPath();
      c.ellipse(x, this.y, 7, 2, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  dropPath(r) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(0, -r * 1.08);
    c.bezierCurveTo(r * 0.54, -r * 1.04, r * 0.94, -r * 0.51, r, r * 0.1);
    c.bezierCurveTo(r * 1.06, r * 0.72, r * 0.49, r * 1.02, -r * 0.04, r);
    c.bezierCurveTo(-r * 0.76, r, -r * 1.02, r * 0.55, -r * 0.98, r * 0.03);
    c.bezierCurveTo(-r * 0.96, -r * 0.51, -r * 0.49, -r * 1.07, 0, -r * 1.08);
    c.closePath();
  }

  drop(x, y, r, elongation = 1, light = 0) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.scale(1 / Math.sqrt(elongation), elongation);
    this.dropPath(r);
    c.save();
    c.clip();
    c.fillStyle = '#667077';
    c.fill();
    c.save();
    c.scale(-1, -1);
    c.drawImage(
      this.world,
      x - r * 1.8,
      y - r * 1.8,
      r * 3.6,
      r * 3.6,
      -r * 1.1,
      -r * 1.15,
      r * 2.2,
      r * 2.3,
    );
    c.restore();
    const volume = c.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
    volume.addColorStop(0, '#f0f1f51c');
    volume.addColorStop(0.6, '#d6dfe900');
    volume.addColorStop(0.86, '#0d172766');
    volume.addColorStop(1, '#0f1828d9');
    c.fillStyle = volume;
    c.fill();
    if (light > 0) {
      c.globalAlpha = light;
      c.drawImage(this.glow, -r * 1.8, -r * 1.8, r * 3.6, r * 3.6);
      c.globalAlpha = 1;
    }
    c.restore();
    const rim = c.createLinearGradient(-r, -r, r, r);
    rim.addColorStop(0, '#f1f2efcd');
    rim.addColorStop(0.3, '#ecdfd670');
    rim.addColorStop(0.65, '#27344890');
    rim.addColorStop(1, '#eef1e99c');
    c.strokeStyle = rim;
    c.lineWidth = Math.max(0.65, r * 0.025);
    c.stroke();
    c.beginPath();
    c.ellipse(-r * 0.38, -r * 0.56, r * 0.29, r * 0.08, -0.72, 0, Math.PI * 2);
    c.fillStyle = '#fffbef8f';
    c.fill();
    c.restore();
  }

  drawRain() {
    const c = this.ctx;
    c.save();
    for (const bead of this.rain) {
      const y = (((bead.y + (this.reduced ? 0 : this.clock * bead.speed)) % 1.1) - 0.05) * this.h;
      const x = bead.x * this.w + (bead.speed ? Math.sin(y * 0.02) * 3 : 0);
      if (bead.speed) {
        c.beginPath();
        c.moveTo(x + 1, y - bead.r * 10);
        c.quadraticCurveTo(x - 2, y - bead.r * 4, x, y);
        c.strokeStyle = '#e3d5d029';
        c.lineWidth = 0.65;
        c.stroke();
      }
      if (bead.r > 3) {
        this.drop(x, y, bead.r, 1.12);
      } else {
        c.beginPath();
        c.ellipse(x, y, bead.r, bead.r * 1.2, 0, 0, Math.PI * 2);
        c.fillStyle = '#19243033';
        c.fill();
        c.strokeStyle = '#d5cfcc42';
        c.lineWidth = 0.6;
        c.stroke();
      }
    }
    c.restore();
  }

  draw(distance, lights, charge, active, holding, elapsed) {
    this.paintWorld(distance, lights, elapsed);
    const c = this.ctx;
    c.drawImage(this.world, 0, 0, this.w, this.h);
    this.drawRain();
    for (const light of lights) {
      if (!light.gold || (light.judged && light !== holding)) continue;
      const head = this.x + (distance - light.distance) * this.w;
      const tail = head - this.w * light.hold * this.route.speed;
      if (head < -40 || tail > this.w) continue;
      c.save();
      c.shadowColor = '#ffad33';
      c.shadowBlur = 14;
      c.lineCap = 'round';
      c.strokeStyle = '#fdb440a6';
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(tail, this.y);
      c.lineTo(Math.min(head, this.x), this.y);
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = '#fff2a6';
      c.stroke();
      for (const x of [head, tail]) {
        c.fillStyle = '#fff5ad';
        c.beginPath();
        c.moveTo(x, this.y - 14);
        c.lineTo(x + 8, this.y);
        c.lineTo(x, this.y + 14);
        c.lineTo(x - 8, this.y);
        c.fill();
      }
      c.restore();
    }
    const next = lights.find((light) => !light.judged && light.distance >= distance - 0.1);
    const offset = next ? (distance - next.distance) * this.w : Infinity;
    const glow = clamp(1 - Math.abs(offset) / (this.radius * 1.4), 0, 1);
    const scratch = c.createLinearGradient(0, this.y - 75, 0, this.y + 90);
    scratch.addColorStop(0, '#eee2d000');
    scratch.addColorStop(0.3, '#eee2d059');
    scratch.addColorStop(0.7, '#eee2d054');
    scratch.addColorStop(1, '#eee2d000');
    c.strokeStyle = scratch;
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(this.x + 0.7, this.y - 75);
    c.lineTo(this.x, this.y + 90);
    c.stroke();

    const spillAge = this.spill?.age ?? -1;
    if (spillAge > 0) {
      const fall = clamp(spillAge / 0.66, 0, 1);
      const end = this.y + (this.h - this.y + 100) * fall ** 2;
      c.save();
      c.globalAlpha = Math.max(0, 1 - spillAge / 1.5);
      c.beginPath();
      c.moveTo(this.x, this.y);
      c.bezierCurveTo(this.x - 4, this.y + 60, this.x + 13, end - 50, this.x + 6, end);
      c.lineWidth = 4;
      c.strokeStyle = '#e3dfd646';
      c.stroke();
      c.lineWidth = 0.7;
      c.strokeStyle = '#fff0dc85';
      c.stroke();
      if (fall < 1) this.drop(this.x + fall * 6, end, this.radius * 1.5, 1 + fall * 0.85, 0.25);
      c.restore();
    }
    const replacement = spillAge > 0 ? clamp((spillAge - 0.2) / 0.32, 0, 1) : 1;
    const targetRadius = this.radius * this.size;
    if (replacement > 0) {
      this.drop(
        this.x,
        this.y,
        targetRadius * replacement,
        1 + Math.sin(this.clock * 23) * this.wobble,
        glow * 0.8,
      );
    }
    const visibleCharge = this.join ? this.join.charge - 1 : charge;
    for (let i = visibleCharge; i < 3; i++) {
      const bead = this.bead(i);
      if (this.join && i === visibleCharge) {
        const t = smoothstep(clamp(this.join.age / 0.32, 0, 1));
        bead.x += (this.x - bead.x) * t;
        bead.y += (this.y - bead.y) * t;
      }
      this.drop(bead.x, bead.y, bead.r, 1.03);
    }
    if (active && Math.abs(offset) < this.w * 0.13 && replacement === 1) {
      c.beginPath();
      c.arc(this.x, this.y, targetRadius + 9, -0.9, 0.9);
      c.moveTo(
        this.x + Math.cos(Math.PI - 0.9) * (targetRadius + 9),
        this.y + Math.sin(Math.PI - 0.9) * (targetRadius + 9),
      );
      c.arc(this.x, this.y, targetRadius + 9, Math.PI - 0.9, Math.PI + 0.9);
      const ready = Math.abs(offset) <= this.route.speed * this.route.window * this.w;
      c.lineWidth = ready ? 3 : 1.5;
      c.strokeStyle = ready ? '#fff4c1' : '#f0d5c089';
      c.stroke();
    }
  }
}
