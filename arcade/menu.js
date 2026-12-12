'use strict';
(() => {
  const byId = (id) => document.getElementById(id);
  const cards = [...document.querySelectorAll('[data-game]')];
  const dialog = document.querySelector('[aria-labelledby=records-title]');
  const preference = 'backseat-arcade:v1';
  let index = 0,
    player,
    port,
    audio;
  let gentle = true,
    sound = true,
    scores = {};
  try {
    const saved = JSON.parse(localStorage.getItem(preference));
    gentle = saved?.gentle !== false;
    sound = saved?.sound !== false;
    scores = saved?.scores || {};
  } catch {}
  function save() {
    try {
      localStorage.setItem(preference, JSON.stringify({ gentle, sound, scores }));
    } catch {}
  }

  const labels = cards.map((c) => c.querySelector('small').textContent);
  const invitations = [
    'Hop along the rooftops',
    'Play the passing lights',
    'Steer a raindrop',
    'Draw on misty glass',
    'Trace the stars',
  ];
  function showMode(value) {
    gentle = value;
    byId('gentle').setAttribute('aria-pressed', value);
    byId('classic').setAttribute('aria-pressed', !value);
    byId('menu').dataset.mode = value ? 'dream' : 'classic';
    byId('records').hidden = value;
    byId('drive').hidden = !value;
    byId('gallery').hidden = !value;
    cards.forEach((c, i) => {
      c.dataset.number = String(i + 1).padStart(2, '0');
      c.querySelector('small').textContent = value ? invitations[i] : labels[i];
    });
  }
  showMode(gentle);
  for (const key of ['gentle', 'classic'])
    byId(key).onclick = () => {
      showMode(key === 'gentle');
      save();
      chime(gentle ? 392 : 494);
    };
  addEventListener('blur', () => Album.stop());
  byId('drive').onclick = () => launch('long-drive');

  function chime(frequency) {
    if (!sound) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const wave = audio.createOscillator(),
        env = audio.createGain();
      wave.type = 'triangle';
      wave.frequency.value = frequency;
      env.gain.value = gentle ? 0.027 : 0.065;
      env.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.16);
      wave.connect(env).connect(audio.destination);
      wave.start();
      wave.stop(audio.currentTime + 0.17);
    } catch {
      /* Audio is optional. */
    }
  }
  function setSound(enabled) {
    sound = enabled;
    byId('sound').setAttribute('aria-pressed', sound);
    save();
  }
  byId('sound').setAttribute('aria-pressed', sound);
  byId('sound').onclick = () => {
    setSound(!sound);
    chime(660);
  };
  byId('full').hidden = !document.fullscreenEnabled;
  byId('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      byId('full').hidden = true;
    }
  };
  const goals = {
    'scenery-hop': 'Complete any route',
    'backseat-beat': 'Reach sunset outside practice',
    'one-more-drop': 'Finish with three stars',
    'rain-lens': 'Collect three postcards',
    'rain-lens-astra': 'Hold all four gold trails',
  };
  function refreshStars() {
    let count = 0;
    for (const card of cards) {
      const earned = scores[card.dataset.game]?.earned;
      if (earned) count++;
      card.querySelector('.medal').hidden = !earned;
    }
    byId('star-count').textContent =
      count === cards.length
        ? '★ All five arcade stars earned!'
        : 'Arcade stars · ' + count + ' / ' + cards.length;
  }
  byId('records').onclick = () => {
    const rows = cards.map((card) => {
      const row = document.createElement('div');
      const entry = scores[card.dataset.game];
      const score = document.createElement('strong');
      score.textContent = entry ? entry.best.toLocaleString() : '—';
      const note = document.createElement('small');
      note.textContent = entry?.note || 'No rides yet';
      const goal = document.createElement('small');
      goal.className = entry?.earned ? 'earned' : 'goal';
      goal.textContent = (entry?.earned ? '★ Earned · ' : '☆ ') + goals[card.dataset.game];
      row.append(card.querySelector('b').textContent, score, note, goal);
      return row;
    });
    byId('scores').replaceChildren(...rows);
    dialog.showModal();
    chime(784);
  };
  function select(i) {
    cards[index].classList.remove('active');
    index = (i + cards.length) % cards.length;
    cards[index].classList.add('active');
  }
  cards.forEach((card, i) => {
    const medal = document.createElement('span');
    medal.className = 'medal';
    medal.textContent = '★';
    medal.setAttribute('aria-label', 'Arcade star earned');
    card.append(medal);
    card.onpointerenter = (e) => {
      if (e.pointerType === 'mouse' && !player) select(i);
    };
    card.onfocus = () => select(i);
    card.onclick = () => {
      select(i);
      if (!gentle) chime(880);
      launch((gentle ? 'daydream/' : '') + card.dataset.game);
    };
  });
  refreshStars();
  function launch(id) {
    history.pushState({ fromMenu: true }, '', '#' + id);
    route();
  }
  function exit() {
    if (history.state?.fromMenu) history.back();
    else {
      history.replaceState(null, '', location.href.split('#')[0]);
      route();
    }
  }
  function route() {
    const id = location.hash.slice(1);
    const long = id === 'long-drive';
    const dream = long || id.startsWith('daydream/');
    const i = long ? 0 : cards.findIndex((card) => card.dataset.game === id.replace(/^daydream\//, ''));
    const returning = !!player;
    const returningFromDrive = player?.long;
    port?.close();
    port = null;
    player?.remove();
    player = null;
    byId('menu').hidden = i >= 0;
    if (i < 0) {
      document.title = 'Backseat Arcade';
      if (returning) (returningFromDrive ? byId('drive') : cards[index]).focus({ preventScroll: true });
      return;
    }
    if (dialog.open) dialog.close();
    select(i);
    showMode(dream);
    if (dream) {
      document.title = (long ? 'Long Drive' : cards[i].querySelector('b').textContent) + ' · Daydream';
      player = new Daydream(long ? 'long-drive' : cards[i].dataset.game, { sound, setSound, exit });
      return;
    }
    player = document.createElement('iframe');
    player.title = cards[i].querySelector('b').textContent;
    document.title = player.title + ' · Backseat Arcade';
    player.src = cards[i].dataset.game + '/index.html?arcade=' + (sound ? 'on' : 'off');
    player.allow = 'autoplay';
    // Only the current game gets a private return channel. WebKit can
    // attribute an iframe's postMessage from a tap to the outer window.
    const frame = player;
    frame.onload = () => {
      if (player !== frame) return;
      port?.close();
      const { port1, port2 } = new MessageChannel();
      port = port1;
      port.onmessage = ({ data }) => {
        if (port === port1) fromGame(data);
      };
      frame.contentWindow.postMessage('arcade:connect', '*', [port2]);
      frame.focus();
    };
    document.body.append(player);
  }
  addEventListener('hashchange', route);
  function fromGame(data) {
    if (data?.type === 'arcade:exit') exit();
    if (data?.type === 'arcade:sound') setSound(data.enabled === true);
    if (data?.type === 'arcade:record' && Number.isFinite(data.best)) {
      const id = cards[index].dataset.game;
      scores[id] = {
        best: Math.max(scores[id]?.best || 0, data.best),
        note: String(data.note),
        earned: !!scores[id]?.earned || data.earned === true,
      };
      refreshStars();
      save();
    }
  }
  addEventListener('keydown', (event) => {
    if (
      player ||
      document.querySelector('dialog[open]') ||
      Album.active ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const key = event.code;
    const extra = byId(gentle ? 'drive' : 'records');
    const choices = [...cards, extra];
    const columns = getComputedStyle(byId('games')).gridTemplateColumns.split(' ').length;
    const delta = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: columns < choices.length ? -columns : -1,
      ArrowDown: columns < choices.length ? columns : 1,
    }[key];
    if (delta) {
      event.preventDefault();
      const current = event.target === extra ? cards.length : index;
      const next = (current + delta + choices.length) % choices.length;
      choices[next].focus();
      chime([392, 494, 587, 659, 784, 880][next]);
    } else if (!event.repeat) {
      if (key === 'KeyO' && gentle) Album.open();
      if (key === 'KeyM') byId('sound').click();
      if (key === 'KeyF' && !byId('full').hidden) byId('full').click();
      if ((key === 'Enter' || key === 'Space') && !event.target.closest('nav,#ways,#drive,#records')) {
        event.preventDefault();
        cards[index].click();
      }
    }
  });
  route();
})();
