'use strict';

// A photo is a frozen scene plus the last few seconds of game notes. Repainting
// it keeps local saves small and works with file:// artwork without pixel reads.
const Album = (() => {
  const $ = (id) => document.getElementById(id);
  const dialog = $('album');
  const key = 'backseat-photos-v1';
  const max = 24;
  let photos = [],
    index = 0,
    owner,
    shouldResume,
    hideTimer,
    playback;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved))
      photos = saved
        .filter((p) => p?.game && Daydream.hasView(p.name) && p.w > 0 && p.h > 0 && Array.isArray(p.notes))
        .slice(0, max);
  } catch {}
  function persist() {
    try {
      localStorage.setItem(key, JSON.stringify(photos));
      return true;
    } catch {
      return false;
    }
  }
  function capture(d) {
    const { artist, track, mist, stroke, ...game } = d.game;
    const { w, h, s, x, y, time, elapsed, duration, plane, held, keyboard, reduced } = d;
    return structuredClone({
      w,
      h,
      s,
      x,
      y,
      time,
      elapsed,
      viewTime: d.viewTime,
      fade: d.fade?.route && {
        name: d.fade.route.name,
        viewStart: d.fade.viewStart,
        duration: d.fade.duration,
        seconds: d.fade.seconds,
      },
      duration,
      plane,
      held,
      keyboard,
      reduced,
      name: d.route.name,
      date: Date.now(),
      caption: '',
      game,
      lights: track && { next: track.next, list: track.list },
      landed: artist?.landTime,
      dust: d.sparks.items,
      tempo: d.audio.tempo,
      levels: d.levels,
      notes: d.audio.history.filter((n) => n.at >= d.viewTime - 8 && n.at <= d.viewTime),
    });
  }
  function paint(photo, route) {
    if (!dialog.open || photos[index] !== photo) return;
    const d = structuredClone(photo);
    const canvas = (d.canvas = $('photo-view'));
    const scale = Math.min(2, 1540 / Math.max(d.w, d.h));
    canvas.width = Math.round(d.w * scale);
    canvas.height = Math.round(d.h * scale);
    canvas.setAttribute('aria-label', route.Game.title + ' on ' + route.name);
    const c = (d.ctx = canvas.getContext('2d'));
    c.setTransform(canvas.width / d.w, 0, 0, canvas.height / d.h, 0, 0);
    d.route = route;
    d.viewStart = d.elapsed - (d.viewTime ?? d.elapsed);
    if (d.fade) {
      d.fade.route = Daydream.scenery(d.fade.name);
      d.fade.seconds ??= 2.4; // Pictures taken before the slower dissolves.
    }
    d.keys = new Set();
    d.audio = { tempo: d.tempo, note() {} };
    d.sparks = new Road.Sparks();
    d.sparks.items = d.dust;
    const game = Object.assign(new route.Game(d), d.game);
    if (d.lights) Object.assign(game.track, d.lights);
    if (game.artist) game.artist.landTime = d.landed;
    Road.landscape(d);
    game.draw(d, 0);
    d.sparks.draw(d, 0);
    if (d.plane != null) Road.plane(d, d.time - d.plane);
  }
  function hidePrint() {
    clearTimeout(hideTimer);
    $('last-print').hidden = true;
  }
  function take(d) {
    if (photos.length >= max) {
      open(d);
      return;
    }
    const photo = capture(d);
    photos.unshift(photo);
    index = 0;
    const saved = persist();
    hidePrint();
    const print = $('last-print');
    const c = print.querySelector('canvas');
    c.width = Math.round((d.w / Math.max(d.w, d.h)) * 252);
    c.height = Math.round((d.h / Math.max(d.w, d.h)) * 252);
    c.getContext('2d').drawImage(d.canvas, 0, 0, c.width, c.height);
    print.querySelector('span').textContent = saved ? 'View album' : 'View this session';
    print.hidden = false;
    hideTimer = setTimeout(hidePrint, 3550);
    d.canvas.focus({ preventScroll: true });
  }
  function stop() {
    if (playback) {
      cancelAnimationFrame(playback.frame);
      playback.audio.close();
      playback = null;
    }
    $('play-symbol').textContent = '▶';
    $('photo-listen').style.removeProperty('--played');
    $('photo-listen').setAttribute('aria-pressed', 'false');
  }
  function listen() {
    if (playback) {
      stop();
      return;
    }
    const p = photos[index];
    const route = Daydream.scenery(p.name);
    const audio = new CarRadio(true, p.levels);
    audio.select(route);
    audio.unlock();
    if (!audio.ctx) return;
    $('play-symbol').textContent = 'Ⅱ';
    $('photo-listen').setAttribute('aria-pressed', 'true');
    const end = p.viewTime ?? p.elapsed;
    const start = Math.max(0, end - 8);
    const duration = Math.max(3, end - start + 0.9);
    const hits = p.notes.slice().sort((a, b) => a.at - b.at);
    const began = audio.ctx.currentTime;
    playback = { audio };
    const frame = () => {
      const elapsed = audio.ctx.currentTime - began,
        t = start + elapsed;
      if (elapsed >= duration || audio.ctx.state === 'closed') {
        stop();
        return;
      }
      $('photo-listen').style.setProperty('--played', (elapsed / duration) * 100 + '%');
      if (audio.ctx.state === 'running') {
        audio.update(t);
        while (hits.length && hits[0].at <= t + 0.09) {
          const n = hits.shift();
          audio.playNote(n, Math.max(0, n.at - t));
        }
      }
      playback.frame = requestAnimationFrame(frame);
    };
    frame();
  }
  function confirmRemoval(value) {
    $('photo-remove').hidden = value;
    $('photo-confirm').hidden = !value;
  }
  function show(next) {
    stop();
    confirmRemoval(false);
    const n = photos.length;
    $('album-empty').hidden = !!n;
    $('album-page').hidden = !n;
    $('photo-number').textContent = '';
    $('album-message').hidden = n < max;
    if (n >= max)
      $('album-message').textContent = 'The album is full. Remove a photo to make room for another.';
    if (!n) return;
    index = (next + n) % n;
    const photo = photos[index],
      route = Daydream.scenery(photo.name);
    $('photo-number').textContent = index + 1 + ' / ' + n;
    $('photo-prev').disabled = $('photo-next').disabled = n === 1;
    $('photo-date').textContent = new Date(photo.date).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    $('photo-title').textContent = photo.name;
    $('photo-note').value = photo.caption;
    $('photo-song').textContent = route.song;
    $('photo-listen').setAttribute('aria-label', 'Listen to ' + route.song + ' and the notes you played');
    $('photo-game').textContent = route.Game.title;
    const images = [route.photo];
    if (photo.fade) images.push(Daydream.scenery(photo.fade.name)?.photo);
    const waiting = images.filter((img) => img && !img.naturalWidth);
    if (!waiting.length) paint(photo, route);
    for (const img of waiting) img.addEventListener('load', () => paint(photo, route), { once: true });
  }
  function open(d) {
    hidePrint();
    owner = d;
    shouldResume = !!d && !d.paused;
    if (shouldResume) {
      d.release();
      d.paused = true;
      d.audio.pause(true);
    }
    dialog.showModal();
    show(0);
    $('album-close').focus({ preventScroll: true });
  }
  function close(resume = true) {
    stop();
    dialog.close();
    if (owner && shouldResume && resume) owner.resume();
    owner = null;
  }
  $('gallery').onclick = () => open();
  $('photo-note').oninput = (e) => {
    photos[index].caption = e.target.value;
  };
  $('photo-note').onchange = () => persist();
  $('photo-listen').onclick = listen;
  browseBySwipe($('photo-view'), (step) => {
    if (photos.length > 1) show(index + step);
  });
  $('photo-next').onclick = () => show(index + 1);
  $('photo-prev').onclick = () => show(index - 1);
  $('photo-remove').onclick = () => {
    confirmRemoval(true);
    $('photo-keep').focus();
  };
  $('photo-keep').onclick = () => confirmRemoval(false);
  $('photo-delete').onclick = () => {
    photos.splice(index, 1);
    persist();
    show(Math.max(0, index - 1));
    $('album-close').focus();
  };
  $('album-close').onclick = () => close();
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) close();
  };
  dialog.onkeydown = (e) => {
    e.stopPropagation();
    if (e.target === $('photo-note')) {
      if (e.key === 'Enter') e.target.blur();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      show(index + (e.key === 'ArrowRight' ? 1 : -1));
    }
    if (e.code === 'KeyM') stop();
    if (e.code === 'KeyO' && !e.repeat) close();
  };
  return {
    get active() {
      return dialog.open;
    },
    open,
    take,
    stop,
    leave() {
      hidePrint();
      if (dialog.open) close(false);
    },
  };
})();
