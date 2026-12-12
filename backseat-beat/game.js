(function () {
  'use strict';
  const $ = (id) => document.getElementById(id),
    app = $('app'),
    surface = $('window');
  const sound = new BeatSound(),
    scene = new BeatScene($('scene'));
  const storageKey = 'backseat-beat-v1',
    routeNames = BeatCore.routes.map((r) => r.name.toUpperCase()),
    prices = BeatCore.routes.map((r) => r.price || 0);
  // The published artifact explicitly disables storage; regular browser builds save locally.
  const persistent = window.BEAT_PERSISTENCE !== false;
  let saved = { best: 0, stamps: 0, theme: 0, sound: true };
  if (persistent) {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      if (data && typeof data === 'object')
        saved = {
          best: Math.max(0, Number(data.best) || 0),
          stamps: Math.max(0, Number(data.stamps) || 0),
          theme: Number.isInteger(data.theme) && !!BeatCore.routes[data.theme] ? data.theme : 0,
          sound: data.sound !== false,
        };
    } catch (_) {}
  }
  if (saved.stamps < prices[saved.theme]) saved.theme = 0;
  let state = 'home',
    run = null,
    last = performance.now(),
    time = 0,
    feedbackUntil = 0,
    hitTime = -10,
    hitKind = '',
    rideNumber = 0;
  function save() {
    if (persistent) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch (_) {}
    }
  }
  function announce(text) {
    $('announcer').textContent = text;
  }
  function updateRecords() {
    if (saved.best || (run && !run.practice))
      window.reportRecord?.(saved.best, saved.stamps + ' journey stamps', run?.completed && !run.practice);
    $('best').textContent = saved.best.toLocaleString();
    $('stamps').textContent = saved.stamps;
    app.dataset.theme = saved.theme === 6 ? 2 : saved.theme;
    $('on-air').textContent = '♫  ' + BeatCore.routes[saved.theme].song;
    $('route-label').textContent =
      `ROUTE 0${picker.index + 1} · ${routeNames[saved.theme]} · ${BeatCore.TEMPOS[saved.theme]} BPM`;
  }
  function changeState(next) {
    state = next;
    app.dataset.state = next;
    $('home').hidden = next !== 'home';
    $('demo-caption').hidden = next !== 'home';
    $('paused').hidden = next !== 'paused';
    $('result').hidden = next !== 'result';
    $('hud').hidden = next === 'home' || next === 'result';
    $('pause').hidden = next !== 'playing';
    $('journey').hidden = next === 'home' || next === 'result';
    $('play-hint').hidden = next !== 'playing';
    $('window-note').textContent =
      next === 'home'
        ? 'NOWHERE TO BE. JUST BE HERE.'
        : run?.practice
          ? 'PRACTICE · NO HEARTS LOST'
          : 'ONE TAP AT A TIME.';
    $('routes').hidden = next !== 'home';
    $('on-air').hidden = next === 'home';
    sound.setActive(next === 'playing');
    if (next !== 'playing') {
      $('feedback').classList.remove('show');
      feedbackUntil = 0;
    }
    if (next === 'paused') $('resume').focus({ preventScroll: true });
    if (next === 'result') $('again').focus({ preventScroll: true });
    if (next === 'home') $('start').focus({ preventScroll: true });
  }
  function updateHUD() {
    $('score').textContent = String(run.score).padStart(3, '0');
    $('combo').textContent =
      run.combo > 1
        ? `${run.combo} in a row${run.multiplier > 1 ? ` · ×${run.multiplier}` : ''}`
        : scene.waitingForFirstLight(run)
          ? 'watch for the first light'
          : 'find your rhythm';
    $('hearts').hidden = run.practice;
    $('hearts').setAttribute('aria-label', `${run.hearts} hearts remaining`);
    [...$('hearts').children].forEach((heart, i) => heart.classList.toggle('lost', i >= run.hearts));
    $('time-left').textContent = run.practice
      ? 'Practice · ' + Math.ceil(run.duration - run.elapsed) + 's'
      : `${Math.max(0, Math.ceil(run.duration - run.elapsed))}s to sunset`;
    $('journey-fill').style.transform = `scaleX(${run.elapsed / run.duration})`;
    $('play-hint').textContent = run.practice
      ? 'Follow the light. Tap as it enters the sun sticker.'
      : run.elapsed < 8
        ? 'Tap when a light reaches the sun sticker'
        : run.hearts < 3
          ? 'Five perfect taps restore a heart'
          : 'Five perfect taps earn 50 bonus points';
  }
  function feedback(event) {
    if (!event) return;
    hitTime = run.elapsed;
    hitKind = event.type;
    const good = event.type === 'good' || event.type === 'perfect';
    $('feedback').replaceChildren();
    $('feedback').append(
      document.createTextNode(
        event.healed
          ? 'Heart restored!'
          : event.charged
            ? 'Sunburst!'
            : event.type === 'perfect'
              ? 'Perfect!'
              : event.type === 'good'
                ? 'Lovely.'
                : event.type === 'early'
                  ? 'A little early.'
                  : 'Slipped by.',
      ),
    );
    const detail = document.createElement('small');
    detail.textContent = good
      ? `+${event.points}${event.multiplier > 1 ? ` · ×${event.multiplier}` : ''}`
      : run.practice
        ? 'NO WORRIES. TRY THE NEXT ONE.'
        : `${run.hearts} ${run.hearts === 1 ? 'HEART' : 'HEARTS'} LEFT`;
    $('feedback').append(detail);
    $('feedback').className = `feedback show${good ? '' : ' miss'}`;
    feedbackUntil = run.elapsed + 0.7;
    if (good) {
      sound.hit(event.lamp.index, event.type === 'perfect');
      if (event.charged) sound.finish();
    } else {
      sound.miss();
      announce(run.practice ? 'Try the next light.' : `${run.hearts} hearts left.`);
    }
  }
  function finish() {
    if (state !== 'playing') return;
    const previousBest = saved.best,
      newBest = !run.practice && run.score > previousBest;
    if (!run.practice) {
      saved.best = Math.max(saved.best, run.score);
      saved.stamps += run.stamps;
      picker.record(run.score, run.completed);
      save();
    }
    updateRecords();
    $('result-kicker').textContent = run.practice
      ? 'A LITTLE PRACTICE GOES A LONG WAY'
      : newBest
        ? 'A NEW PERSONAL BEST'
        : run.completed
          ? 'YOU MADE IT TO SUNSET'
          : 'A LITTLE FURTHER NEXT TIME';
    $('result-title').textContent = run.practice
      ? run.hits
        ? 'You’ve got the idea.'
        : 'Let’s find the timing.'
      : run.completed
        ? 'Hello, sunset.'
        : run.hits > 4
          ? 'A lovely little escape.'
          : 'There’s another ride.';
    $('final-score').textContent = run.score.toLocaleString();
    $('final-perfect').textContent = run.perfects;
    $('final-combo').textContent = run.bestCombo;
    $('final-best').textContent = saved.best.toLocaleString();
    let message = run.practice
      ? run.hits
        ? 'Tap as the light enters the sticker. You’re ready.'
        : 'Wait for the light to reach the sticker, then tap.'
      : run.stamps
        ? `+${run.stamps} journey ${run.stamps === 1 ? 'stamp' : 'stamps'}`
        : 'Catch 5 lights in a ride to earn a journey stamp.';
    if (!run.practice && run.stamps) {
      const unlocked = prices.findIndex(
        (p, i) => i > 0 && saved.stamps >= p && saved.stamps - run.stamps < p,
      );
      if (unlocked > 0) message = `${BeatCore.routes[unlocked].name} unlocked!`;
    }
    $('rehearse').hidden = run.completed && !run.practice;
    $('next').hidden = !run.completed || run.practice || picker.adjacent() <= picker.index;
    $('next').textContent = 'Next · ' + picker.describe(picker.adjacent()).name + ' →';
    $('stamp-message').textContent = message;
    $('again').innerHTML = run.practice
      ? 'Take a real ride <span aria-hidden="true">↗</span>'
      : 'One more ride <span aria-hidden="true">↗</span>';
    changeState('result');
    sound.finish();
    announce(
      `${run.practice ? 'Practice complete.' : 'Ride complete.'} ${run.score} points. ${run.perfects} perfect taps. ${message}`,
    );
  }
  function advance(now) {
    const dt = Math.max(0, (now - last) / 1000);
    last = Math.max(last, now);
    if (state !== 'playing') return;
    // Suspend on a long stall instead of charging hearts for frames a player never saw.
    if (dt > 0.5) {
      pause();
      return;
    }
    for (const event of run.step(dt)) feedback(event);
    sound.beat(run.elapsed, run.multiplier, run.beat);
    updateHUD();
    if (run.elapsed > feedbackUntil) $('feedback').classList.remove('show');
    if (run.done) finish();
  }
  function start(practice = false, fullLength = false) {
    sound.unlock();
    sound.nextBeat = 0;
    sound.music.start(BeatCore.routes[saved.theme].song);
    run = new BeatCore.Run(739 + rideNumber++ * 97, practice, saved.theme, { fullLength });
    last = performance.now();
    hitTime = -10;
    feedbackUntil = 0;
    $('feedback').classList.remove('show');
    changeState('playing');
    updateHUD();
    surface.focus({ preventScroll: true });
    announce(
      practice
        ? 'Practice ride. Tap when a streetlight reaches the sun sticker. No hearts lost.'
        : 'Ride started. Three hearts. Tap when a streetlight reaches the sun sticker.',
    );
  }
  function tap() {
    if (state !== 'playing') return;
    sound.unlock();
    advance(performance.now());
    if (state !== 'playing') return;
    // There is nothing to time a tap against until the first bulb enters the window.
    if (scene.waitingForFirstLight(run)) return;
    feedback(run.tap());
    updateHUD();
    if (run.done) finish();
  }
  function pause() {
    if (state !== 'playing') return;
    changeState('paused');
    announce('Ride paused.');
  }
  function resume() {
    if (state !== 'paused') return;
    sound.unlock();
    last = performance.now();
    changeState('playing');
    surface.focus({ preventScroll: true });
  }
  function home() {
    changeState('home');
    announce('Back at the window.');
  }
  function toggleSound() {
    saved.sound = !saved.sound;
    sound.setEnabled(saved.sound);
    $('sound').setAttribute('aria-pressed', String(saved.sound));
    $('sound').setAttribute('aria-label', saved.sound ? 'Sound on' : 'Sound off');
    save();
  }
  $('start').addEventListener('click', () => start());
  $('rehearse').addEventListener('click', () => start(true, true));
  $('practice').addEventListener('click', () => start(true));
  $('again').addEventListener('click', () => start());
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('back').addEventListener('click', home);
  $('leave').addEventListener('click', home);
  $('brand').addEventListener('click', (e) => {
    e.preventDefault();
    if (state === 'playing') pause();
    else if (state !== 'paused') home();
  });
  $('sound').addEventListener('click', toggleSound);
  surface.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary || e.target.closest('button,a')) return;
    if (state === 'playing') {
      e.preventDefault();
      tap();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || picker.dialog.open) return;
    if (e.code === 'Space') {
      if (e.target.closest('button,a')) return;
      e.preventDefault();
      if (e.repeat) return;
      if (state === 'playing') tap();
      else if (state === 'home' || state === 'result') start();
      else if (state === 'paused') resume();
    }
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (state === 'playing') pause();
      else if (state === 'paused') resume();
    }
    if (e.code === 'KeyM') toggleSound();
  });
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  // Keep the original starting route and saved IDs. Tour the other routes in tempo order.
  const order = [0, 3, 4, 5, 1, 6, 2];
  const picker = new RoutePicker({
    key: 'backseat-beat',
    persistent,
    count: order.length,
    initial: order.indexOf(saved.theme),
    light: true,
    describe(i) {
      const id = order[i],
        r = BeatCore.routes[id];
      return {
        ...r,
        image: id >= 3 ? 'atlas' : null,
        detail: r.bpm + ' BPM · 60s',
        lock: saved.stamps < prices[id] ? 'Earn ' + prices[id] + ' stamps' : null,
      };
    },
    select(i) {
      saved.theme = order[i];
      save();
      updateRecords();
    },
  });
  $('next').addEventListener('click', () => {
    picker.move(1);
    start();
  });
  sound.enabled = saved.sound;
  $('sound').setAttribute('aria-pressed', String(saved.sound));
  $('sound').setAttribute('aria-label', saved.sound ? 'Sound on' : 'Sound off');
  updateRecords();
  if (!persistent)
    $('footer-hint').innerHTML =
      'Tap the window <span class="hint-dot">·</span> progress lasts for this preview';
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    if (state === 'home') time += dt;
    advance(now);
    scene.draw({ time, run, state, theme: saved.theme, hitTime, hitKind });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
