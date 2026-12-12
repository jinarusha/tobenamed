// Saves the arcade for offline play and offers to add it to the home screen.
// Service workers only run over http(s), so opening index.html from a folder
// plays as before without these extras.
'use strict';
(() => {
  const byId = (id) => document.getElementById(id);
  const card = byId('install-card');
  const button = byId('install');
  const now = byId('install-now');
  const status = byId('offline-status');
  const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let prompt = null;

  // A home-screen copy already opens full screen.
  if (matchMedia('(display-mode: fullscreen)').matches) byId('full').hidden = true;

  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;

  // A new version installs in the background while you play and takes over
  // at the next launch, before anything has started.
  let updating = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) location.reload();
  });
  navigator.serviceWorker
    .register('sw.js')
    .then((registration) => {
      if (registration.waiting && navigator.serviceWorker.controller) {
        updating = true;
        registration.waiting.postMessage('arcade:update');
      }
    })
    .catch(() => {});

  const standalone = () => installed.matches || navigator.standalone === true;
  function offer(show) {
    button.hidden = !show || standalone();
  }
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    offer(true);
  });
  addEventListener('appinstalled', () => {
    prompt = null;
    offer(false);
    if (card.open) card.close();
  });
  // iOS has no install prompt. People add the page from the Share menu.
  offer(ios);

  function showStatus(ready) {
    status.textContent = ready
      ? '✓ All five games are saved on this device and play with no signal.'
      : 'Saving the games for offline play…';
    status.classList.toggle('ready', ready);
  }
  button.onclick = () => {
    byId('install-steps').hidden = !!prompt || !ios;
    now.hidden = !prompt;
    showStatus(!!navigator.serviceWorker.controller);
    navigator.serviceWorker.ready.then(() => showStatus(true));
    card.showModal();
  };
  now.onclick = async () => {
    if (!prompt) return;
    const choice = prompt;
    prompt = null;
    card.close();
    choice.prompt();
    await choice.userChoice;
    offer(false);
  };
})();
