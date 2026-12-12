'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const app = $('app');
  const scene = new HopScene($('landscape'));
  const audio = new HopSound();
  const persistent = window.HOP_PERSISTENCE !== false;
  function preview(i) {
    scene.route = SceneryHop.routes[i];
    app.dataset.route = i;
  }
  const picker = new RoutePicker({
    key: 'scenery-hop',
    persistent,
    count: SceneryHop.routes.length,
    light: true,
    describe(i) {
      const r = SceneryHop.routes[i];
      return {
        ...r,
        image: i ? 'atlas' : null,
        detail: r.order.length + ' hops · ' + ['Easy', 'Easy', 'Steady', 'Brisk', 'Swift'][i],
      };
    },
    select: preview,
  });
  preview(picker.index);
  let state = 'home',
    run = null,
    best = 0,
    last = 0,
    animation = null;
  let resultDelay = 0,
    resultPending = false,
    feedbackUntil = 0;
  try {
    if (persistent) {
      best = Math.max(0, Number(localStorage.getItem('scenery-hop-best')) || 0);
      audio.enabled = localStorage.getItem('scenery-hop-sound') !== 'off';
    }
  } catch {}
  function save(key, value) {
    if (persistent) {
      try {
        localStorage.setItem(key, value);
      } catch {}
    }
  }
  function text(id, value) {
    if ($(id).textContent !== String(value)) $(id).textContent = value;
  }
  function announce(message) {
    $('announcement').textContent = message;
  }
  function soundUI() {
    $('sound').setAttribute('aria-pressed', String(audio.enabled));
    $('sound').setAttribute('aria-label', audio.enabled ? 'Turn sound off' : 'Turn sound on');
    audio.sync();
  }
  function setState(next) {
    state = next;
    app.dataset.state = state;
    for (const id of ['home', 'paused', 'result']) $(id).hidden = state !== id;
    $('hero-caption').hidden = state !== 'home';
    $('header-note').hidden = state !== 'home';
    $('best-label').hidden = state !== 'home';
    $('hud').hidden = state === 'home' || state === 'result';
    $('pause').hidden = state !== 'playing';
    $('hop').hidden = state !== 'playing';
    $('play-hint').hidden = state !== 'playing';
    audio.setActive(state === 'playing');
    text(
      'footer-left',
      state === 'home'
        ? 'Tap to hop'
        : state === 'playing'
          ? 'Tap anywhere to hop'
          : 'A little backseat daydream',
    );
    text(
      'footer-right',
      state === 'playing' ? 'Near things rush. Far things drift.' : 'No hurry. Just a window seat.',
    );
  }
  function clearFeedback() {
    animation?.cancel();
    text('feedback', '');
    feedbackUntil = 0;
  }
  function say(message, miss = false) {
    animation?.cancel();
    text('feedback', message);
    $('feedback').classList.toggle('miss', miss);
    feedbackUntil = (run?.time || 0) + 0.9;
    const frames = scene.reduced
      ? [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }]
      : [
          { opacity: 0, marginTop: '8px' },
          { opacity: 1, marginTop: '0px', offset: 0.12 },
          { opacity: 1, marginTop: '-3px', offset: 0.7 },
          { opacity: 0, marginTop: '-10px' },
        ];
    animation = $('feedback').animate(frames, { duration: 1000, fill: 'both' });
    announce(message);
  }
  function start(practice = false, express = false) {
    last = performance.now();
    run = new SceneryHop.Run({ practice, express, route: picker.index });
    audio.music.start(run.route.song, run.express ? 1.15 : 1);
    scene.reset();
    clearFeedback();
    resultPending = false;
    resultDelay = 0;
    $('route-dots').replaceChildren(...Array.from({ length: run.goal }, () => document.createElement('i')));
    text('route-label', practice ? 'A LITTLE PRACTICE' : 'ON THE WAY HOME');
    text('lives-label', practice ? 'TAKE YOUR TIME' : 'LITTLE CHANCES');
    audio.unlock();
    setState('playing');
    document.activeElement?.blur();
    updateHud();
    announce('Match the moving diamond to the hollow ring. Tap anywhere to hop.');
  }
  function updateHud() {
    if (!run) return;
    text('score', String(run.score).padStart(3, '0'));
    if (!run.practice) text('route-label', run.express ? 'EXPRESS RIDE' : run.route.name.toUpperCase());
    text('hop-count', `${run.hops} / ${run.goal} hops`);
    text(
      'combo',
      run.streak >= 3
        ? `${run.streak} in a row · ×${run.multiplier}`
        : run.streak
          ? `${run.streak} ${run.streak === 1 ? 'hop' : 'hops'} in a row`
          : 'Find your rhythm',
    );
    const lives = run.practice
      ? '∞'
      : Array.from({ length: 3 }, (_, i) => `<span class="${i < run.hearts ? '' : 'empty'}">♥</span>`).join(
          ' ',
        );
    if ($('lives').innerHTML !== lives) $('lives').innerHTML = lives;
    $('lives').setAttribute(
      'aria-label',
      run.practice ? 'Unlimited practice chances' : `${run.hearts} chances left`,
    );
    Array.from($('route-dots').children).forEach((dot, i) => dot.classList.toggle('done', i < run.hops));
    $('hop').disabled = run.phase !== 'waiting';
    text('hop-action', run.ready ? 'Hop now!' : 'Hop');
    $('hop').classList.toggle('ready', run.ready);
    $('play-hint').classList.toggle('ready', run.ready);
    if (run.phase === 'waiting') {
      text(
        'cue',
        run.ready
          ? Math.abs(run.error) <= run.perfectTolerance
            ? 'Perfect! Hop now'
            : 'Hop now!'
          : scene.w < 720
            ? 'Line up the diamond'
            : 'Let the diamond meet the ring',
      );
      text(
        'cue-detail',
        run.ready
          ? 'Tap anywhere'
          : run.hops < 2 && !run.express
            ? 'Aim for the carrot in the center'
            : `${run.carrots} / 3 carrots · Three restore a heart`,
      );
    } else if (run.phase === 'falling') {
      text(
        'cue',
        run.practice
          ? 'That’s what practice is for.'
          : run.hearts
            ? 'There’s another chance.'
            : 'A little daydream ends.',
      );
      text('cue-detail', '');
    } else {
      text('cue', '');
      text('cue-detail', '');
    }
    $('play-hint').style.opacity = run.time < feedbackUntil ? '0' : '1';
  }
  function finish() {
    const won = run.status === 'won',
      practice = run.practice;
    const isBest = !practice && run.score > best;
    if (!practice) {
      best = Math.max(best, run.score);
      save('scenery-hop-best', best);
      picker.record(run.score, won);
    }
    text('best', best.toLocaleString());
    if (!practice) window.reportRecord?.(best, 'Best across five routes', won);
    text(
      'result-kicker',
      practice
        ? 'PRACTICE MAKES DAYDREAMS'
        : isBest
          ? 'A NEW PERSONAL BEST'
          : won
            ? 'THE LONG WAY WAS WORTH IT'
            : 'A LITTLE FURTHER NEXT TIME',
    );
    $('result-title').innerHTML = practice
      ? 'You’ve got<br><em>the feeling.</em>'
      : won
        ? 'Look how far<br><em>you wandered.</em>'
        : 'One more<br><em>daydream?</em>';
    text(
      'result-copy',
      practice
        ? `Ready for ${run.route.order.length} hops through ${run.route.name}?`
        : won
          ? `${run.route.name} complete · ${run.bestStreak} hops in a row`
          : 'Hop when the diamond turns green.',
    );
    text('final-score', run.score.toLocaleString());
    text('final-hops', `${run.hops}/${run.goal}`);
    text('final-perfect', run.perfects);
    text(
      'again',
      practice ? 'Let’s take the real ride' : run.express ? 'Ride express again' : 'One more ride',
    );
    $('next').hidden = !won || practice || picker.index === picker.count - 1;
    if (!$('next').hidden) text('next', 'Next · ' + SceneryHop.routes[picker.index + 1].name + ' →');
    clearFeedback();
    setState('result');
    $('again').focus({ preventScroll: true });
    announce(
      `${practice ? 'Practice complete.' : won ? 'You made it home!' : 'Ride over.'} ${run.hops} hops, ${run.score} points, ${run.perfects} perfect landings.`,
    );
  }
  function tap() {
    if (state !== 'playing' || resultPending) return;
    audio.unlock();
    run.tap();
    handleEvents();
    updateHud();
  }
  function handleEvents() {
    for (const event of run.drainEvents()) {
      if (event.type === 'jump') audio.jump();
      if (event.type === 'land') {
        scene.land(event.x, event.y, event.perfect);
        audio.land(event.perfect, run.hops);
        say(
          `${event.restored ? 'Heart restored!' : event.perfect ? 'Perfect! +1 carrot' : 'Landed!'}  +${event.points}`,
        );
      }
      if (event.type === 'miss') {
        audio.miss();
        say(event.reason === 'early' ? 'A little too soon…' : 'Just missed it…', true);
      }
      if (event.type === 'recover') clearFeedback();
      if (event.type === 'finish') {
        audio.finish(run.status === 'won');
        resultPending = true;
        resultDelay = 0.8;
      }
    }
  }
  function pause() {
    if (state !== 'playing') return;
    clearFeedback();
    setState('paused');
    $('resume').focus({ preventScroll: true });
    announce('Game paused.');
  }
  function resume() {
    if (state !== 'paused') return;
    audio.unlock();
    last = performance.now();
    setState('playing');
    document.activeElement?.blur();
    announce('Keep hopping.');
  }
  function home() {
    run = null;
    resultPending = false;
    clearFeedback();
    scene.reset();
    setState('home');
    $('start').focus({ preventScroll: true });
  }
  function toggleSound() {
    audio.enabled = !audio.enabled;
    audio.unlock();
    soundUI();
    save('scenery-hop-sound', audio.enabled ? 'on' : 'off');
  }

  $('start').addEventListener('click', () => start());
  $('practice').addEventListener('click', () => start(true));
  $('express').addEventListener('click', () => start(false, true));
  $('again').addEventListener('click', () => start(false, run.express));
  $('next').addEventListener('click', () => {
    picker.move(1);
    start(false, run.express);
  });
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('quit').addEventListener('click', home);
  $('back').addEventListener('click', home);
  $('sound').addEventListener('click', toggleSound);
  $('hop').addEventListener('pointerdown', (event) => {
    if (event.isPrimary && event.button === 0) {
      event.preventDefault();
      tap();
    }
  });
  $('hop').addEventListener('click', (event) => {
    if (event.detail === 0) tap();
  });
  $('home-link').addEventListener('click', (event) => {
    event.preventDefault();
    if (state === 'playing') pause();
    else if (state !== 'home') home();
  });
  app.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary || event.target.closest('button,a')) return;
    if (state === 'playing') {
      event.preventDefault();
      tap();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (picker.dialog.open || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'KeyM') {
      event.preventDefault();
      toggleSound();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      event.preventDefault();
      if (state === 'playing') pause();
      else if (state === 'paused') resume();
    }
    if (event.code === 'Space' && !event.target.closest('button,a')) {
      event.preventDefault();
      if (state === 'playing') tap();
      else if (state === 'home' || state === 'result') start(false, !!run?.express);
      else if (state === 'paused') resume();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('blur', pause);
  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.06) : 0;
    last = now;
    if (state === 'playing') {
      if (resultPending) {
        resultDelay -= dt;
        if (resultDelay <= 0) finish();
      } else {
        run.step(dt);
        handleEvents();
      }
      if (feedbackUntil && run.time >= feedbackUntil) clearFeedback();
      updateHud();
      if (state === 'playing' && audio.enabled) audio.music.update(audio.context, audio.master, run.time);
    }
    scene.draw(dt, state, run);
    requestAnimationFrame(frame);
  }
  if (best) window.reportRecord?.(best, 'Best across five routes');
  text('best', best.toLocaleString());
  soundUI();
  setState('home');
  requestAnimationFrame(frame);
})();
