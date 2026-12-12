'use strict';

const Daydream = (() => {
  const games = {
    'scenery-hop': HopDaydream,
    'backseat-beat': BeatDaydream,
    'one-more-drop': DropDaydream,
    'rain-lens': LensDaydream,
    'rain-lens-astra': CoastDaydream,
  };
  const tours = Object.values(games).map((Game) => Game.routes.map((r, number) => ({ ...r, Game, number })));
  // In Long Drive the first five windows form one day, from the morning
  // train to the moon over the harbor. The full loop visits all 26 views.
  const journey = [
    tours[0][0],
    tours[1][1],
    tours[2][0],
    tours[3][0],
    tours[4][3],
    tours[0][1],
    tours[1][3],
    tours[1][0],
    tours[2][3],
    tours[3][1],
    tours[1][4],
    tours[0][2],
    tours[2][2],
    tours[4][0],
    tours[1][5],
    tours[0][3],
    tours[1][2],
    tours[2][1],
    tours[3][4],
    tours[4][1],
    tours[3][2],
    tours[0][4],
    tours[3][3],
    tours[2][4],
    tours[4][2],
    tours[1][6],
  ];
  const art = {};
  function loadArt(route) {
    const name = route.art;
    if (!art[name]) {
      const img = (art[name] = new Image());
      img.src =
        { underpass: 'rain-lens/assets/underpass.jpg', coast: 'rain-lens-astra/assets/coast.jpg' }[name] ||
        'arcade/scenery/' + name + '.jpg';
    }
    return art[name];
  }
  const $ = (id) => document.getElementById(id);
  const storageKey = 'backseat-daydream-v1';
  const intervals = [...$('view-interval').options].map((o) => Number(o.value));
  const arrows = ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'KeyA', 'KeyD'];
  class Ride {
    static hasView(name) {
      return journey.some((route) => route.name === name);
    }
    static scenery(name) {
      const route = journey.find((r) => r.name === name);
      if (route) route.photo = loadArt(route);
      return route;
    }
    constructor(id, host) {
      this.id = id;
      this.host = host;
      this.long = id === 'long-drive';
      this.routes = this.long ? journey : tours[Object.keys(games).indexOf(id)];
      this.canvas = $('view');
      this.ctx = this.canvas.getContext('2d', { alpha: false });
      this.dialog = $('glovebox');
      this.cancel = new AbortController();
      this.samples = new SongSamples(
        this.dialog,
        () => (this.audio.enabled ? this.levels.song / 100 : 0),
        this.cancel.signal,
      );
      this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.keys = new Set();
      this.time = 0;
      this.last = performance.now();
      this.held = false;
      this.levels = { song: 82, road: 48, play: 76 };
      this.places = {};
      this.interval = 60;
      this.pinned = {};
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        for (const key in this.levels)
          if (Number.isFinite(saved?.levels?.[key])) this.levels[key] = Road.clamp(saved.levels[key], 0, 100);
        if (saved?.places && typeof saved.places === 'object') this.places = saved.places;
        // The original game wrote 30 on every visit, even without a choice.
        // Migrate that default once. A newly chosen 30 seconds must stick.
        const seconds = saved?.viewSeconds ?? (saved?.interval === 30 ? null : saved?.interval);
        if (intervals.includes(seconds)) this.interval = seconds;
        if (saved?.pinned && typeof saved.pinned === 'object') this.pinned = saved.pinned;
      } catch {}
      this.stay = !this.long && this.pinned[id] === true;
      this.audio = new CarRadio(host.sound, this.levels);
      $('window-seat').hidden = false;
      this.resize();
      this.observe = new ResizeObserver(() => this.resize());
      this.observe.observe(this.canvas);
      this.bind();
      this.soundUI();
      const last = this.places[id];
      this.select(!this.long && Number.isInteger(last) && this.routes[last] ? last : 0);
      this.audio.unlock();
      this.canvas.focus({ preventScroll: true });
      this.frameId = requestAnimationFrame(this.frame);
    }
    save() {
      try {
        const settings = {
          places: this.places,
          levels: this.levels,
          viewSeconds: this.interval,
          pinned: this.pinned,
        };
        localStorage.setItem(storageKey, JSON.stringify(settings));
      } catch {}
    }
    resize() {
      const c = this.canvas;
      const w = Math.max(1, c.clientWidth),
        h = Math.max(1, c.clientHeight);
      if (this.w === w && this.h === h) return;
      // Rotation can interrupt a touch without delivering pointerup. Leave
      // the song, timer and run intact, including behind an open album.
      if (this.w) {
        this.release();
        this.game.resize?.(w / this.w, h / this.h);
        if (this.fade?.frame) this.fade = null;
      }
      const still = this.paused && copyView(this.ctx);
      this.w = w;
      this.h = h;
      const dpi = Math.min(2, devicePixelRatio || 1);
      c.width = Math.round(w * dpi);
      c.height = Math.round(h * dpi);
      this.ctx.setTransform(c.width / w, 0, 0, c.height / h, 0, 0);
      if (still) this.ctx.drawImage(still, 0, 0, w, h);
      this.s = Road.clamp(Math.min(h / 540, Math.max(w / 820, 0.92)), 0.69, 1.8);
      this.x = w / 2;
      this.y = h / 2;
    }
    soundUI() {
      $('drive-sound').setAttribute('aria-pressed', String(this.audio.enabled));
      $('drive-mute').textContent = this.audio.enabled ? 'Mute all' : 'Turn sound on';
    }
    toggle() {
      this.audio.enabled = !this.audio.enabled;
      if (this.audio.enabled) this.audio.unlock();
      this.audio.mix();
      if (!this.audio.enabled) this.samples.stop();
      if (this.dialog.open && !$('drive-routes').hidden) this.list();
      this.soundUI();
      this.host.setSound(this.audio.enabled);
    }
    // Gameplay uses elapsed. The song and camera use time in this view, so
    // advancing the landscape never resets a jump, stroke, or string of notes.
    get viewTime() {
      return this.elapsed - this.viewStart;
    }
    select(index, automatic = false) {
      const previous = this.route;
      this.index = (index + this.routes.length) % this.routes.length;
      const r = this.routes[this.index];
      const continuing = previous?.Game === r.Game;
      if (previous && !this.reduced) {
        // A new game dissolves the whole frame. Within a game, only the
        // background changes, so gestures never disappear under the fade.
        this.fade = continuing
          ? { route: previous, viewStart: this.viewStart, duration: this.duration, bank: this.bank }
          : { frame: copyView(this.ctx) };
        this.fade.seconds = automatic ? DISSOLVE_SECONDS : 1;
      }
      this.route = r;
      if (!continuing) {
        this.release();
        this.elapsed = 0;
        this.sparks = new Road.Sparks();
      }
      this.viewStart = this.elapsed;
      // Keep the current pan continuous if the player changes the interval.
      this.duration = this.interval;
      this.nextChange = this.elapsed + this.interval;
      r.photo = loadArt(r);
      loadArt(this.routes[(this.index + 1) % this.routes.length]);
      this.bank = null;
      this.audio.select(r, automatic);
      if (continuing) this.game.changeView?.(this);
      else this.game = new r.Game(this);
      this.places[this.id] = this.index;
      this.save();
      $('drive-game').textContent = r.Game.title;
      $('drive-name').textContent = r.name;
      $('station').setAttribute('aria-label', r.Game.title + ' · ' + r.name + '. Choose scenery');
      $('view').setAttribute('aria-label', r.Game.title + ' on ' + r.name);
      $('star-chart').hidden = r.Game !== CoastDaydream;
      if (!continuing) this.hint(r.Game.hint, 6);
    }
    hint(text, duration) {
      $('drive-hint').textContent = text;
      this.hintEnd = this.time + duration;
      $('drive-hint').classList.toggle('faded', !duration);
    }
    release() {
      // An interrupted gesture must never turn into a tap on resume.
      if (this.held) this.game?.cancel?.();
      this.keys.clear();
      this.held = false;
      this.pointer = null;
      this.keyboard = false;
    }
    frame = (now) => {
      const dt = Road.clamp((now - this.last) / 1000, 0, 0.12);
      this.last = now;
      if (this.paused && this.mixing) {
        this.mixTime += dt;
        this.audio.update(this.mixTime);
      }
      if (!this.paused) {
        this.time += dt;
        this.elapsed += dt;
        if (!this.stay && this.elapsed >= this.nextChange) {
          // A change of game on Long Drive can wait briefly for a landing or
          // a last stroke. A held button must never stall the whole journey.
          const next = (this.index + 1) % this.routes.length;
          const sameGame = this.routes[next].Game === this.route.Game;
          const finished = !this.held && !this.keys.size && this.game.readyToLeave?.(this) !== false;
          if (sameGame || finished || this.elapsed >= this.nextChange + 6) this.select(next, true);
        }
        if (this.time > this.hintEnd) $('drive-hint').classList.add('faded');
        this.audio.update(this.viewTime);
        this.ctx.save();
        Road.landscape(this);
        this.game.draw(this, dt);
        this.sparks.draw(this, dt);
        if (this.plane != null) Road.plane(this, this.time - this.plane);
        if (
          this.fade &&
          !this.fade.route &&
          !dissolveView(this.ctx, this.fade.frame, this.viewTime, this.fade.seconds)
        )
          this.fade = null;
        this.ctx.restore();
      }
      this.frameId = requestAnimationFrame(this.frame);
    };
    open(page = 'break') {
      this.release();
      this.paused = true;
      this.mixing = page === 'mix';
      this.mixTime = this.viewTime;
      this.audio.pause(!this.mixing);
      const r = this.route;
      $('drive-kicker').textContent = this.long ? 'Long Drive · ' + r.Game.title : r.Game.title;
      $('drive-title').textContent = {
        break: r.name,
        routes: 'Choose a view',
        mix: 'By the window',
        stars: 'Star chart',
      }[page];
      for (const name of ['break', 'routes', 'mix', 'stars']) $('drive-' + name).hidden = page !== name;
      $('rest-instruction').textContent = r.Game.hint + ' ' + r.Game.tip;
      $('song').textContent = '♫  ' + r.song + '  ·  ' + r.name;
      $('stay').checked = this.stay;
      $('view-interval').value = String(this.interval);
      $('view-interval').disabled = this.stay;
      if (!this.dialog.open) this.dialog.showModal();
      if (page === 'stars') {
        StarChart.show($('drive-stars'), this.game.picture, (id) => {
          this.game.pick(id, this.elapsed);
          StarChart.remember(id, this.game.count);
          this.hint(StarChart.names[id], 3);
          this.resume();
        });
      } else if (page === 'routes') this.list();
      else $(page === 'break' ? 'drive-resume' : 'song-level').focus({ preventScroll: true });
    }
    list() {
      const list = $('playlist');
      list.replaceChildren();
      this.routes.forEach((r, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-pressed', String(i === this.index));
        button.innerHTML = '<canvas width="180" height="104"></canvas><span><b></b><small></small></span>';
        button.querySelector('b').textContent = r.name;
        button.querySelector('small').textContent = (this.long ? r.Game.title + ' · ' : '') + '♫ ' + r.song;
        const image = loadArt(r),
          ctx = button.querySelector('canvas').getContext('2d');
        const paint = () => drawVista(ctx, image, r.tile, 180, 104);
        if (!paint()) image.addEventListener('load', paint, { once: true });
        button.onclick = () => {
          if (this.index !== i) this.select(i);
          this.resume();
        };
        const bpm = r.bpm ?? Radio.songs[r.song][0];
        list.append(this.samples.row(button, r, Math.min(0.94, 86 / bpm)));
      });
      list.children[this.index].querySelector('.tour-route').focus();
    }
    resume() {
      this.samples.stop();
      this.dialog.close();
      $('drive-stars').replaceChildren();
      if (this.mixing) this.audio.player.stop();
      this.mixing = false;
      this.paused = false;
      this.last = performance.now();
      this.audio.pause(false);
      this.canvas.focus({ preventScroll: true });
    }
    bind() {
      const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: this.cancel.signal });
      const click = (id, fn) => listen($(id), 'click', fn);
      click('paper-plane', () => {
        this.plane = this.time;
        this.audio.unlock();
        this.audio.note(2, 0.54, 0.12);
        this.audio.note(4, 0.5, 0.2, 0.27);
        this.audio.note(5, 0.34, 0.3, 0.57);
        this.canvas.focus({ preventScroll: true });
      });
      click('camera', () => Album.take(this));
      click('star-chart', () => this.open('stars'));
      click('last-print', () => Album.open(this));
      click('show-album', () => Album.open(this));
      click('drive-home', this.host.exit);
      click('quit-drive', this.host.exit);
      click('drive-sound', () => {
        this.toggle();
        this.canvas.focus({ preventScroll: true });
      });
      click('drive-mute', () => this.toggle());
      const changeView = (step) => {
        this.select(this.index + step);
        this.audio.unlock();
        this.canvas.focus({ preventScroll: true });
      };
      browseBySwipe($('station'), changeView, this.cancel.signal);
      click('drive-prev', () => changeView(-1));
      click('drive-next', () => changeView(1));
      click('drive-pause', () => this.open());
      click('drive-resume', () => this.resume());
      click('close-drive-page', () => this.resume());
      click('show-list', () => this.open('routes'));
      click('station', () => this.open('routes'));
      click('show-audio', () => this.open('mix'));
      click('mixer', () => this.open('mix'));
      listen(this.dialog, 'cancel', (e) => {
        e.preventDefault();
        this.resume();
      });
      listen(this.dialog, 'click', (e) => {
        if (e.target === this.dialog) this.resume();
      });
      listen($('stay'), 'change', (e) => {
        this.stay = e.target.checked;
        if (!this.long) this.pinned[this.id] = this.stay;
        $('view-interval').disabled = this.stay;
        this.nextChange = this.elapsed + this.interval;
        this.save();
      });
      listen($('view-interval'), 'change', (e) => {
        this.interval = Number(e.target.value);
        this.nextChange = this.elapsed + this.interval;
        this.save();
      });
      for (const key of Object.keys(this.levels)) {
        const input = $(key + '-level');
        input.value = this.levels[key];
        listen(input, 'input', () => {
          this.levels[key] = Number(input.value);
          this.audio.mix();
          this.save();
        });
      }
      listen(this.canvas, 'contextmenu', (e) => e.preventDefault());
      const aim = (e) => {
        const b = this.canvas.getBoundingClientRect();
        this.x = Road.clamp(e.clientX - b.left, 0, this.w);
        this.y = Road.clamp(e.clientY - b.top, 0, this.h);
      };
      listen(this.canvas, 'pointerdown', (e) => {
        if (e.button !== 0 || this.paused) return;
        if (!e.isPrimary) {
          // An extra finger can add a chord without moving the main swipe.
          if (this.touch && this.pointer != null && e.pointerType === 'touch' && this.game.chord) {
            e.preventDefault();
            const rect = this.canvas.getBoundingClientRect();
            this.game.chord(this, e.clientX - rect.left, e.clientY - rect.top);
          }
          return;
        }
        if (this.held) return;
        // Don't hide a new gesture under a still frame of the previous game.
        if (this.fade && !this.fade.route) this.fade = null;
        e.preventDefault();
        this.canvas.focus({ preventScroll: true });
        this.audio.unlock();
        this.held = true;
        this.pointer = e.pointerId;
        this.touch = e.pointerType === 'touch';
        this.canvas.setPointerCapture(e.pointerId);
        this.hintEnd = this.time;
        aim(e);
        this.game.press(this);
      });
      listen(this.canvas, 'pointermove', (e) => {
        if (this.pointer !== e.pointerId || this.paused) return;
        // Take the intermediate points too, so a quick loop on a
        // high-refresh phone doesn't lose corners between frames.
        const samples = e.getCoalescedEvents?.();
        for (const point of samples?.length ? samples : [e]) {
          aim(point);
          this.game.move?.(this);
        }
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
        listen(this.canvas, type, (e) => {
          if (e.pointerId === this.pointer) {
            if (type === 'pointerup') {
              // A fast flick can end beyond the last pointermove, especially on touchscreens.
              const { x, y } = this;
              aim(e);
              if (this.x !== x || this.y !== y) this.game.move?.(this);
              this.game.release?.(this);
            }
            this.release();
          }
        });
      listen(window, 'keydown', (e) => {
        if (Album.active || e.metaKey || e.ctrlKey || e.altKey) return;
        const k = e.code;
        if (k === 'KeyP' || (k === 'Escape' && !this.paused)) {
          e.preventDefault();
          if (!e.repeat) this.paused ? this.resume() : this.open();
          return;
        }
        if (k === 'KeyM' && !e.repeat) this.toggle();
        if (this.paused) return;
        if (k === 'KeyC' || k === 'KeyO') {
          if (!e.repeat) k === 'KeyC' ? Album.take(this) : Album.open(this);
          return;
        }
        if (arrows.includes(k)) {
          e.preventDefault();
          this.keys.add(k);
          this.hintEnd = this.time;
          this.audio.unlock();
          return;
        }
        if (e.repeat) return;
        if (this.game.key?.(this, k)) {
          this.audio.unlock();
          this.hintEnd = this.time;
          e.preventDefault();
          return;
        }
        if (k === 'BracketLeft' || k === 'BracketRight')
          this.select(this.index + (k === 'BracketLeft' ? -1 : 1));
        if (k === 'Space' && !this.held && !e.target.closest('button')) {
          e.preventDefault();
          this.held = true;
          this.keyboard = true;
          this.hintEnd = this.time;
          this.audio.unlock();
          this.game.press(this);
        }
      });
      listen(window, 'keyup', (e) => {
        this.keys.delete(e.code);
        if (e.code === 'Space' && this.keyboard) {
          this.game.release?.(this);
          this.keyboard = false;
          this.held = false;
        }
      });
      const pause = () => {
        if (!this.paused || this.mixing) this.open();
      };
      listen(window, 'blur', pause);
      listen(document, 'visibilitychange', () => {
        if (document.hidden) pause();
      });
    }
    remove() {
      Album.leave();
      this.cancel.abort();
      this.observe.disconnect();
      cancelAnimationFrame(this.frameId);
      this.audio.close();
      this.samples.stop();
      this.dialog.close();
      $('drive-stars').replaceChildren();
      $('window-seat').hidden = true;
      this.canvas.width = 1;
    }
  }
  return Ride;
})();
