'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    shell = $('game');
  const scene = new DropScene($('scene')),
    sound = new DropSound();
  const storageKey = 'one-more-drop:v1';
  let profile = { best: 0, unlocked: 1, sound: true };
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved === 'object') {
      profile.best = Number.isFinite(saved.best) ? Math.max(0, Math.floor(saved.best)) : 0;
      profile.unlocked = Number.isFinite(saved.unlocked)
        ? DropCore.clamp(Math.floor(saved.unlocked), 1, 999)
        : 1;
      profile.sound = saved.sound !== false;
    }
  } catch {
    /* The game also works when browser storage is unavailable. */
  }
  let run,
    state = 'home',
    ride = 1,
    lastTime = 0;
  let drag = null,
    toastAnimation = null,
    held = new Set();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function preview(index) {
    ride = index + 1;
    run = new DropCore.Run(ride);
    scene.reset(ride);
    $('ride-label').textContent =
      'RIDE ' + String(ride).padStart(2, '0') + ' · ' + DropCore.routeFor(ride).name.toUpperCase();
  }
  const picker = new RoutePicker({
    key: 'one-more-drop',
    fallback: profile.unlocked - 1,
    count: Math.max(DropCore.routes.length, profile.unlocked),
    describe(index) {
      const route = DropCore.routeFor(index + 1);
      return {
        ...route,
        name: index + 1 + ' · ' + route.name,
        image: route.tile == null ? null : 'atlas',
        detail:
          'Size ' +
          DropCore.goalFor(index + 1) +
          ' · ' +
          (index < 2 ? 'Easy' : index < 4 ? 'Steady' : 'Fast'),
      };
    },
    select: preview,
  });
  preview(picker.index);
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(profile));
    } catch {}
  }
  function updateSound() {
    sound.enabled = profile.sound;
    $('sound').setAttribute('aria-pressed', String(profile.sound));
    $('sound').setAttribute('aria-label', profile.sound ? 'Turn sound off' : 'Turn sound on');
    sound.sync(state === 'playing' || state === 'result');
  }
  function setState(next) {
    state = next;
    shell.dataset.state = next;
    for (const id of ['home', 'paused', 'result']) $(id).hidden = id !== next;
    $('hud').hidden = $('journey').hidden = next !== 'playing' && next !== 'paused';
    $('pause').hidden = next !== 'playing';
    $('play-hint').hidden = next !== 'playing' || run.elapsed > 4;
    held.clear();
    drag = null;
    sound.sync(next === 'playing' || next === 'result');
    if (next !== 'playing') {
      sound.music.stop();
      toastAnimation?.cancel();
      $('toast').textContent = '';
    }
  }
  function announce(text) {
    $('announcement').textContent = text;
  }
  function toast(text) {
    toastAnimation?.cancel();
    $('toast').textContent = text;
    toastAnimation = $('toast').animate(
      [
        { opacity: 0, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'translateY(0)', offset: 0.15 },
        { opacity: 1, offset: 0.75 },
        { opacity: 0, transform: 'translateY(-8px)' },
      ],
      { duration: reduced ? 1700 : 1500, fill: 'both' },
    );
  }
  function display() {
    $('score').textContent = run.score.toLocaleString();
    $('mass').textContent = run.mass;
    const target = run.goal + Math.min(run.stars, 2) * 12;
    $('goal').textContent = target;
    $('star-label').textContent =
      '✦'.repeat(run.stars) +
      '✧'.repeat(3 - run.stars) +
      (run.stars === 3 ? '  MAX' : run.stars ? '  NEXT' : '  SIZE');
    $('star-label').setAttribute(
      'aria-label',
      run.stars + ' stars, ' + (run.stars === 3 ? 'maximum' : 'next at size ' + target),
    );
    $('size-fill').style.transform = `scaleX(${Math.min(1, run.mass / target)})`;
    $('size-fill')
      .closest('.size')
      .classList.toggle('reached', run.mass >= run.goal);
    $('combo').textContent =
      run.magnet > 0
        ? `MAGNET · ${run.magnet.toFixed(1)}s`
        : run.chain >= 6
          ? `×${run.multiplier} FLOW · ${run.chain} IN A ROW`
          : run.chain > 1
            ? `${run.chain} IN A ROW`
            : 'FIND YOUR FLOW';
    const progress = run.distance / DropCore.LENGTH;
    $('journey-fill').style.transform = `scaleX(${progress})`;
    $('distance').textContent = Math.floor(progress * 100) + '%';
    $('play-hint').hidden = state !== 'playing' || run.elapsed > 4;
  }
  function start() {
    preview(picker.index);
    sound.init();
    sound.music.start(
      DropCore.routeFor(ride).song,
      1 + Math.min(0.12, Math.floor((ride - 1) / DropCore.routes.length) * 0.04),
    );
    setState('playing');
    display();
    lastTime = performance.now();
    document.activeElement?.blur();
    announce(`Ride ${ride}. Tap or drag to steer. Reach size ${run.goal} before the sill.`);
  }
  function finish() {
    const won = run.mass >= run.goal,
      newBest = run.score > profile.best;
    profile.best = Math.max(profile.best, run.score);
    if (won) profile.unlocked = Math.max(profile.unlocked, Math.min(999, ride + 1));
    picker.count = Math.max(picker.count, profile.unlocked);
    picker.record(run.score, won);
    save();
    window.reportRecord?.(profile.best, picker.count + ' rides open', run.stars === 3);
    $('best').textContent = profile.best.toLocaleString();
    $('result-eyebrow').textContent = newBest
      ? 'A NEW PERSONAL BEST'
      : won
        ? 'A WINDOW WELL TRAVELLED'
        : 'AT THE END OF THE WINDOW';
    $('result-title').innerHTML = won ? 'What a<br><em>little rush.</em>' : 'So close.<br><em>One more?</em>';
    $('stars').replaceChildren(
      ...Array.from({ length: 3 }, (_, i) => {
        const star = document.createElement('span');
        star.textContent = '✦';
        star.className = i < run.stars ? 'earned' : '';
        return star;
      }),
    );
    $('stars').setAttribute('aria-label', `${run.stars} of 3 stars`);
    $('final-score').textContent = run.score.toLocaleString();
    $('final-size').textContent = `${run.mass} / ${run.goal}`;
    $('final-chain').textContent = run.bestChain;
    $('final-best').textContent = profile.best.toLocaleString();
    $('result-message').textContent =
      run.stars === 3
        ? 'A perfect little storm. You found your flow.'
        : won
          ? `${run.goal + 12 * run.stars - run.mass} more size for the next star.`
          : `${run.goal - run.mass} more size would do it. Follow the trail of beads.`;
    $('next').hidden = !won || ride >= 999;
    setState('result');
    sound.finish(won);
    $('again').focus({ preventScroll: true });
    announce(
      `${won ? 'Goal reached.' : 'Ride complete.'} ${run.score} points. Size ${run.mass} of ${run.goal}. ${run.stars} stars.`,
    );
  }
  function pause() {
    if (state !== 'playing') return;
    setState('paused');
    $('resume').focus({ preventScroll: true });
    announce('Game paused.');
  }
  function resume() {
    if (state !== 'paused') return;
    sound.init();
    setState('playing');
    lastTime = performance.now();
    document.activeElement?.blur();
    announce('Keep flowing.');
  }
  function toggleSound() {
    profile.sound = !profile.sound;
    if (profile.sound) sound.init();
    save();
    updateSound();
  }
  $('start').addEventListener('click', () => start());
  $('again').addEventListener('click', () => start());
  for (const button of document.querySelectorAll('.choose-route')) {
    button.addEventListener('click', () => {
      preview(picker.index);
      setState('home');
      picker.open();
    });
  }
  $('restart').addEventListener('click', () => start());
  $('next').addEventListener('click', () => {
    picker.go(ride);
    start();
  });
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('sound').addEventListener('click', toggleSound);
  function axis(event) {
    return scene.wide ? event.clientY : event.clientX;
  }
  shell.addEventListener('pointerdown', (event) => {
    if (state !== 'playing' || event.target.closest('button') || !event.isPrimary || event.button !== 0)
      return;
    event.preventDefault();
    drag = { id: event.pointerId, offset: run.x - scene.lane(event), start: axis(event), dragged: false };
    shell.setPointerCapture(event.pointerId);
  });
  shell.addEventListener('pointermove', (event) => {
    if (state === 'playing' && drag && drag.id === event.pointerId) {
      event.preventDefault();
      if (Math.abs(axis(event) - drag.start) > 6) drag.dragged = true;
      if (drag.dragged) run.steer(scene.lane(event) + drag.offset);
    }
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    if (event.type === 'pointerup' && state === 'playing') {
      // Taps name a destination. A drag can begin anywhere without a jump.
      const moved = drag.dragged || Math.abs(axis(event) - drag.start) > 6;
      run.steer(scene.lane(event) + (moved ? drag.offset : 0));
    }
    drag = null;
  }
  shell.addEventListener('pointerup', release);
  shell.addEventListener('pointercancel', release);
  shell.addEventListener('lostpointercapture', release);
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || picker.dialog.open) return;
    const direction = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD'].includes(
      event.code,
    );
    if (direction && state === 'playing') {
      event.preventDefault();
      held.add(event.code);
    }
    if (event.repeat) return;
    if (event.code === 'KeyM') toggleSound();
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (state === 'playing') pause();
      else if (state === 'paused') resume();
    }
    if (event.code === 'Space' && !event.target.closest('button, a, select')) {
      event.preventDefault();
      if (state === 'home' || state === 'result') start();
      else if (state === 'paused') resume();
      else pause();
    }
  });
  document.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause();
      sound.sync(false);
    } else sound.sync(state === 'playing' || state === 'result');
  });
  new ResizeObserver(() => {
    drag = null;
    scene.resize();
    $('play-hint').textContent = scene.wide
      ? 'Slide up or down to follow the dots'
      : 'Slide left or right to follow the dots';
    $('steer').textContent = scene.wide
      ? 'Tap or slide up and down. Avoid the red patches.'
      : 'Tap or slide sideways. Avoid the red patches.';
  }).observe(shell);
  $('best').textContent = profile.best ? profile.best.toLocaleString() : '—';
  if (profile.best) window.reportRecord?.(profile.best, picker.count + ' rides open');
  updateSound();
  display();
  function frame(now) {
    const dt = Math.min(Math.max((now - (lastTime || now)) / 1000, 0), 0.05);
    lastTime = now;
    if (state === 'playing') {
      const direction =
        Number(held.has('ArrowRight') || held.has('ArrowDown') || held.has('KeyD')) -
        Number(held.has('ArrowLeft') || held.has('ArrowUp') || held.has('KeyA'));
      if (direction) run.steer(run.targetX + direction * dt * 330);
      if (sound.enabled) sound.music.update(sound.ctx, sound.master, run.elapsed);
      const events = run.step(dt);
      for (const event of events) {
        scene.event(event);
        if (event.type === 'merge') {
          sound.merge(event.chain, event.value === 3);
          if (event.chain === 6 || event.chain === 12 || event.chain === 18)
            toast(`IN THE FLOW · ×${event.multiplier}`);
          if (event.value === 3 && event.chain < 6) toast('A LITTLE GOLD · +3 SIZE');
        }
        if (event.type === 'magnet') {
          sound.merge(12, true);
          toast('MAGNET · 2.5 SECONDS');
        }
        if (event.type === 'hit') {
          sound.hit();
          toast(`DRY PATCH · −${event.lost} SIZE`);
        }
        if (event.type === 'goal') {
          toast('SIZE GOAL REACHED ✦');
          announce('Size goal reached. Keep growing for more stars.');
        }
        if (event.type === 'finish') finish();
      }
      display();
    }
    if (state !== 'paused' && !document.hidden) scene.update(dt, run, state === 'playing');
    scene.draw(run, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
