'use strict';

// Cover a canvas with a whole photo or one cell of a 2×2 scenery sheet.
// Inset the source rect to prevent neighboring tiles bleeding in on high-DPI screens.
function drawVista(c, image, tile, w, h, pan = 0.5, zoom = 1, vertical = 0.5) {
  if (!image?.naturalWidth || !w || !h) return false;
  const tiled = Number.isInteger(tile);
  const sw = image.naturalWidth / (tiled ? 2 : 1),
    sh = image.naturalHeight / (tiled ? 2 : 1);
  const inset = tiled ? 3 : 0;
  const scale = Math.max((w * zoom) / (sw - 2 * inset), h / (sh - 2 * inset));
  const sx = (tiled ? (tile % 2) * sw : 0) + inset + (sw - 2 * inset - w / scale) * pan;
  const sy = (tiled ? Math.floor(tile / 2) * sh : 0) + inset + (sh - 2 * inset - h / scale) * vertical;
  c.drawImage(image, sx, sy, w / scale, h / scale, 0, 0, w, h);
  return true;
}

// Reuse one canvas during each dissolve so both views can keep moving.
const DISSOLVE_SECONDS = 4;
function copyView(ctx, frame = document.createElement('canvas')) {
  if (frame.width !== ctx.canvas.width) frame.width = ctx.canvas.width;
  if (frame.height !== ctx.canvas.height) frame.height = ctx.canvas.height;
  frame.getContext('2d').drawImage(ctx.canvas, 0, 0);
  return frame;
}
function dissolveView(ctx, previous, seconds, duration = DISSOLVE_SECONDS) {
  const t = Math.min(1, Math.max(0, seconds / duration));
  if (t >= 1) return false;
  ctx.save();
  ctx.resetTransform();
  ctx.globalAlpha = 1 - t * t * (3 - 2 * t);
  ctx.drawImage(previous, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  return true;
}

// Classic keeps the selected course, its scoring clock, and its soundtrack.
// Use the round's own clock so a paused view stays exactly where it was.
class ScenicBackdrop {
  constructor(routes) {
    this.routes = routes;
  }
  draw(ctx, first, elapsed, interval, reduced, paint) {
    const start = this.routes.indexOf(first);
    const view = (i) => (i === 0 ? first : this.routes[(start + i) % this.routes.length]);
    const step = Math.floor(elapsed / interval);
    const age = elapsed - step * interval;
    if (step > 0 && !reduced && age < DISSOLVE_SECONDS) {
      paint(view(step - 1));
      this.previous = copyView(ctx, this.previous);
    } else this.previous = undefined;
    paint(view(step));
    if (this.previous) dissolveView(ctx, this.previous, age);
  }
}

// The same short audition works in both scenery lists. Only the route button
// starts a ride. Listening never changes the selection or unlocks a route.
class SongSamples {
  constructor(dialog, level, signal) {
    this.level = level;
    dialog.addEventListener('close', () => this.stop(), { signal });
  }
  row(button, route, rate = 1) {
    const row = document.createElement('div');
    row.className = 'song-option';
    button.classList.add('tour-route');
    row.append(button);
    if (!this.level() || !(window.AudioContext || window.webkitAudioContext)) return row;
    const listen = document.createElement('button');
    listen.type = 'button';
    listen.className = 'song-preview';
    listen.title = 'Listen to ' + route.song;
    listen.setAttribute('aria-label', listen.title);
    listen.setAttribute('aria-pressed', 'false');
    listen.textContent = '▶';
    listen.onclick = () => {
      const same = listen === this.playing;
      this.stop();
      if (same || !this.level()) return;
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      let ctx;
      try {
        ctx = new AudioEngine();
      } catch {
        return;
      }
      const mix = ctx.createGain();
      mix.gain.value = this.level() * 0.44;
      mix.connect(ctx.destination);
      const player = new Radio.Player();
      player.start(route.chords ? route : route.song, rate);
      listen.setAttribute('aria-pressed', 'true');
      listen.textContent = 'Ⅱ';
      this.playing = listen;
      let frame;
      const end = () => {
        cancelAnimationFrame(frame);
        player.stop();
        setTimeout(() => ctx.close().catch(() => {}), 230);
        listen.setAttribute('aria-pressed', 'false');
        listen.textContent = '▶';
      };
      this.end = end;
      const start = ctx.currentTime;
      const update = () => {
        if (this.playing !== listen) return;
        const t = ctx.currentTime - start;
        if (t > 9 || !listen.isConnected || !document.hasFocus() || !this.level()) {
          this.stop();
          return;
        }
        player.update(ctx, mix, t);
        frame = requestAnimationFrame(update);
      };
      ctx
        .resume()
        .then(() => {
          if (this.end === end) update();
        })
        .catch(() => {
          if (this.end === end) this.stop();
        });
    };
    row.append(listen);
    return row;
  }
  stop() {
    this.end?.();
    this.end = null;
    this.playing = null;
  }
}

// Swiping the label browses the list. Leave the glass itself to the game.
// Capture the pointer so a swipe can finish outside a narrow button.
function browseBySwipe(surface, step, signal) {
  const options = { signal };
  let start,
    swiped = false;
  surface.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      swiped = false;
      start = e;
      surface.setPointerCapture(e.pointerId);
    },
    options,
  );
  surface.addEventListener(
    'pointerup',
    (e) => {
      if (start?.pointerId !== e.pointerId) return;
      const dx = e.clientX - start.clientX,
        dy = e.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) >= 32 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        swiped = true;
        step(dx < 0 ? 1 : -1);
      }
    },
    options,
  );
  surface.addEventListener(
    'lostpointercapture',
    (e) => {
      if (start?.pointerId === e.pointerId) start = null;
    },
    options,
  );
  surface.addEventListener(
    'click',
    (e) => {
      if (swiped && e.detail) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
      swiped = false;
    },
    { signal, capture: true },
  );
}

// The games own their rules and unlocks. The picker owns navigation and local
// per-route records, separate from each game's existing all-time high score.
class RoutePicker {
  constructor({ key, count, describe, select, initial, fallback = 0, light = false, persistent = true }) {
    this.key = key + '-routes-v1';
    this.count = count;
    this.describe = describe;
    this.select = select;
    this.records = {};
    this.persistent = persistent;
    let last = fallback;
    try {
      const saved = persistent && JSON.parse(localStorage.getItem(this.key));
      if (saved?.records && typeof saved.records === 'object') this.records = saved.records;
      if (Number.isInteger(saved?.index)) last = saved.index;
    } catch {}
    this.root = document.getElementById('routes');
    this.root.className = 'tour' + (light ? ' tour-light' : '');
    this.root.innerHTML = `
      <button type="button" aria-label="Previous route" class="tour-prev">‹</button>
      <button type="button" class="tour-current" aria-haspopup="dialog" title="Choose a route">
        <canvas width="144" height="84" aria-hidden="true"></canvas>
        <span aria-live="polite"><strong></strong><small></small></span>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 5l6 6 6-6"/></svg>
      </button>
      <button type="button" aria-label="Next route" class="tour-next">›</button>`;
    this.current = this.root.querySelector('.tour-current');
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'tour-dialog' + (light ? ' tour-light' : '');
    this.dialog.setAttribute('aria-labelledby', 'tour-title');
    this.dialog.innerHTML = `<div class="tour-head"><h2 id="tour-title">Choose a route</h2>
      <button type="button" aria-label="Close routes">×</button></div><div class="tour-cards"></div>`;
    document.body.append(this.dialog);
    this.samples = new SongSamples(this.dialog, () =>
      document.getElementById('sound')?.getAttribute('aria-pressed') === 'true' ? 1 : 0,
    );
    this.dialog.addEventListener('close', () => this.previews?.disconnect());
    this.dialog.querySelector('button').onclick = () => this.dialog.close();
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.dialog.close();
    });
    browseBySwipe(this.current, (step) => this.move(step));
    this.current.onclick = () => this.open();
    this.root.querySelector('.tour-prev').onclick = () => this.move(-1);
    this.root.querySelector('.tour-next').onclick = () => this.move(1);
    document.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey || !this.root.getClientRects().length) return;
      if (this.dialog.open) {
        const cards = this.dialog.querySelector('.tour-cards');
        const columns = getComputedStyle(cards).gridTemplateColumns.split(' ').length;
        const step = { ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1 }[event.code];
        if (!step) return;
        event.preventDefault();
        const index = Array.from(cards.children).indexOf(document.activeElement.closest('.song-option'));
        if (index < 0) cards.children[this.index].querySelector('.tour-route').focus();
        else cards.children[this.adjacent(step, index)].querySelector('.tour-route').focus();
        return;
      }
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
        event.preventDefault();
        this.move(event.code === 'ArrowLeft' ? -1 : 1);
      }
    });
    const requested = initial ?? last;
    this.index = requested >= 0 && requested < count && !describe(requested).lock ? requested : 0;
    this.render();
  }
  save() {
    if (!this.persistent) return;
    try {
      localStorage.setItem(this.key, JSON.stringify({ index: this.index, records: this.records }));
    } catch {}
  }
  record(points, completed) {
    const old = this.records[this.index];
    this.records[this.index] = {
      best: Math.max(old?.best || 0, points),
      completed: !!(completed || old?.completed),
    };
    this.save();
    this.render();
  }
  adjacent(step = 1, index = this.index) {
    for (let n = 1; n < this.count; n++) {
      const i = (((index + n * step) % this.count) + this.count) % this.count;
      if (!this.describe(i).lock) return i;
    }
    return index;
  }
  move(step) {
    this.go(this.adjacent(step));
  }
  go(i) {
    if (i < 0 || i >= this.count || this.describe(i).lock) return;
    this.index = i;
    this.save();
    this.render();
    this.select(i);
  }
  thumbnail(canvas, route) {
    const c = canvas.getContext('2d');
    const { width: w, height: h } = canvas;
    const image = route.image && document.getElementById(route.image);
    const paint = () => drawVista(c, image, route.tile, w, h, route.focus);
    if (image && paint()) return;
    const grad = c.createLinearGradient(0, 0, 0, h);
    const colors = route.colors || ['#446479', '#dd9b75', '#24455e'];
    colors.forEach((color, i) => grad.addColorStop(i / 2, color));
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff1bb';
    c.beginPath();
    c.arc(w * 0.68, h * 0.38, h * 0.18, 0, 2 * Math.PI);
    c.fill();
    for (let i = 0; i < 3; i++) {
      c.fillStyle = colors[2];
      c.globalAlpha = 0.45 + i * 0.24;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x++) c.lineTo(x, h * (0.58 + i * 0.12 + 0.09 * Math.sin(x * 0.05 + i * 2)));
      c.lineTo(w, h);
      c.fill();
    }
    c.globalAlpha = 1;
    if (image && !image.complete)
      image.addEventListener(
        'load',
        () => {
          if (
            canvas.isConnected &&
            (!this.current.contains(canvas) || this.describe(this.index).image === route.image)
          ) {
            if (this.current.contains(canvas)) this.render();
            else paint();
          }
        },
        { once: true },
      );
  }
  render() {
    const route = this.describe(this.index);
    this.thumbnail(this.current.querySelector('canvas'), route);
    this.current.querySelector('strong').textContent = route.name;
    this.current.querySelector('small').textContent = route.detail;
    this.current.setAttribute('aria-label', 'Choose a route. ' + route.name + ', ' + route.detail);
  }
  open() {
    const cards = this.dialog.querySelector('.tour-cards');
    cards.replaceChildren();
    // Long-running Drop saves can have hundreds of rides. Paint only nearby previews.
    if (this.count > 20 && window.IntersectionObserver) {
      this.previews = new IntersectionObserver(
        (entries) => {
          for (const { target, isIntersecting } of entries)
            if (isIntersecting) {
              this.thumbnail(target, this.describe(Number(target.dataset.index)));
              this.previews.unobserve(target);
            }
        },
        { root: this.dialog, rootMargin: '100px' },
      );
    }
    for (let i = 0; i < this.count; i++) {
      const route = this.describe(i),
        record = this.records[i];
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(i === this.index));
      button.disabled = !!route.lock;
      button.innerHTML =
        '<canvas width="216" height="126"></canvas><span><strong></strong><small></small><small class="tour-music"></small></span>';
      const canvas = button.querySelector('canvas');
      if (this.previews) {
        canvas.dataset.index = i;
        this.previews.observe(canvas);
      } else this.thumbnail(canvas, route);
      button.querySelector('strong').textContent = route.name + (record?.completed ? ' ✓' : '');
      button.querySelector('small').textContent =
        route.lock || route.detail + (record?.best ? ' · Best ' + record.best.toLocaleString() : '');
      button.querySelector('.tour-music').textContent = '♫  ' + route.song;
      button.onclick = () => {
        this.dialog.close();
        this.go(i);
        document.querySelector('#start,#begin')?.focus({ preventScroll: true });
      };
      cards.append(this.samples.row(button, route));
    }
    this.dialog.showModal();
    cards.children[this.index].querySelector('.tour-route').focus();
  }
}
