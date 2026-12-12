// The optional arcade host also supports opening a Classic game directly.
'use strict';
(() => {
  // Give players a moment to reposition their hands. Resume explicitly
  // so no clock runs down during a rotation or a tablet split-view change.
  const orientation = matchMedia('(orientation: landscape)');
  orientation.addEventListener('change', () => {
    document.querySelector('[data-state="playing"] #pause')?.click();
  });

  const mode = new URLSearchParams(location.search).get('arcade');
  if (parent === window || !mode) return;
  // Controls can be tapped while the last background image is loading.
  let port;
  const pending = [];
  function connect(event) {
    if (event.source !== parent || event.data !== 'arcade:connect' || !event.ports[0]) return;
    removeEventListener('message', connect);
    port = event.ports[0];
    for (const msg of pending) port.postMessage(msg);
    pending.length = 0;
  }
  addEventListener('message', connect);
  function send(type, data) {
    const message = { type: 'arcade:' + type, ...data };
    if (port) port.postMessage(message);
    else pending.push(message);
  }
  window.reportRecord = (best, note, earned = false) => {
    send('record', { best, note, earned });
    if (earned) home.textContent = '‹ Arcade ★';
  };

  const home = document.createElement('button');
  home.type = 'button';
  home.textContent = '‹  Arcade';
  home.title = 'Back to games';
  home.style.cssText =
    'border:1px solid currentColor;border-radius:24px;color:inherit;background:transparent;font:600 14px system-ui;padding:8px 13px;min-height:44px;cursor:pointer;white-space:nowrap;justify-self:start';
  home.onclick = () => send('exit');
  const brand = document.querySelector('.brand,.wordmark');
  brand.hidden = true;
  brand.before(home);

  addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('sound');
    const enabled = () => button.getAttribute('aria-pressed') === 'true';
    if (enabled() !== (mode === 'on')) button.click();
    new MutationObserver(() => send('sound', { enabled: enabled() })).observe(button, {
      attributes: true,
      attributeFilter: ['aria-pressed'],
    });
    button.addEventListener('click', () => button.blur());
  });
})();
