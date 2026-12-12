'use strict';

const MERGE_TIME = 0.19;
const SPILL_DELAY = 0.31;
const SPILL_TIME = 0.48;
const DROPS_PER_SPILL = 3;

class RainScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.backdrop = new ScenicBackdrop(RIDES.filter((r) => !r.requires));
    this.glass = canvas.getContext('2d');
    this.background = document.createElement('canvas');
    this.road = this.background.getContext('2d', { alpha: false });
    this.lampGlow = this.makeLampGlow();
    this.beadStamp = this.makeBeadStamp();
    this.beads = this.makeRain();
    this.reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    this.resize();
  }

  resize() {
    this.width = Math.max(1, this.canvas.clientWidth);
    this.height = Math.max(1, this.canvas.clientHeight);
    this.pixelRatio = Math.min(devicePixelRatio || 1, 2);

    for (const surface of [this.canvas, this.background]) {
      surface.width = Math.round(this.width * this.pixelRatio);
      surface.height = Math.round(this.height * this.pixelRatio);
    }

    for (const context of [this.glass, this.road]) {
      context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    }

    const portrait = this.width < 590 && this.height > this.width;
    this.focusX = this.width * (portrait ? 0.5 : 0.61);
    this.focusY = this.height * (portrait ? 0.35 : 0.48);
    this.baseRadius = Math.max(15, Math.min(43, this.width * 0.04, this.height * 0.112));

    const frame = this.canvas.parentElement;
    frame.style.setProperty('--focus-x', this.focusX + 'px');
    frame.style.setProperty('--feedback-y', Math.max(9, this.focusY - this.baseRadius * 2 - 32) + 'px');
  }

  radius(charge) {
    return this.baseRadius * (1 + charge * 0.2);
  }

  lightOffset(target, elapsed) {
    return (elapsed - target.time) * this.ride.speed * this.width;
  }

  makeLampGlow() {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const ctx = sprite.getContext('2d');
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, '#fff3bf');
    glow.addColorStop(0.09, '#ffdc9ce6');
    glow.addColorStop(0.26, '#ffc27975');
    glow.addColorStop(0.56, '#f5a05e26');
    glow.addColorStop(1, '#e68a4c00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
    return sprite;
  }

  makeBeadStamp() {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 48;
    const ctx = sprite.getContext('2d');
    const glass = ctx.createRadialGradient(18, 17, 1, 24, 24, 21);
    glass.addColorStop(0, '#d9f6ffad');
    glass.addColorStop(0.19, '#8ebed82f');
    glass.addColorStop(0.55, '#16394540');
    glass.addColorStop(0.78, '#07192379');
    glass.addColorStop(0.92, '#94c5d275');
    glass.addColorStop(1, '#79aeb800');
    ctx.fillStyle = glass;
    ctx.ellipse(24, 24, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    return sprite;
  }

  makeRain() {
    let seed = 9018;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };

    return Array.from({ length: 245 }, (_, index) => ({
      x: random(),
      y: random(),
      radius: 0.85 + random() ** 2 * 3.8,
      alpha: 0.24 + random() * 0.69,
      speed: index < 10 ? 0.019 + random() * 0.048 : 0,
    }));
  }

  paintLandscape(progress, sceneryTime) {
    const { road, width, height, ride } = this;
    const pan = this.reducedMotion.matches ? 0.58 : 0.81 - 0.57 * progress;
    this.backdrop.draw(
      road,
      ride,
      sceneryTime,
      Math.min(32, ride.duration * 0.6),
      this.reducedMotion.matches,
      (view) => {
        const landscape = document.getElementById(view.tile == null ? view.id + '-scene' : 'atlas');
        road.fillStyle = view.sky;
        road.fillRect(0, 0, width, height);
        drawVista(road, landscape, view.tile, width, height, pan, 1.18, 0.68);
      },
    );

    const shade = road.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, '#08152265');
    shade.addColorStop(0.42, '#11212b0a');
    shade.addColorStop(0.73, '#0919231f');
    shade.addColorStop(1, '#0410159c');
    road.fillStyle = shade;
    road.fillRect(0, 0, width, height);
  }

  paintLamp(x, dimmed = false) {
    const { road, width, height, focusY } = this;
    const glow = Math.max(43, Math.min(95, this.baseRadius * 2.18));
    if (x < -glow || x > width + glow) return;

    const reach = Math.max(24, Math.min(55, height * 0.105));
    const roadY = height * 0.93;
    const headY = focusY - 7;
    road.save();
    if (this.ride.id === 'underpass') {
      const ceiling = height * 0.16;
      road.fillStyle = '#1c201e';
      road.fillRect(x - 1, ceiling, 2, focusY - ceiling);
      road.fillRect(x - glow * 0.17, headY, glow * 0.34, 7);
    } else {
      const poleX = x - reach;
      road.lineCap = 'round';
      road.beginPath();
      road.moveTo(poleX - reach * 0.13, roadY);
      road.lineTo(poleX, headY + reach * 0.53);
      road.quadraticCurveTo(poleX + reach * 0.02, headY - 2, x - 2, headY);
      road.strokeStyle = '#101d27';
      road.lineWidth = Math.max(2.5, reach * 0.093);
      road.stroke();
      road.strokeStyle = '#59707962';
      road.lineWidth = 1;
      road.stroke();
    }

    road.globalAlpha = dimmed ? 0.42 : 0.93;
    road.drawImage(this.lampGlow, x - glow * 0.72, roadY - 4, glow * 1.45, height * 0.13);
    road.drawImage(this.lampGlow, x - glow / 2, focusY - glow / 2, glow, glow);
    road.fillStyle = '#12222b';
    road.beginPath();
    road.ellipse(x - 1, headY + 4, glow * 0.122, glow * 0.035, 0.09, 0, Math.PI * 2);
    road.fill();
    road.fillStyle = '#ffe8af';
    road.beginPath();
    road.ellipse(x, focusY, glow * 0.088, glow * 0.026, 0.06, 0, Math.PI * 2);
    road.fill();
    road.restore();
  }

  paintRain(time) {
    const { glass, width, height } = this;
    glass.save();

    for (const bead of this.beads) {
      const y = (((bead.y + time * bead.speed) % 1.12) - 0.06) * height;
      const x = bead.x * width + Math.sin(y * 0.025 + bead.x * 30) * (bead.speed ? 5 : 0);
      const r = bead.radius;
      glass.globalAlpha = bead.alpha;

      if (bead.speed) {
        glass.beginPath();
        glass.moveTo(x + 2, y - r * 5.8);
        glass.quadraticCurveTo(x - 0.8, y - r * 2.7, x, y);
        glass.strokeStyle = '#b6e4f34b';
        glass.lineWidth = 0.55;
        glass.stroke();
      }

      glass.drawImage(this.beadStamp, x - r, y - r * 1.15, 2 * r, r * 2.3);
    }

    glass.restore();
  }

  paintScratch() {
    const { glass, focusX: x, focusY: y } = this;
    const length = this.baseRadius * 2.24;
    const scratch = glass.createLinearGradient(0, y - length, 0, y + length);
    scratch.addColorStop(0, '#c5e9ec00');
    scratch.addColorStop(0.23, '#c5e9ec89');
    scratch.addColorStop(0.75, '#c5e9ec65');
    scratch.addColorStop(1, '#c5e9ec00');
    glass.beginPath();
    glass.moveTo(x + 1.1, y - length);
    glass.quadraticCurveTo(x - 0.8, y - 6, x, y + length);
    glass.strokeStyle = scratch;
    glass.lineWidth = 1;
    glass.stroke();
  }

  traceDrop(radius) {
    const ctx = this.glass;
    const r = radius;
    ctx.beginPath();
    ctx.moveTo(-r * 0.17, -r * 1.05);
    ctx.bezierCurveTo(r * 0.45, -r * 1.13, r * 0.97, -r * 0.57, r, -r * 0.03);
    ctx.bezierCurveTo(r * 1.03, r * 0.59, r * 0.55, r * 1.05, -r * 0.03, r * 1.04);
    ctx.bezierCurveTo(-r * 0.62, r * 1.03, -r * 1.03, r * 0.48, -r * 1.01, -r * 0.03);
    ctx.bezierCurveTo(-r * 0.97, -r * 0.63, -r * 0.64, -r * 0.99, -r * 0.17, -r * 1.05);
    ctx.closePath();
  }

  paintDrop(x, y, r, stretch = 1, shine = 0) {
    const { glass: ctx, pixelRatio: ratio } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1 / Math.sqrt(stretch), stretch);
    this.traceDrop(r);

    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#153640';
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);
    ctx.save();
    ctx.scale(-1, -1);
    const sample = r * 1.46;
    ctx.drawImage(
      this.background,
      (x - sample) * ratio,
      (y - sample) * ratio,
      sample * 2 * ratio,
      sample * 2 * ratio,
      -r * 1.17,
      -r * 1.19,
      r * 2.34,
      r * 2.38,
    );
    ctx.restore();

    const volume = ctx.createRadialGradient(0, -r * 0.23, r * 0.1, 0, 0, r * 1.12);
    volume.addColorStop(0, '#b2e5f51f');
    volume.addColorStop(0.51, '#70cfe00a');
    volume.addColorStop(0.83, '#00132139');
    volume.addColorStop(0.96, '#001221c4');
    volume.addColorStop(1, '#c4edff90');
    ctx.fillStyle = volume;
    ctx.fillRect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4);

    if (shine > 0) {
      ctx.globalAlpha = shine;
      ctx.drawImage(this.lampGlow, -r * 1.85, -r * 1.85, r * 3.7, r * 3.7);
    }
    ctx.restore();

    const edge = ctx.createLinearGradient(-r, -r, r, r);
    edge.addColorStop(0, '#fffbedf5');
    edge.addColorStop(0.31, '#b1e8f8a2');
    edge.addColorStop(0.64, '#416c7f40');
    edge.addColorStop(1, '#c3edf3b5');
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(0.68, r * 0.037);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-r * 0.68, -r * 0.45);
    ctx.quadraticCurveTo(-r * 0.49, -r * 0.86, -r * 0.08, -r * 0.83);
    ctx.strokeStyle = '#effbffe0';
    ctx.lineWidth = Math.max(0.65, r * 0.043);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  satellite(slot) {
    const angles = [-2.08, 0.53, 2.66];
    const angle = angles[slot];
    const distance = this.radius(slot) + this.baseRadius * 0.55;
    return {
      x: this.focusX + Math.cos(angle) * distance,
      y: this.focusY + Math.sin(angle) * distance,
      radius: this.baseRadius * (0.16 + slot * 0.022),
    };
  }

  paintTrail(age) {
    const { glass, focusX: x, focusY: y, height } = this;
    const progress = Math.min(1, (age - SPILL_DELAY) / SPILL_TIME);
    const end = y + (height * 1.16 - y) * progress ** 2;
    glass.save();
    glass.globalAlpha = Math.max(0, 0.64 * (1 - (age - SPILL_DELAY) / 1.9));
    const trail = glass.createLinearGradient(0, y, 0, Math.max(y + 1, end));
    trail.addColorStop(0, '#bceff501');
    trail.addColorStop(0.32, '#bceff559');
    trail.addColorStop(1, '#e7f8f9a8');
    glass.beginPath();
    glass.moveTo(x, y);
    glass.bezierCurveTo(x - 3, y + (end - y) * 0.22, x + 9, y + (end - y) * 0.74, x + 3 * progress, end);
    glass.lineWidth = Math.max(2, this.baseRadius * 0.1);
    glass.strokeStyle = trail;
    glass.stroke();
    glass.restore();
  }

  paintLens(charge, merge, lastSpill, elapsed, timeToLight, hitWindow) {
    const { glass, focusX: x, focusY: y, height } = this;
    const age = merge ? elapsed - merge.time : Infinity;
    const spillAge = elapsed - lastSpill;
    const reduce = this.reducedMotion.matches;
    const moving = !reduce && age < MERGE_TIME;
    const spilling = !reduce && spillAge >= SPILL_DELAY && spillAge < SPILL_DELAY + SPILL_TIME;
    const filling = merge?.spill && age < SPILL_DELAY;
    const visibleCharge = moving ? merge.before : filling ? DROPS_PER_SPILL : charge;
    const pulseAge = Math.max(0, age - MERGE_TIME);
    const pulse = Math.exp(-pulseAge * 8) * Math.sin(Math.min(pulseAge * 16, Math.PI));
    const radius = this.radius(visibleCharge);

    this.paintScratch();
    if (!reduce && spillAge >= SPILL_DELAY && spillAge < SPILL_DELAY + 1.9) {
      this.paintTrail(spillAge);
    }

    if (spilling) {
      const progress = (spillAge - SPILL_DELAY) / SPILL_TIME;
      this.paintDrop(
        x + Math.sin(progress * 2.6) * 7,
        y + (height * 1.2 - y) * progress ** 2,
        this.radius(DROPS_PER_SPILL),
        1 + progress * 0.9,
        0.2 * (1 - progress),
      );
    }

    const replacementAge = merge?.spill && !reduce ? spillAge - SPILL_DELAY - SPILL_TIME * 0.38 : Infinity;
    if (filling || replacementAge > 0) {
      const replacementScale = Math.max(0, Math.min(1, replacementAge / 0.24));
      const lensScale = filling || moving ? 1 : Math.max(0.01, replacementScale);
      const until = Math.abs(timeToLight);
      const shine = Math.max(0, 1 - until / 0.42) * 0.66;
      this.paintDrop(
        x,
        y,
        radius * (1 + pulse * (reduce ? 0.04 : 0.28)) * lensScale,
        1 + (reduce ? 0 : pulse * 0.14),
        shine,
      );
    }

    // Anticipate the next beat even while the old drop is falling away.
    // On close pairs the new lens can still be growing when the next lamp arrives.
    if (hitWindow && timeToLight >= -hitWindow && timeToLight < 0.72) {
      glass.save();
      glass.beginPath();
      const ring = this.radius(charge) * 1.18 + (reduce ? 0 : Math.max(0, timeToLight - hitWindow) * 52);
      glass.arc(x, y, ring, 0, Math.PI * 2);
      glass.lineWidth = timeToLight <= hitWindow ? 2.6 : 1.6;
      glass.strokeStyle = timeToLight <= hitWindow ? '#fff2b7' : '#d1f3ff90';
      glass.stroke();
      glass.restore();
    }
    const firstBead = moving ? merge.before : visibleCharge;
    for (let slot = firstBead; slot < DROPS_PER_SPILL; slot++) {
      const bead = this.satellite(slot);
      if (moving && slot === merge.before) {
        const progress = (age / MERGE_TIME) ** 2;
        bead.x += (x - bead.x) * progress;
        bead.y += (y - bead.y) * progress - Math.sin(progress * Math.PI) * 9;
        this.paintDrop(bead.x, bead.y, bead.radius, 1 + progress * 0.27, progress * 0.45);
      } else if (!merge?.spill || filling || replacementAge > 0.16) {
        this.paintDrop(bead.x, bead.y, bead.radius, 1.11);
      }
    }

    if (!reduce && pulseAge < 0.34 && age >= MERGE_TIME) {
      const progress = pulseAge / 0.34;
      glass.save();
      glass.globalAlpha = 0.43 * (1 - progress) ** 2;
      glass.strokeStyle = '#ffe3aa';
      glass.lineWidth = 1.15;
      glass.beginPath();
      glass.arc(x, y, radius * (1.03 + progress * 0.49), 0, Math.PI * 2);
      glass.stroke();
      glass.restore();
    }
  }

  draw({
    state,
    elapsed,
    sceneryTime,
    ambientTime,
    charge,
    merge,
    lastSpill,
    lights,
    target,
    hitWindow,
    listening,
  }) {
    const idle = state === 'ready' || state === 'finished';
    const glassTime = idle ? ambientTime : elapsed;
    const rainTime = this.reducedMotion.matches ? 0 : glassTime;
    const drift = 0.39 + Math.sin(ambientTime * 0.23) * 0.1;
    const progress = elapsed / this.ride.duration;
    this.paintLandscape(
      idle ? drift : listening ? (1 - Math.cos(progress * Math.PI * 2)) * 0.5 : progress,
      idle ? 0 : sceneryTime,
    );

    let timeToLight = target ? target.time - elapsed : Infinity;
    if (idle) {
      const lampX = this.focusX - this.baseRadius * (1.43 + Math.sin(rainTime * 0.59) * 0.67);
      this.paintLamp(lampX);
      this.paintLamp(lampX + this.width * 0.37, true);
      timeToLight = 0.27 + Math.sin(rainTime * 0.7) * 0.09;
    } else {
      for (const light of lights) {
        this.paintLamp(this.focusX + this.lightOffset(light, elapsed), Boolean(light.judgment));
      }
    }

    this.glass.drawImage(this.background, 0, 0, this.width, this.height);
    this.paintRain(rainTime);
    if (!listening || idle) {
      this.paintLens(
        idle ? 0 : charge,
        idle ? null : merge,
        idle ? -Infinity : lastSpill,
        elapsed,
        timeToLight,
        idle ? 0 : hitWindow,
      );
    }
  }
}
