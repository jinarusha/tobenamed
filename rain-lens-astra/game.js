'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const game = $('game');
  const windowScene = new RainWindow($('glass'));
  const music = new Atmosphere();
  let state = 'home';
  let elapsed = 0;
  let startTime = 0;
  let lastFrame = 0;
  let worldTime = 0;
  let score = 0;
  let caught = 0;
  let charge = 0;
  let streak = 0;
  let bestStreak = 0;
  let bestScore = 0;
  let lights = [];
  let feedback = null;
  let holding = null;
  let pendingTrail = null;
  const trailLead = 1.1;
  let waitingForHold = false;
  let trails = 0;

  let route;
  function preview(i) {
    route = SPRINTS[i];
    windowScene.route = route;
    worldTime = 0;
    waitingForHold = false;
    holding = null;
    charge = 0;
    windowScene.reset();
  }
  const picker = new RoutePicker({
    key: 'coast-rush',
    count: SPRINTS.length,
    describe(i) {
      const r = SPRINTS[i];
      return {
        ...r,
        image: r.tile == null ? 'coast' : 'atlas',
        detail: r.duration + 's · ' + r.lights.length + ' lights',
      };
    },
    select: preview,
  });
  preview(picker.index);

  function trailCue() {
    const next = lights.find((light) => !light.judged);
    const cue = $('trail');
    cue.hidden = state !== 'playing' || !(holding || (next?.gold && next.time - elapsed < trailLead));
    const hint = waitingForHold
      ? 'Hold to continue'
      : holding || pendingTrail
        ? 'Keep holding…'
        : 'Hold the gold trail';
    if (cue.textContent !== hint) cue.textContent = hint;
    if (holding)
      cue.style.setProperty('--fill', clamp((elapsed - holding.time) / holding.hold, 0, 1) * 100 + '%');
    else cue.style.removeProperty('--fill');
  }

  function release() {
    if ((!holding && !pendingTrail) || waitingForHold || state !== 'playing') return;
    advance(performance.now());
    pendingTrail = null;
    if (holding) say('Trail released early');
    holding = null;
    trailCue();
  }

  try {
    bestScore = Math.max(0, Number(localStorage.getItem('rainlens-astra-best')) || 0);
    music.enabled = localStorage.getItem('rainlens-astra-sound') !== 'off';
  } catch {}

  function save(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  }

  function setState(next) {
    state = next;
    if (next !== 'playing') pendingTrail = null;
    game.dataset.state = state;
    for (const id of ['home', 'paused', 'end']) $(id).hidden = id !== state;
    $('hud').hidden = state === 'home' || state === 'end';
    $('pause').hidden = state !== 'playing';
    $('lens-caption').hidden = state !== 'home' && !(state === 'playing' && caught === 0);
    $('audio-hint').hidden = state === 'playing' || state === 'paused';
    $('collected').hidden = state !== 'playing' && state !== 'paused';
    trailCue();
    music.setPlaying(state === 'playing' && !waitingForHold);
  }

  function display() {
    $('points').textContent = score.toLocaleString();
    $('collected').textContent = caught + ' / ' + lights.length + ' lights · ' + trails + ' / 4 trails';
    const seconds = String(Math.ceil(route.duration - elapsed));
    if ($('seconds').textContent !== seconds) $('seconds').textContent = seconds;
    $('progress').style.transform = 'scaleX(' + (1 - elapsed / route.duration) + ')';
  }

  function say(text) {
    feedback?.cancel();
    $('feedback').textContent = text;
    $('announcement').textContent = text;
    feedback = $('feedback').animate(
      [
        { opacity: 0, translate: '0 4px' },
        { opacity: 1, translate: '0 0', offset: 0.18 },
        { opacity: 1, translate: '0 -2px', offset: 0.65 },
        { opacity: 0, translate: '0 -8px' },
      ],
      { duration: 1050, fill: 'both' },
    );
  }

  function clearFeedback() {
    feedback?.cancel();
    $('feedback').textContent = '';
  }

  function begin() {
    if (state === 'playing') return;
    lights = route.lights.map((light) => ({ ...light, judged: false }));
    music.score.start(route.song);
    holding = null;
    waitingForHold = false;
    trails = 0;
    elapsed = score = caught = charge = streak = bestStreak = 0;
    windowScene.reset();
    clearFeedback();
    setState('playing');
    startTime = performance.now();
    display();
    document.activeElement?.blur();
    $('announcement').textContent = 'The ride has started. Tap when a light crosses the drop.';
  }

  function finish() {
    clearFeedback();
    const isBest = score > bestScore;
    picker.record(score, caught === lights.length && trails === 4);
    $('next').hidden = picker.index === SPRINTS.length - 1;
    $('next').textContent = 'Next · ' + picker.describe(picker.adjacent()).name + ' →';
    bestScore = Math.max(score, bestScore);
    save('rainlens-astra-best', bestScore);
    window.reportRecord?.(bestScore, 'Best coastal sprint', trails === 4);
    $('rating').textContent =
      caught === lights.length && trails === 4
        ? 'Golden coast!'
        : caught >= lights.length * 0.75
          ? 'High tide!'
          : 'Shoreline.';
    $('result').textContent =
      caught + ' of ' + lights.length + ' lights caught · ' + score.toLocaleString() + ' points';
    $('details').textContent =
      trails +
      '/4 gold trails · ' +
      bestStreak +
      ' streak · ' +
      (isBest ? 'A new best' : 'Best ' + bestScore.toLocaleString());
    setState('end');
    $('again').focus({ preventScroll: true });
    $('announcement').textContent = 'Ride complete. ' + $('result').textContent;
  }

  function catchLight(light, perfect) {
    light.judged = true;
    if (light.gold) holding = light;
    charge = (charge % 3) + 1;
    caught++;
    streak++;
    bestStreak = Math.max(bestStreak, streak);
    const spill = charge === 3;
    const points = (perfect ? 150 : 100) + Math.min(streak - 1, 5) * 10 + (spill ? 150 : 0);
    score += points;
    windowScene.catchLight(charge);
    music.chime(caught, spill);
    say(spill ? 'Spill  +' + points : perfect ? 'Just right  +' + points : 'A little light  +' + points);
    $('lens-caption').hidden = true;
    display();
  }

  function advance(now) {
    if (waitingForHold) return;
    elapsed = Math.max(elapsed, Math.min(route.duration, (now - startTime) / 1000));
    if (pendingTrail && elapsed >= pendingTrail.time - route.window) {
      catchLight(pendingTrail, false);
      pendingTrail = null;
    }
    if (holding && elapsed >= holding.time + holding.hold) {
      holding = null;
      trails++;
      score += 200;
      music.chime(caught + 2, true);
      say('Gold trail  +200');
    }
    for (const light of lights) {
      if (!light.judged && elapsed - light.time > route.window) {
        light.judged = true;
        streak = 0;
      }
    }
    trailCue();
    display();
    if (elapsed >= route.duration) finish();
  }

  function tap() {
    if (state !== 'playing') return;
    if (waitingForHold) {
      waitingForHold = false;
      startTime = performance.now() - elapsed * 1000;
      music.setPlaying(true);
      trailCue();
      return;
    }
    advance(performance.now());
    if (state !== 'playing') return;
    const light = lights.find((item) => !item.judged);
    if (!light || holding) return;
    const difference = Math.abs(elapsed - light.time);
    const windowSeconds = route.window;
    if (difference <= windowSeconds) {
      catchLight(light, difference < windowSeconds * 0.4);
    } else if (light.gold && light.time - elapsed < trailLead) {
      // A player can start holding as soon as the gold prompt appears.
      // Keep perfect points for a tap timed to the head of the trail.
      pendingTrail = light;
      trailCue();
    } else if (difference < 0.48) {
      light.judged = true;
      streak = 0;
      say(elapsed < light.time ? 'A little early' : 'A little late');
    }
  }

  function pause() {
    if (state !== 'playing') return;
    advance(performance.now());
    if (state !== 'playing') return;
    clearFeedback();
    // Let the player put their finger back down before a suspended trail moves.
    waitingForHold = !!holding;
    setState('paused');
    $('resume').focus({ preventScroll: true });
  }

  function resume() {
    if (state !== 'paused') return;
    startTime = performance.now() - elapsed * 1000;
    setState('playing');
    if (waitingForHold) $('announcement').textContent = 'Hold the window to resume the gold trail.';
    document.activeElement?.blur();
  }

  function updateSound() {
    $('sound').setAttribute('aria-pressed', String(music.enabled));
    music.sync();
  }

  $('begin').addEventListener('click', begin);
  $('next').addEventListener('click', () => {
    picker.move(1);
    begin();
  });
  for (const button of document.querySelectorAll('.choose-route')) {
    button.onclick = () => {
      preview(picker.index);
      clearFeedback();
      setState('home');
      picker.open();
    };
  }
  $('again').addEventListener('click', begin);
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('sound').addEventListener('click', () => {
    music.enabled = !music.enabled;
    save('rainlens-astra-sound', music.enabled ? 'on' : 'off');
    updateSound();
  });
  let activePointer = null;
  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space') release();
  });
  window.addEventListener('blur', pause);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    game.addEventListener(type, (event) => {
      if (event.pointerId === activePointer) {
        activePointer = null;
        // An OS gesture or a turn of the phone can cancel a valid hold.
        if (type !== 'pointerup' && holding) pause();
        else release();
      }
    });
  }
  game.addEventListener('pointerdown', (event) => {
    if (event.target.closest('button') || event.button !== 0 || !event.isPrimary) return;
    if (state === 'playing') {
      event.preventDefault();
      activePointer = event.pointerId;
      game.setPointerCapture(activePointer);
      tap();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (picker.dialog.open || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code === 'KeyM') {
      $('sound').click();
      return;
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (state === 'playing') pause();
      else if (state === 'paused') resume();
    }
    if (event.code === 'Space' && !event.target.closest('button')) {
      event.preventDefault();
      if (state === 'playing') tap();
      else if (state === 'paused') resume();
      else begin();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  new ResizeObserver(() => windowScene.resize()).observe(game);
  updateSound();

  if (bestScore) window.reportRecord?.(bestScore, 'Best coastal sprint');
  function frame(now) {
    const dt = Math.max(0, Math.min((now - (lastFrame || now)) / 1000, 0.1));
    lastFrame = now;
    if (state === 'playing') {
      advance(now);
      if (state === 'playing' && !waitingForHold && music.enabled)
        music.score.update(music.context, music.master, elapsed);
    }
    if (state !== 'paused' && !waitingForHold) {
      worldTime += dt;
      windowScene.update(dt, charge);
      if (charge === 3 && windowScene.spill?.age > 0) charge = 0;
    }
    const idle = state === 'home' || state === 'end';
    const idleDistance = worldTime * (windowScene.reduced ? 0 : 0.014);
    const idleLight = idleDistance + 0.07 - Math.sin(worldTime * 0.3) * 0.015;
    const visibleLights = idle ? [{ distance: idleLight, judged: false }] : lights;
    windowScene.draw(
      idle ? idleDistance : elapsed * route.speed,
      visibleLights,
      charge,
      state === 'playing',
      holding,
      idle ? 0 : elapsed,
    );
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
