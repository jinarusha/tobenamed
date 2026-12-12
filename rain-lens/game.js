'use strict';

(() => {
  const format = new Intl.NumberFormat();
  const byId = (id) => document.getElementById(id);
  const cockpit = document.querySelector('.cockpit');
  const viewport = byId('window');
  const soundButton = byId('sound');
  const modeButton = byId('mode');
  const start = byId('start');
  const watch = byId('watch');
  const pause = byId('pause');
  const resume = byId('resume');
  const replay = byId('replay');
  const next = byId('next');
  const panels = { ready: byId('ready'), paused: byId('paused'), finished: byId('finished') };
  const progress = byId('progress');
  const timeReadout = byId('time');
  const announcement = byId('announcement');
  const judgment = byId('judgment');
  const scene = new RainScene(byId('scene'));

  function readPreference(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Postcards and scores still work for the current session in sandboxed previews.
    }
  }

  const sound = new RainSound(readPreference('rain-lens-sound') !== 'off');
  const visited = new Set((readPreference('rain-lens-postcards') || '').split(',').filter(Boolean));
  const bestScores = new Map(RIDES.map((ride) => [ride.id, Number(readPreference(bestKey(ride))) || 0]));
  const openedAt = performance.now();
  let preferredMode = readPreference('rain-lens-mode') === 'precision' ? 'precision' : 'drift';
  let state = 'ready';
  let mode = preferredMode;
  let ride = RIDES[0];
  let startedAt = 0;
  let elapsed = 0;
  let loops = 0;
  let driftHold = null;
  let lights = [];
  let nextLight = 0;
  let score = 0;
  let streak = 0;
  let longestStreak = 0;
  let catches = 0;
  let spills = 0;
  let charge = 0;
  let lastMerge = null;
  let lastSpill = -Infinity;
  let feedbackAnimation = null;
  let redraw = true;

  function bestKey(currentRide) {
    return 'rain-lens-precision-' + currentRide.id;
  }

  function formatTime(seconds) {
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  const picker = new RoutePicker({
    key: 'rain-lens',
    count: RIDES.length,
    describe(i) {
      const route = RIDES[i];
      const previous = RIDES.find((r) => r.id === route.requires);
      return {
        ...route,
        image: route.tile == null ? route.id + '-scene' : 'atlas',
        detail: formatTime(Math.round(route.duration)) + ' · ' + route.lamps.length + ' lights',
        lock: previous && !visited.has(previous.id) ? 'Finish ' + previous.name : null,
      };
    },
    select: (i) => selectRide(RIDES[i]),
  });
  // Carry existing postcards and personal bests into the route album.
  RIDES.forEach((route, i) => {
    if (visited.has(route.id)) picker.records[i] = { completed: true, best: bestScores.get(route.id) };
  });

  function updateRoutes() {
    if (visited.size)
      window.reportRecord?.(
        Math.max(...bestScores.values()),
        visited.size + '/' + RIDES.length + ' postcards · Precision best',
        visited.size >= 3,
      );
    picker.render();
    watch.hidden = !visited.has(ride.id);
  }

  function selectRide(selected) {
    ride = selected;
    cockpit.dataset.route = ride.id;
    scene.ride = ride;
    updateRoutes();
    redraw = true;
  }

  function showState(nextState) {
    state = nextState;
    if (state !== 'playing') setHold(null);
    cockpit.dataset.state = nextState;
    cockpit.dataset.mode = mode;
    for (const [name, panel] of Object.entries(panels)) panel.hidden = name !== nextState;
    const active = nextState === 'playing' || nextState === 'paused';
    const listening = active && mode === 'window-seat';
    const precision = active && mode === 'precision';
    byId('readouts').hidden = !precision;
    byId('arrangement').hidden = !active || listening;
    refreshTrack();
    byId('time').hidden = !precision;
    byId('progress-track').hidden = listening;
    byId('input-hint').hidden = listening;
    byId('listening-hint').hidden = !listening;
    modeButton.hidden = nextState !== 'ready';
    pause.hidden = !active;
    pause.setAttribute('aria-label', nextState === 'paused' ? 'Resume ride' : 'Pause ride');
    pause.title = nextState === 'paused' ? 'Resume' : 'Pause';
    viewport.setAttribute('aria-label', active ? ride.name + ' game window' : 'Rain Lens game window');
    redraw = true;
  }

  function refreshTrack() {
    const next = spills % 2 ? 'Bass' : 'Keys';
    byId('arrangement').textContent = '● '.repeat(charge) + '○ '.repeat(3 - charge) + '  ' + next + ' next';
  }

  function updateReadouts() {
    byId('score').textContent = format.format(score);
    byId('streak').textContent = streak;
  }

  function updateClock() {
    const seconds = formatTime(Math.ceil(ride.duration - elapsed));
    progress.style.transform = 'scaleX(' + elapsed / ride.duration + ')';
    if (timeReadout.textContent !== seconds) timeReadout.textContent = seconds;
  }

  function updateSoundButton() {
    soundButton.setAttribute('aria-pressed', sound.enabled);
    soundButton.querySelector('.sound-text').textContent = sound.enabled ? 'Sound on' : 'Sound off';
  }

  function updateModeButton() {
    const precision = preferredMode === 'precision';
    modeButton.setAttribute('aria-pressed', precision);
    modeButton.textContent = precision ? 'Precision' : 'Drift';
    byId('instructions').textContent = precision
      ? 'Tap on the beat for points. Center each light for a perfect catch.'
      : 'Tap on a light or hold to catch a few. Three catches change the music.';
    byId('input-hint').querySelector('.touch-hint').textContent = precision
      ? 'Tap the glass to catch a light'
      : 'Tap or hold to catch lights';
    modeButton.title = precision ? 'Switch to Drift mode' : 'Switch to Precision mode';
  }

  function clearFeedback() {
    feedbackAnimation?.cancel();
    judgment.textContent = '';
  }

  function feedback(message, tone) {
    clearFeedback();
    announcement.textContent = message;
    judgment.textContent = message;
    judgment.dataset.tone = tone;
    const still = scene.reducedMotion.matches;
    feedbackAnimation = judgment.animate(
      [
        { opacity: 0, translate: still ? '0' : '0 4px' },
        { opacity: 1, translate: '0', offset: 0.15 },
        { opacity: 1, translate: '0', offset: 0.65 },
        { opacity: 0, translate: still ? '0' : '0 -8px' },
      ],
      { duration: 820, easing: 'ease-out', fill: 'both' },
    );
  }

  function startRide(listening = false) {
    if (state === 'playing' || state === 'paused' || (listening && !visited.has(ride.id))) return;
    mode = listening ? 'window-seat' : preferredMode;
    lights = ride.lamps.map((light) => ({ ...light, judgment: null }));
    nextLight = 0;
    elapsed = 0;
    loops = 0;
    score = 0;
    streak = 0;
    longestStreak = 0;
    catches = 0;
    spills = 0;
    charge = 0;
    lastMerge = null;
    lastSpill = -Infinity;
    clearFeedback();
    updateReadouts();
    updateClock();
    showState('playing');
    startedAt = performance.now();
    sound.beginRide(ride, listening);
    announcement.textContent =
      ride.name + (listening ? '. Window Seat.' : '. Tap when the light crosses the drop.');
    viewport.focus({ preventScroll: true });
  }

  function nextRide() {
    return RIDES[RIDES.indexOf(ride) + 1];
  }

  function finishRide() {
    const precision = mode === 'precision';
    const newBest = precision && score > bestScores.get(ride.id);
    if (newBest) {
      bestScores.set(ride.id, score);
      savePreference(bestKey(ride), score);
    }
    visited.add(ride.id);
    picker.record(bestScores.get(ride.id), true);
    savePreference('rain-lens-postcards', [...visited].join(','));
    updateRoutes();
    clearFeedback();
    sound.setDriving(false, elapsed);
    byId('arrival').textContent = ride.name;
    byId('score-result').hidden = !precision;
    byId('final-score').textContent = format.format(score);
    const catchesSummary = catches + (catches === 1 ? ' light caught' : ' lights caught');
    const spillsSummary = spills + (spills === 1 ? ' spill' : ' spills');
    const best = newBest ? 'New best' : 'Best ' + format.format(bestScores.get(ride.id));
    byId('ride-stats').textContent = precision
      ? catches + '/' + lights.length + ' lights · ' + longestStreak + ' best streak · ' + best
      : catches
        ? catchesSummary + ' · ' + spillsSummary
        : 'You made it through the rain.';
    const upcoming = nextRide();
    next.hidden = !upcoming;
    next.textContent = upcoming ? 'Ride ' + upcoming.name : '';
    replay.className = upcoming ? 'quiet-action' : 'action';
    showState('finished');
    announcement.textContent =
      ride.name +
      ' postcard saved. ' +
      catchesSummary +
      '.' +
      (upcoming ? ' ' + upcoming.name + ' is open.' : '');
    (upcoming ? next : replay).focus({ preventScroll: true });
  }

  function openRoutes() {
    elapsed = 0;
    mode = preferredMode;
    sound.setDriving(false, elapsed);
    updateClock();
    showState('ready');
    start.focus({ preventScroll: true });
  }

  function hitWindow(light) {
    if (mode === 'precision') return 0.105;
    return light.time < 8 ? 0.225 : 0.175;
  }

  function judgeLight(result) {
    const light = lights[nextLight++];
    light.judgment = result;
    if (result === 'missed' || result === 'early') {
      streak = 0;
      if (mode === 'precision') {
        feedback(result === 'early' ? 'Early' : 'Miss', 'quiet');
        updateReadouts();
      }
      return;
    }

    const spill = charge + 1 === DROPS_PER_SPILL;
    lastMerge = { time: elapsed, before: charge, spill };
    if (spill) {
      lastSpill = elapsed;
      spills++;
    }
    sound.catchDrop(light, charge, spill ? spills : 0, elapsed);
    charge = spill ? 0 : charge + 1;
    refreshTrack();
    catches++;
    streak++;
    longestStreak = Math.max(longestStreak, streak);
    if (mode === 'precision') {
      const points = (result === 'perfect' ? 160 : 100) + Math.min(5, streak - 1) * 20 + (spill ? 200 : 0);
      score += points;
      feedback((spill ? 'Spill' : result === 'perfect' ? 'Perfect' : 'Caught') + ' +' + points, 'gold');
      updateReadouts();
    } else if (spill) {
      feedback(spills % 2 ? 'Keys joined' : 'Bass joined', 'gold');
    }
  }

  function advanceRide(now) {
    const time = Math.max(elapsed, (now - startedAt) / 1000);
    if (mode === 'window-seat') {
      const completed = Math.floor(time / ride.duration);
      elapsed = time - completed * ride.duration;
      if (completed) {
        loops += completed;
        startedAt += completed * ride.duration * 1000;
        sound.loop();
      }
      sound.update(elapsed);
      return;
    }

    elapsed = Math.min(ride.duration, time);
    let light = lights[nextLight];
    while (light) {
      if (driftHold !== null && elapsed >= light.time) judgeLight('caught');
      else if (elapsed - light.time > hitWindow(light)) judgeLight('missed');
      else break;
      light = lights[nextLight];
    }
    updateClock();
    if (elapsed === ride.duration) finishRide();
    else sound.update(elapsed);
  }

  function setHold(source) {
    driftHold = source;
    cockpit.classList.toggle('collecting', source !== null);
  }
  function endHold(source) {
    if (driftHold !== source) return;
    if (state === 'playing') advanceRide(performance.now());
    setHold(null);
  }

  function tapGlass() {
    if (state !== 'playing' || mode === 'window-seat') return;
    advanceRide(performance.now());
    const light = lights[nextLight];
    if (state !== 'playing' || !light) return;
    const timeUntilLight = light.time - elapsed;
    const window = hitWindow(light);
    if (Math.abs(timeUntilLight) <= window) {
      judgeLight(Math.abs(timeUntilLight) <= 0.047 ? 'perfect' : 'caught');
    } else if (mode === 'precision' && timeUntilLight <= 0.27) {
      judgeLight('early');
    }
  }

  function pauseRide() {
    if (state !== 'playing') return;
    advanceRide(performance.now());
    if (state !== 'playing') return;
    clearFeedback();
    showState('paused');
    sound.setDriving(false, elapsed);
    announcement.textContent = 'Ride paused.';
    resume.focus({ preventScroll: true });
  }

  function resumeRide() {
    if (state !== 'paused') return;
    showState('playing');
    startedAt = performance.now() - elapsed * 1000;
    sound.setDriving(true, elapsed);
    announcement.textContent = 'Ride resumed.';
    viewport.focus({ preventScroll: true });
  }

  function togglePause() {
    if (state === 'playing') pauseRide();
    else if (state === 'paused') resumeRide();
  }

  function draw(now) {
    if (state === 'playing') advanceRide(now);
    const idle = state === 'ready' || state === 'finished';
    if (redraw || state === 'playing' || (idle && !scene.reducedMotion.matches)) {
      const target = lights[nextLight];
      scene.draw({
        state,
        elapsed,
        sceneryTime: elapsed + loops * ride.duration,
        ambientTime: (now - openedAt) / 1000,
        charge,
        merge: lastMerge,
        lastSpill,
        lights,
        target,
        hitWindow: target ? hitWindow(target) : 0,
        listening: mode === 'window-seat',
      });
      redraw = false;
    }
    requestAnimationFrame(draw);
  }

  start.addEventListener('click', () => startRide());
  replay.addEventListener('click', () => startRide());
  watch.addEventListener('click', () => startRide(true));
  next.addEventListener('click', () => {
    const upcoming = nextRide();
    if (upcoming) {
      picker.go(RIDES.indexOf(upcoming));
      startRide();
    }
  });
  resume.addEventListener('click', resumeRide);
  pause.addEventListener('click', togglePause);
  byId('leave').addEventListener('click', openRoutes);
  byId('choose').addEventListener('click', openRoutes);
  soundButton.addEventListener('click', () => {
    sound.setEnabled(!sound.enabled, elapsed);
    savePreference('rain-lens-sound', sound.enabled ? 'on' : 'off');
    updateSoundButton();
  });
  modeButton.addEventListener('click', () => {
    preferredMode = preferredMode === 'precision' ? 'drift' : 'precision';
    mode = preferredMode;
    savePreference('rain-lens-mode', preferredMode);
    updateModeButton();
    updateRoutes();
    showState('ready');
    announcement.textContent =
      mode === 'precision' ? 'Precision mode. Tighter timing and a score.' : 'Drift mode. Relaxed timing.';
  });

  viewport.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
    if (state === 'ready' || state === 'playing') {
      event.preventDefault();
      if (state === 'ready') startRide();
      else tapGlass();
      if (mode === 'drift' && state === 'playing') {
        viewport.setPointerCapture(event.pointerId);
        setHold(event.pointerId);
      }
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(type, (e) => endHold(e.pointerId));
  }

  document.addEventListener('keydown', (event) => {
    if (picker.dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (event.code === 'KeyM') {
      soundButton.click();
      return;
    }
    if (
      (event.key === 'Escape' || event.key.toLowerCase() === 'p') &&
      (state === 'playing' || state === 'paused')
    ) {
      event.preventDefault();
      togglePause();
      return;
    }
    if (event.key !== ' ' && event.key !== 'Enter') return;
    if (event.target.closest?.('button')) return;
    event.preventDefault();
    if (state === 'playing') {
      tapGlass();
      if (mode === 'drift' && state === 'playing') setHold(event.code);
    } else if (state === 'paused') resumeRide();
    else startRide();
  });

  window.addEventListener('keyup', (event) => endHold(event.code));
  window.addEventListener('blur', pauseRide);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseRide();
  });
  new ResizeObserver(() => {
    scene.resize();
    redraw = true;
  }).observe(viewport);
  scene.reducedMotion.addEventListener('change', () => {
    redraw = true;
  });
  for (const img of document.images)
    img.addEventListener('load', () => {
      redraw = true;
    });

  selectRide(RIDES[picker.index]);
  updateSoundButton();
  updateModeButton();
  updateClock();
  showState('ready');
  requestAnimationFrame(draw);
})();
